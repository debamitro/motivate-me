import React, { useState, useEffect, useRef, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import './ChatApp.css';

// Types
interface Message {
  id: string;
  type: 'text' | 'image' | 'game';
  content: string;
  sender: 'user' | 'ai';
  timestamp: number;
  gameData?: GameState;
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
  isCorrect?: boolean;
}

const ChatApp: React.FC = () => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [isConnected, setIsConnected] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [currentGame, setCurrentGame] = useState<GameState | null>(null);
  const [showImageUpload, setShowImageUpload] = useState(false);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [imageCaption, setImageCaption] = useState('');
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const socketRef = useRef<Socket | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

useEffect(() => {
    // Initialize Socket.IO connection
    // Use proxy URL for development, direct URL for production
    const backendUrl = import.meta.env.VITE_API_URL || window.location.origin;
    const socket = io(backendUrl, {
      transports: ['websocket', 'polling'],
      withCredentials: true,
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
      timeout: 10000
    });
    socketRef.current = socket;
    socket.on('connect', () => {
      setIsConnected(true);
      console.log('Connected to server');
    });

    socket.on('disconnect', () => {
      setIsConnected(false);
      console.log('Disconnected from server');
    });

    socket.on('chat-history', (history: Message[]) => {
      setMessages(history);
      scrollToBottom();
    });

    socket.on('new-message', (message: Message) => {
      setMessages(prev => [...prev, message]);
      
      if (message.sender === 'ai') {
        setIsTyping(false);
      }
      
      if (message.type === 'game' && message.gameData) {
        setCurrentGame(message.gameData);
      }
      
      scrollToBottom();
    });

    socket.on('connect_error', (error) => {
      console.error('Socket connection error:', error);
      setIsConnected(false);
    });

    socket.on('error', (error) => {
      console.error('Socket error:', error);
    });

    return () => {
      socket.disconnect();
    };
  }, [scrollToBottom]);

  const handleSendMessage = useCallback(() => {
    if (!inputText.trim() || !isConnected) return;

    const userMessage: Message = {
      id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      type: 'text',
      content: inputText,
      sender: 'user',
      timestamp: Date.now()
    };

    setMessages(prev => [...prev, userMessage]);
    setInputText('');
    setIsTyping(true);

    socketRef.current?.emit('send-message', { message: inputText });
  }, [inputText, isConnected]);

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setSelectedImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSendImage = () => {
    if (selectedImage && isConnected) {
      const imageMessage: Message = {
        id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        type: 'image',
        content: imageCaption || 'Shared an image',
        sender: 'user',
        timestamp: Date.now(),
        imageData: selectedImage
      };

      setMessages(prev => [...prev, imageMessage]);
      setShowImageUpload(false);
      setSelectedImage(null);
      setImageCaption('');
      setIsTyping(true);

      socketRef.current?.emit('send-message', { 
        message: `I shared an image: ${imageCaption || 'no caption'}`,
        imageData: selectedImage
      });
    }
  };

  const handleGameAnswer = (answer: string) => {
    if (currentGame && isConnected) {
      setInputText(answer);
      socketRef.current?.emit('send-message', { 
        message: answer,
        isGameAnswer: true,
        gameId: 'current'
      });
    }
  };

  const formatMessageContent = (content: string) => {
    // Convert markdown-style formatting to HTML
    return content
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.*?)\*/g, '<em>$1</em>')
      .replace(/\n/g, '<br />');
  };

  const renderMessage = (message: Message) => {
    const isUser = message.sender === 'user';
    
    return (
      <div key={message.id} className={`message ${message.sender}`}>
        <div className="message-content">
          {message.type === 'image' && message.imageData && (
            <div className="image-container">
              <img src={message.imageData} alt="Shared" className="shared-image" />
              {message.content && <p className="image-caption">{message.content}</p>}
            </div>
          )}
          
          {message.type === 'game' && message.gameData && (
            <div className="game-container">
              <div className="game-header">
                <span className="game-icon">
                  {message.gameData.type === 'word-game' && '🎮'}
                  {message.gameData.type === 'trivia' && '🧠'}
                  {message.gameData.type === 'memory' && '🎴'}
                </span>
                <span className="game-type">
                  {message.gameData.type.replace('-', ' ').toUpperCase()}
                </span>
              </div>
              
              <div className="game-content">
                <p className="game-question">{message.gameData.question}</p>
                
                {message.gameData.type === 'word-game' && message.gameData.isActive && (
                  <div className="game-input-area">
                    <input
                      type="text"
                      placeholder="Type your answer..."
                      className="game-input"
                      onKeyPress={(e) => {
                        if (e.key === 'Enter') {
                          handleGameAnswer((e.target as HTMLInputElement).value);
                        }
                      }}
                    />
                  </div>
                )}
                
                {message.gameData.hints && message.gameData.hints.length > 0 && (
                  <div className="game-hints">
                    <strong>Hints:</strong> {message.gameData.hints.join(', ')}
                  </div>
                )}
                
                {message.gameData.attempts > 0 && (
                  <div className="game-stats">
                    <span>Attempts: {message.gameData.attempts}/{message.gameData.maxAttempts}</span>
                    {message.gameData.score > 0 && <span>Score: {message.gameData.score}</span>}
                  </div>
                )}
                
                {message.gameData.isCorrect !== undefined && (
                  <div className={`game-result ${message.gameData.isCorrect ? 'correct' : 'incorrect'}`}>
                    {message.gameData.isCorrect ? '✅' : '❌'} 
                    {message.gameData.isCorrect ? ' Correct!' : ' Try again!'}
                  </div>
                )}
              </div>
            </div>
          )}
          
          {message.type === 'text' && (
            <div 
              className="text-content"
              dangerouslySetInnerHTML={{ __html: formatMessageContent(message.content) }}
            />
          )}
          
          <span className="message-time">
            {new Date(message.timestamp).toLocaleTimeString()}
          </span>
        </div>
      </div>
    );
  };

  return (
    <div className="chat-app">
      <header className="chat-header">
        <div className="header-content">
          <h1>🤖 Motivate Me</h1>
          <div className="connection-status">
            <span className={`status-indicator ${isConnected ? 'connected' : 'disconnected'}`} />
            {isConnected ? 'Connected' : 'Connecting...'}
          </div>
        </div>
        <div className="header-actions">
          <button 
            className="action-button"
            onClick={() => setShowImageUpload(!showImageUpload)}
            title="Share Image"
          >
            📷
          </button>
          <button 
            className="action-button"
            onClick={() => setInputText("Let's play a game!")}
            title="Play Games"
          >
            🎮
          </button>
        </div>
      </header>

      {showImageUpload && (
        <div className="image-upload-panel">
          <div className="upload-content">
            <input
              type="file"
              accept="image/*"
              onChange={handleImageUpload}
              ref={fileInputRef}
              className="file-input"
            />
            {selectedImage && (
              <div className="image-preview">
                <img src={selectedImage} alt="Preview" className="preview-image" />
                <input
                  type="text"
                  placeholder="Add a caption..."
                  value={imageCaption}
                  onChange={(e) => setImageCaption(e.target.value)}
                  className="image-caption-input"
                />
                <div className="upload-actions">
                  <button onClick={handleSendImage} className="send-image-btn">
                    Send Image
                  </button>
                  <button onClick={() => {
                    setSelectedImage(null);
                    setShowImageUpload(false);
                  }} className="cancel-btn">
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="messages-container">
        {messages.length === 0 && (
          <div className="welcome-message">
            <div className="welcome-content">
              <h2>👋 Welcome!</h2>
              <p>I'm your friendly AI assistant. Here's what we can do together:</p>
              <ul className="features-list">
                <li>💬 Chat about anything you'd like</li>
                <li>🎮 Play word games, trivia, and memory games</li>
                <li>🧠 Test your knowledge with quizzes</li>
              </ul>
              <p className="suggestion">Try saying "Let's play a game!" or share something interesting!</p>
            </div>
          </div>
        )}
        
        {messages.map(renderMessage)}
        
        {isTyping && (
          <div className="message ai">
            <div className="message-content">
              <div className="typing-indicator">
                <span></span>
                <span></span>
                <span></span>
              </div>
            </div>
          </div>
        )}
        
        <div ref={messagesEndRef} />
      </div>

      <div className="input-container">
        <div className="input-wrapper">
          <textarea
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="Type a message... "
            className="message-input"
            rows={1}
          />
          <button 
            onClick={handleSendMessage}
            disabled={!inputText.trim() || !isConnected}
            className="send-button"
          >
            Send
          </button>
        </div>
        <div className="input-hints">
          <span className="hint">💡 Try: "Play a word game", "Trivia time", "Memory game"</span>
        </div>
      </div>
    </div>
  );
};

export default ChatApp;
