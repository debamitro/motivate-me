import React, { useState, useEffect, useRef, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import './ChatApp.css';
import AboutPanel from './AboutPanel';
// Types
interface Message {
  id: string;
  type: 'text' | 'image';
  content: string;
  sender: 'user' | 'ai';
  timestamp: number;
  imageData?: string;
}

const ChatApp: React.FC = () => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [isConnected, setIsConnected] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [showAbout, setShowAbout] = useState(false);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const socketRef = useRef<Socket | null>(null);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

useEffect(() => {
    // Initialize Socket.IO connection
    // Use proxy URL for development, direct URL for production
    const backendUrl = import.meta.env.VITE_API_URL || window.location.origin;
    
    console.log('Connecting to backend:', backendUrl);
    
    const socket = io(backendUrl, {
      transports: ['websocket', 'polling'],
      withCredentials: true,
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      timeout: 20000,
      forceNew: false
    });
    
    socketRef.current = socket;
    
    socket.on('connect', () => {
      setIsConnected(true);
      console.log('Connected to server with ID:', socket.id);
    });

    socket.on('disconnect', (reason) => {
      setIsConnected(false);
      console.log('Disconnected from server:', reason);
    });

    socket.on('connect_error', (error) => {
      console.error('Socket connection error:', error.message);
      setIsConnected(false);
      
      // Additional error handling for specific error types
      if (error.message.includes('ECONNABORTED')) {
        console.error('Connection aborted - possible timeout or network issue');
      }
    });

    socket.on('error', (error) => {
      console.error('Socket error:', error);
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
      
      scrollToBottom();
    });

    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
      }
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
        {!isConnected && (
          <div className="connection-warning">
            ⚠️ Connection issue - Please refresh the page
          </div>
        )}
        <div className="header-actions">
          <button 
            className="action-button"
            onClick={() => setShowAbout(!showAbout)}
            title="About"
          >
            ℹ️ About
          </button>
        </div>
      </header>

      {showAbout && (
        <AboutPanel onClose={() => setShowAbout(false)} />
      )}

      {!showAbout && (
        <>
          <div className="messages-container">
            {messages.length === 0 && (
              <div className="welcome-message">
                <div className="welcome-content">
                  <h2>👋 Welcome!</h2>
                  <p>I'm your friendly AI assistant. Here's what I can help you with:</p>
                  <ul className="how-to-use">
                    <li>💬 Have conversations about anything</li>
                    <li>🧠 Get help with questions and problems</li>
                    <li>🎯 Receive motivation and encouragement</li>
                  </ul>
                  <p className="suggestion">Try saying "Hello!" or ask me something interesting!</p>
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
              <span className="hint">💡 Ask me anything or just say hello!</span>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default ChatApp;
