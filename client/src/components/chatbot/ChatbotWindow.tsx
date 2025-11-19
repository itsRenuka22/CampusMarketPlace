import React, { useEffect, useRef } from 'react';
import { X, Minimize2, RotateCcw, Sparkles, Loader2 } from 'lucide-react';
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
  const {
    messages,
    isLoading,
    isLoadingHistory,
    sendMessage,
    clearChat,
    trackClick,
    handleSuggestionClick
  } = useChatbot();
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

  return (
    <div className={cn(
      'flex flex-col bg-white rounded-lg shadow-xl',
      'w-full max-w-md h-[600px]',
      'border border-gray-200',
      className
    )}>
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-gray-200 bg-gradient-to-r from-blue-600 to-blue-700 rounded-t-lg">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center">
            <Sparkles className="w-4 h-4 text-white" />
          </div>
          <div>
            <h3 className="font-semibold text-white">Campus Marketplace AI</h3>
            <p className="text-xs text-blue-100">Powered by Gemini</p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          {onMinimize && (
            <button
              onClick={onMinimize}
              className="p-1.5 hover:bg-white/20 rounded transition-colors"
              aria-label="Minimize"
            >
              <Minimize2 className="w-4 h-4 text-white" />
            </button>
          )}

          <button
            onClick={onClose}
            className="p-1.5 hover:bg-white/20 rounded transition-colors"
            aria-label="Close"
          >
            <X className="w-4 h-4 text-white" />
          </button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50">
        {isLoadingHistory ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <Loader2 className="w-8 h-8 text-blue-600 animate-spin mx-auto mb-2" />
              <p className="text-sm text-gray-500">Loading conversation...</p>
            </div>
          </div>
        ) : messages.length === 0 ? (
          <div className="text-center text-gray-500 mt-8">
            <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Sparkles className="w-8 h-8 text-blue-600" />
            </div>
            <h4 className="font-medium text-gray-900 mb-2">Welcome to Campus Marketplace!</h4>
            <p className="text-sm mb-4">
              I'm your AI assistant. I can help you find textbooks, gadgets, and other items. Try asking:
            </p>
            <div className="space-y-2">
              <button
                onClick={() => handleSuggestionClick("Do you have a used textbook for CMPE 202?")}
                className="block w-full text-left px-3 py-2 bg-white text-blue-700 rounded-lg hover:bg-blue-50 transition-colors text-sm border border-blue-200"
              >
                "Do you have a used textbook for CMPE 202?"
              </button>
              <button
                onClick={() => handleSuggestionClick("laptop under $500")}
                className="block w-full text-left px-3 py-2 bg-white text-blue-700 rounded-lg hover:bg-blue-50 transition-colors text-sm border border-blue-200"
              >
                "laptop under $500"
              </button>
              <button
                onClick={() => handleSuggestionClick("Show me school supplies")}
                className="block w-full text-left px-3 py-2 bg-white text-blue-700 rounded-lg hover:bg-blue-50 transition-colors text-sm border border-blue-200"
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
                onSuggestionClick={handleSuggestionClick}
                onListingClick={trackClick}
              />
            ))}

            {isLoading && (
              <div className="flex justify-start">
                <div className="bg-white text-gray-900 rounded-lg px-4 py-3 shadow-sm border border-gray-200">
                  <div className="flex items-center gap-2">
                    <div className="flex space-x-1">
                      <div className="w-2 h-2 bg-blue-600 rounded-full animate-bounce"></div>
                      <div className="w-2 h-2 bg-blue-600 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                      <div className="w-2 h-2 bg-blue-600 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                    </div>
                    <span className="text-sm text-gray-500">Thinking...</span>
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="p-4 border-t border-gray-200 bg-white rounded-b-lg">
        <ChatbotInput
          onSend={handleSendMessage}
          disabled={isLoading || isLoadingHistory}
          placeholder="Ask me about items for sale..."
        />

        {/* Footer actions */}
        <div className="flex items-center justify-between mt-3">
          <button
            onClick={handleClearChat}
            className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-700 transition-colors"
            disabled={isLoading}
          >
            <RotateCcw className="w-3 h-3" />
            Clear chat
          </button>

          <div className="flex items-center gap-1 text-xs text-gray-400">
            <Sparkles className="w-3 h-3" />
            AI-powered
          </div>
        </div>
      </div>
    </div>
  );
}
