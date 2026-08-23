# 🤖 AI Chat & Games Application

A feature-rich chat application powered by LLM integration with interactive games and image sharing capabilities.

## ✨ Features

- **💬 AI-Powered Chat**: Natural language conversations with streaming responses
- **🎮 Interactive Games**:
  - Word Games (guess the word from hints)
  - Trivia Questions (test your knowledge)
  - Memory Games (find matching pairs)
- **📷 Image Sharing**: Upload and share images with captions
- **🎨 Modern UI**: Beautiful dark theme with smooth animations
- **🔌 Real-time Communication**: WebSocket integration for instant messaging
- **📱 Responsive Design**: Works perfectly on desktop and mobile devices

## 🏗️ Architecture

### Backend (Node.js + TypeScript + Express)
- REST API with Socket.IO for real-time communication
- OpenAI integration for intelligent responses
- Game logic and state management
- Image handling and processing

### Frontend (React + TypeScript + Vite)
- Modern chat interface with message history
- Interactive game components
- Image upload and preview functionality
- Responsive design with CSS animations

## 📋 Prerequisites

- Node.js (v18 or higher)
- npm or yarn
- OpenAI API Key (optional - app works with fallback responses)

## 🚀 Installation

### Backend Setup

1. Navigate to the backend directory:
```bash
cd backend
```

2. Install dependencies:
```bash
npm install
```

3. Create environment file:
```bash
cp .env.example .env
```

4. Configure your environment variables in `.env`:
```env
PORT=3001
FRONTEND_URL=http://localhost:5173
OPENAI_API_KEY=your_openai_api_key_here
```

5. Start the backend server:
```bash
npm run dev
```

The backend will run on `http://localhost:3001`

### Frontend Setup

1. Navigate to the frontend directory:
```bash
cd frontend
```

2. Install dependencies:
```bash
npm install
```

3. Start the development server:
```bash
npm run dev
```

The frontend will run on `http://localhost:5173`

## 🎮 How to Use

### Starting a Chat
- Simply type your message in the input field and press Enter or click Send
- The AI will respond with intelligent, contextual replies

### Playing Games
- **Word Game**: Type "Let's play a word game" or "play hangman"
- **Trivia**: Type "trivia time" or "quiz me"
- **Memory Game**: Type "memory game" or "match pairs"

### Sharing Images
1. Click the 📷 camera icon in the header
2. Select an image from your device
3. Add an optional caption
4. Click "Send Image"

### Game Interaction
- When a game starts, follow the on-screen instructions
- Type your answers directly in the chat
- Track your progress and scores in real-time

## 🔧 Configuration

### OpenAI Integration
To enable full AI capabilities:

1. Get an API key from [OpenAI Platform](https://platform.openai.com/api-keys)
2. Add it to your backend `.env` file:
```env
OPENAI_API_KEY=sk-your-api-key-here
```

**Note**: The app works without an API key using fallback responses, but for the best experience, configure OpenAI.

### Customization

#### Adding New Games
Edit `backend/index.ts` to add new game types:

```typescript
const customGames = [
  {
    word: "CUSTOM",
    hint: "Your custom hint here",
    category: "Custom"
  }
];
```

#### Styling
Modify `frontend/src/ChatApp.css` to customize the appearance.

## 📁 Project Structure

```
.
├── backend/
│   ├── index.ts           # Main server file
│   ├── package.json       # Backend dependencies
│   ├── tsconfig.json      # TypeScript configuration
│   └── .env.example       # Environment variables template
├── frontend/
│   ├── src/
│   │   ├── ChatApp.tsx    # Main chat component
│   │   ├── ChatApp.css    # Chat styles
│   │   ├── App.tsx        # App component
│   │   ├── App.css        # Global styles
│   │   ├── index.css      # Root styles
│   │   └── main.tsx       # Entry point
│   ├── package.json       # Frontend dependencies
│   └── vite.config.ts     # Vite configuration
└── README.md             # This file
```

## 🔌 API Endpoints

### REST API

- `GET /api/health` - Health check endpoint
- `GET /api/chat-history` - Get message history
- `POST /api/chat` - Send a message
- `POST /api/game/submit` - Submit game answer
- `POST /api/image` - Share an image

### WebSocket Events

- `connection` - Client connects
- `send-message` - Send a chat message
- `chat-history` - Receive message history
- `new-message` - Receive new message
- `disconnect` - Client disconnects

## 🎨 Features in Detail

### AI Chat
- Context-aware responses using conversation history
- Streaming message delivery for real-time feel
- Markdown-style formatting support
- Typing indicators for better UX

### Game System
- Multiple game types with different mechanics
- Score tracking and attempt counting
- Visual feedback for correct/incorrect answers
- Hint system for challenging questions

### Image Handling
- Base64 encoding for image transfer
- Preview before sending
- Caption support for context
- Responsive image display

## 🐛 Troubleshooting

### Connection Issues
- Ensure backend is running on port 3001
- Check firewall settings
- Verify WebSocket connection status

### OpenAI API Errors
- Verify API key is correct
- Check API credits and usage limits
- Ensure network connectivity to OpenAI servers

### Build Errors
- Clear node_modules and reinstall: `rm -rf node_modules && npm install`
- Check Node.js version compatibility
- Verify TypeScript configuration

## 🚀 Deployment

### Backend Deployment
```bash
cd backend
npm run build
npm start
```

### Frontend Deployment
```bash
cd frontend
npm run build
# Deploy the dist/ folder to your hosting service
```

## 📝 License

This project is open source and available under the ISC License.

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## 📧 Support

For issues and questions, please open an issue on the project repository.

---

**Built with ❤️ using React, TypeScript, Node.js, and Socket.IO**