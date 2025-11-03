import React, { useEffect, useRef } from 'react';
import { X, Minimize2, RotateCcw } from 'lucide-react';
import { ChatbotMessage } from './ChatbotMessage';
import { ChatbotInput } from './ChatbotInput';
import { useChatbot } from '../../hooks/useChatbot';
import { cn } from '../../lib/utils';

interface ChatbotWindowProps {
  onClose: () => void;
  onMinimize?: () => void;
  className?: string;
}

export function ChatbotWindow({ onClose, onMinimize, className }: ChatbotWindowProps) {
  const { messages, isLoading, sendMessage, clearChat, trackClick } = useChatbot();
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendMessage = async (message: string) => {
    await sendMessage(message);
  };

  const handleClearChat = async () => {
    await clearChat();
  };

  const handleSuggestionClick = (suggestion: string) => {
    handleSendMessage(suggestion);
  };

  return (
    <div className={cn(
      'flex flex-col bg-white rounded-lg shadow-xl',
      'w-full max-w-md h-[600px]',
      'border border-gray-200',
      className
    )}>
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-gray-200 bg-gray-50 rounded-t-lg">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 bg-green-500 rounded-full"></div>
          <h3 className="font-semibold text-gray-900">Campus Marketplace Assistant</h3>
        </div>
        
        <div className="flex items-center gap-1">
          {onMinimize && (
            <button
              onClick={onMinimize}
              className="p-1 hover:bg-gray-200 rounded transition-colors"
              aria-label="Minimize"
            >
              <Minimize2 className="w-4 h-4 text-gray-600" />
            </button>
          )}
          
          <button
            onClick={onClose}
            className="p-1 hover:bg-gray-200 rounded transition-colors"
            aria-label="Close"
          >
            <X className="w-4 h-4 text-gray-600" />
          </button>
        </div>
      </div>
      
      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 ? (
          <div className="text-center text-gray-500 mt-8">
            <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              </svg>
            </div>
            <h4 className="font-medium text-gray-900 mb-2">Welcome to Campus Marketplace!</h4>
            <p className="text-sm mb-4">
              I can help you find textbooks, gadgets, and other items. Try asking:
            </p>
            <div className="space-y-2">
              <button
                onClick={() => handleSendMessage("Do you have a used textbook for CMPE 202?")}
                className="block w-full text-left px-3 py-2 bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100 transition-colors text-sm"
              >
                "Do you have a used textbook for CMPE 202?"
              </button>
              <button
                onClick={() => handleSendMessage("laptop under $500")}
                className="block w-full text-left px-3 py-2 bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100 transition-colors text-sm"
              >
                "laptop under $500"
              </button>
              <button
                onClick={() => handleSendMessage("Show me school supplies")}
                className="block w-full text-left px-3 py-2 bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100 transition-colors text-sm"
              >
                "Show me school supplies"
              </button>
            </div>
          </div>
        ) : (
          <>
            {messages.map((message) => (
              <ChatbotMessage
                key={message.id}
                message={message}
              />
            ))}
            
            {isLoading && (
              <div className="flex justify-start">
                <div className="bg-gray-100 text-gray-900 rounded-lg px-4 py-2">
                  <div className="flex items-center gap-2">
                    <div className="flex space-x-1">
                      <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                      <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                      <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                    </div>
                    <span className="text-sm">Thinking...</span>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
        
        <div ref={messagesEndRef} />
      </div>
      
      {/* Input */}
      <div className="p-4 border-t border-gray-200 bg-gray-50 rounded-b-lg">
        <ChatbotInput
          onSend={handleSendMessage}
          disabled={isLoading}
          placeholder="Ask me about items for sale..."
        />
        
        {/* Footer actions */}
        <div className="flex items-center justify-between mt-3">
          <button
            onClick={handleClearChat}
            className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-700 transition-colors"
          >
            <RotateCcw className="w-3 h-3" />
            Clear chat
          </button>
          
          <div className="text-xs text-gray-400">
            Powered by AI
          </div>
        </div>
      </div>
    </div>
  );
}

