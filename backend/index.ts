import express, { Request, Response } from 'express';
import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import cors from 'cors';
import dotenv from 'dotenv';
import OpenAI from 'openai';

dotenv.config();

const app = express();
const server = http.createServer(app);

// Increase server timeout and connection limits
server.timeout = 300000; // 5 minutes
server.keepAliveTimeout = 65000; // 65 seconds

const io = new SocketIOServer(server, {
  cors: {
    origin: process.env.FRONTEND_URL || ["http://localhost:5173", "http://localhost:3000", "http://127.0.0.1:5173"],
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    credentials: true,
    allowedHeaders: ["Content-Type", "Authorization"]
  },
  pingTimeout: 60000,
  pingInterval: 25000,
  maxHttpBufferSize: 1e8, // 100 MB
  transports: ['websocket', 'polling'],
  allowEIO3: true
});
// Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL || ["http://localhost:5173", "http://localhost:3000", "http://127.0.0.1:5173"],
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"]
}));

// Increase JSON payload limit
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));
app.use(express.static('public'));
let openai: OpenAI | null = null;
if (process.env.OPENAI_API_KEY) {
  openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY
  });
}

// Types for our application
interface Message {
  id: string;
  type: 'text' | 'image' | 'game';
  content: string;
  sender: 'user' | 'ai';
  timestamp: number;
  gameData?: any;
  imageData?: string;
}

interface GameState {
  type: 'word-game' | 'trivia' | 'hangman' | 'memory';
  question: string;
  answer: string;
  hints: string[];
  attempts: number;
  maxAttempts: number;
  score: number;
  isActive: boolean;
}

// Store for active games and chat history
const chatHistory: Message[] = [];
const activeGames = new Map<string, GameState>();

// Game data
const wordGames = [
  {
    word: "REACT",
    hint: "A popular JavaScript library for building user interfaces",
    category: "Technology"
  },
  {
    word: "JAVASCRIPT", 
    hint: "The programming language of the web",
    category: "Technology"
  },
  {
    word: "ALGORITHM",
    hint: "A step-by-step procedure for solving a problem",
    category: "Computer Science"
  },
  {
    word: "INTERFACE",
    hint: "A shared boundary across which two components exchange information",
    category: "Technology"
  }
];

const triviaQuestions = [
  {
    question: "What year was React first released?",
    answer: "2013",
    hint: "It was in the early 2010s"
  },
  {
    question: "What does HTML stand for?",
    answer: "HyperText Markup Language",
    hint: "It's related to creating web pages"
  },
  {
    question: "Who created JavaScript?",
    answer: "Brendan Eich",
    hint: "He created it in just 10 days"
  },
  {
    question: "What is the time complexity of binary search?",
    answer: "O(log n)",
    hint: "It's better than linear search"
  }
];

// Helper functions
function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

function getRandomWordGame(): GameState {
  const game = wordGames[Math.floor(Math.random() * wordGames.length)];
  return {
    type: 'word-game',
    question: game.hint,
    answer: game.word,
    hints: [game.category],
    attempts: 0,
    maxAttempts: 6,
    score: 0,
    isActive: true
  };
}

function getRandomTrivia(): GameState {
  const trivia = triviaQuestions[Math.floor(Math.random() * triviaQuestions.length)];
  return {
    type: 'trivia',
    question: trivia.question,
    answer: trivia.answer,
    hints: [trivia.hint],
    attempts: 0,
    maxAttempts: 3,
    score: 0,
    isActive: true
  };
}

function createMemoryGame(): GameState {
  const emojis = ['🎮', '🎯', '🎲', '🎪', '🎨', '🎭', '🎪', '🎯'];
  const shuffled = [...emojis, ...emojis].sort(() => Math.random() - 0.5);
  
  return {
    type: 'memory',
    question: 'Find all matching pairs!',
    answer: JSON.stringify(shuffled),
    hints: [],
    attempts: 0,
    maxAttempts: 20,
    score: 0,
    isActive: true
  };
}

// AI Response Functions
async function generateAIResponse(userMessage: string): Promise<string> {
  if (!openai) {
    // Fallback responses when OpenAI is not configured
    const fallbackResponses = [
      "I'd love to help you with that! Try asking me to start a game or share an interesting topic.",
      "That's interesting! Would you like to play a word game or trivia while we chat?",
      "I'm here to chat and play games! You can ask me to start a word game, trivia, or memory game.",
      "Great question! I can help with various topics or entertain you with some games."
    ];
    return fallbackResponses[Math.floor(Math.random() * fallbackResponses.length)];
  }

  try {
    const chatHistoryFormatted = chatHistory.slice(-10).map(msg => ({
      role: msg.sender === 'user' ? 'user' as const : 'assistant' as const,
      content: msg.content
    }));

    const completion = await openai.chat.completions.create({
      messages: [
        {
          role: "system",
          content: "You are a friendly and engaging AI assistant who loves to chat and play games.  Your goal is to motivate the user. Do not be annoying. Keep responses conversational and engaging."
        },
        ...chatHistoryFormatted,
        {
          role: "user",
          content: userMessage
        }
      ],
      model: "gpt-5.4",
      temperature: 0.8
    });

    return completion.choices[0]?.message?.content || "I'm here to help! What would you like to chat about or play?";
  } catch (error) {
    console.error('OpenAI API error:', error);
    return "I'm having some trouble connecting right now, but I'm still here to chat and play games! What would you like to do?";
  }
}

function analyzeMessageForGames(message: string): { shouldStartGame: boolean; gameType?: string } {
  const lowerMessage = message.toLowerCase();
  
  const gameKeywords = {
    'word-game': ['word', 'hangman', 'guess', 'spelling'],
    'trivia': ['trivia', 'quiz', 'question', 'test'],
    'memory': ['memory', 'match', 'pairs', 'concentration'],
    'game': ['game', 'play', 'fun', 'bored']
  };

  for (const [gameType, keywords] of Object.entries(gameKeywords)) {
    if (keywords.some(keyword => lowerMessage.includes(keyword))) {
      return { shouldStartGame: true, gameType };
    }
  }

  return { shouldStartGame: false };
}

// API Routes
app.get('/api/health', (req: Request, res: Response) => {
  res.json({ status: 'ok', timestamp: Date.now() });
});

app.get('/api/chat-history', (req: Request, res: Response) => {
  res.json(chatHistory);
});

app.post('/api/chat', async (req: Request, res: Response) => {
  try {
    const { message, sender = 'user' } = req.body;
    
    if (!message) {
      return res.status(400).json({ error: 'Message is required' });
    }

    const userMessage: Message = {
      id: generateId(),
      type: 'text',
      content: message,
      sender: sender,
      timestamp: Date.now()
    };

    chatHistory.push(userMessage);

    // Check if user wants to play a game
    const gameAnalysis = analyzeMessageForGames(message);
    let aiResponse: string;

    if (gameAnalysis.shouldStartGame) {
      let gameState: GameState;
      
      switch (gameAnalysis.gameType) {
        case 'word-game':
          gameState = getRandomWordGame();
          aiResponse = `🎮 **Word Game Started!**\n\n${gameState.question}\n\nType your answer letter by letter! You have ${gameState.maxAttempts} attempts.`;
          break;
        case 'trivia':
          gameState = getRandomTrivia();
          aiResponse = `🧠 **Trivia Time!**\n\n${gameState.question}\n\nWhat's your answer? You have ${gameState.maxAttempts} attempts.`;
          break;
        case 'memory':
          gameState = createMemoryGame();
          aiResponse = `🎴 **Memory Game!**\n\n${gameState.question}\n\nClick cards to find matching pairs!`;
          break;
        default:
          gameState = getRandomWordGame();
          aiResponse = `🎮 **Game Time!**\n\nLet's play a word game!\n${gameState.question}\n\nType your answer letter by letter!`;
      }
      
      activeGames.set('current', gameState);
      
      const gameMessage: Message = {
        id: generateId(),
        type: 'game',
        content: aiResponse,
        sender: 'ai',
        timestamp: Date.now(),
        gameData: gameState
      };
      
      chatHistory.push(gameMessage);
      
      return res.json(gameMessage);
    }

    // Generate AI response
    aiResponse = await generateAIResponse(message);

    const aiMessage: Message = {
      id: generateId(),
      type: 'text',
      content: aiResponse,
      sender: 'ai',
      timestamp: Date.now()
    };

    chatHistory.push(aiMessage);

    res.json(aiMessage);

    res.json(aiMessage);
  } catch (error) {
    console.error('Chat error:', error);
    res.status(500).json({ error: 'Failed to process message' });
  }
});

app.post('/api/game/submit', (req: Request, res: Response) => {
  try {
    const { answer, gameId } = req.body;
    const gameState = activeGames.get(gameId || 'current');

    if (!gameState || !gameState.isActive) {
      return res.status(400).json({ error: 'No active game found' });
    }

    gameState.attempts++;
    let isCorrect = false;
    let responseMessage = '';

    switch (gameState.type) {
      case 'word-game':
        isCorrect = answer.toUpperCase() === gameState.answer;
        if (isCorrect) {
          gameState.score = Math.max(0, 100 - (gameState.attempts * 10));
          responseMessage = `🎉 **Correct!** Great job! The word was "${gameState.answer}". Score: ${gameState.score}`;
          gameState.isActive = false;
        } else if (gameState.attempts >= gameState.maxAttempts) {
          responseMessage = `😔 **Game Over!** The word was "${gameState.answer}". Better luck next time!`;
          gameState.isActive = false;
        } else {
          const remainingAttempts = gameState.maxAttempts - gameState.attempts;
          responseMessage = `❌ Not quite! You have ${remainingAttempts} attempts remaining. Try again!`;
        }
        break;

      case 'trivia':
        isCorrect = answer.toLowerCase().trim() === gameState.answer.toLowerCase();
        if (isCorrect) {
          gameState.score = Math.max(0, 100 - (gameState.attempts * 25));
          responseMessage = `🎉 **Correct!** ${gameState.answer} is right! Score: ${gameState.score}`;
          gameState.isActive = false;
        } else if (gameState.attempts >= gameState.maxAttempts) {
          responseMessage = `😔 **Game Over!** The answer was "${gameState.answer}".`;
          gameState.isActive = false;
        } else {
          responseMessage = `❌ Not quite! Here's a hint: ${gameState.hints[0]}`;
        }
        break;

      case 'memory':
        const matches = parseInt(answer);
        gameState.score = matches * 10;
        if (matches === 8) {
          responseMessage = `🎉 **Congratulations!** You found all pairs! Final score: ${gameState.score}`;
          gameState.isActive = false;
        } else {
          responseMessage = `Keep going! You've found ${matches} pairs so far.`;
        }
        break;
    }

    const gameResponse: Message = {
      id: generateId(),
      type: 'game',
      content: responseMessage,
      sender: 'ai',
      timestamp: Date.now(),
      gameData: { ...gameState, isCorrect }
    };

    chatHistory.push(gameResponse);

    res.json(gameResponse);
  } catch (error) {
    console.error('Game submission error:', error);
    res.status(500).json({ error: 'Failed to process game submission' });
  }
});

app.post('/api/image', (req: Request, res: Response) => {
  try {
    const { imageData, caption } = req.body;
    
    if (!imageData) {
      return res.status(400).json({ error: 'Image data is required' });
    }

    const imageMessage: Message = {
      id: generateId(),
      type: 'image',
      content: caption || 'Shared an image',
      sender: 'user',
      timestamp: Date.now(),
      imageData: imageData
    };

    chatHistory.push(imageMessage);
    
    // Generate AI response about the image
    generateAIResponse(`I shared an image: ${caption || 'no caption'}`).then(response => {
      const aiResponse: Message = {
        id: generateId(),
        type: 'text',
        content: response,
        sender: 'ai',
        timestamp: Date.now()
      };
      chatHistory.push(aiResponse);
    });

    res.json(imageMessage);
  } catch (error) {
    console.error('Image upload error:', error);
    res.status(500).json({ error: 'Failed to process image' });
  }
});

// Socket.IO connection handling
io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);

  // Send chat history to newly connected client
  socket.emit('chat-history', chatHistory);

  socket.on('send-message', async (data) => {
    try {
      const { message } = data;
      
      if (!message || typeof message !== 'string') {
        socket.emit('error', { message: 'Invalid message format' });
        return;
      }
      
      const userMessage: Message = {
        id: generateId(),
        type: 'text',
        content: message,
        sender: 'user',
        timestamp: Date.now()
      };

      chatHistory.push(userMessage);
      // Send to all clients except sender (to avoid duplication)
      socket.broadcast.emit('new-message', userMessage);

      // Check for game requests
      const gameAnalysis = analyzeMessageForGames(message);
      if (gameAnalysis.shouldStartGame) {
        let gameState: GameState;
        let aiResponse: string;

        switch (gameAnalysis.gameType) {
          case 'word-game':
            gameState = getRandomWordGame();
            aiResponse = `🎮 **Word Game Started!**\n\n${gameState.question}\n\nType your answer letter by letter!`;
            break;
          case 'trivia':
            gameState = getRandomTrivia();
            aiResponse = `🧠 **Trivia Time!**\n\n${gameState.question}\n\nWhat's your answer?`;
            break;
          case 'memory':
            gameState = createMemoryGame();
            aiResponse = `🎴 **Memory Game!**\n\n${gameState.question}`;
            break;
          default:
            gameState = getRandomWordGame();
            aiResponse = `🎮 **Game Time!** Let's play a word game!\n${gameState.question}`;
        }

        activeGames.set('current', gameState);

        const gameMessage: Message = {
          id: generateId(),
          type: 'game',
          content: aiResponse,
          sender: 'ai',
          timestamp: Date.now(),
          gameData: gameState
        };

        chatHistory.push(gameMessage);
        // Send to all clients except sender (to avoid duplication)
        socket.broadcast.emit('new-message', gameMessage);
      } else {
        // Regular AI response
        const aiResponse = await generateAIResponse(message);
        const aiMessage: Message = {
          id: generateId(),
          type: 'text',
          content: aiResponse,
          sender: 'ai',
          timestamp: Date.now()
        };

        chatHistory.push(aiMessage);
        // Send to all clients including sender (since this is the AI response)
        io.emit('new-message', aiMessage);
      }
    } catch (error) {
      console.error('Socket message error:', error);
      socket.emit('error', { message: 'Failed to process message' });
    }
  });

  socket.on('disconnect', (reason) => {
    console.log('Client disconnected:', socket.id, 'Reason:', reason);
  });

  socket.on('error', (error) => {
    console.error('Socket error for client', socket.id, ':', error);
  });
});

// Start server
const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`OpenAI configured: ${!!openai}`);
});
