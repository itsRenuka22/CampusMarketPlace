import React from 'react';
import { ChatMessage } from '../../hooks/useChatbot';
import { ListingResultCard } from './ListingResultCard';
import { cn } from '../../lib/utils';

interface ChatbotMessageProps {
  message: ChatMessage;
}

export function ChatbotMessage({ message }: ChatbotMessageProps) {
  const isUser = message.role === 'user';
  const isAssistant = message.role === 'assistant';

  return (
    <div className={cn(
      'flex mb-4',
      isUser ? 'justify-end' : 'justify-start'
    )}>
      <div className={cn(
        'max-w-[80%] rounded-lg px-4 py-2',
        isUser 
          ? 'bg-blue-600 text-white' 
          : 'bg-gray-100 text-gray-900'
      )}>
        {/* Message content */}
        <div className="whitespace-pre-wrap break-words">
          {message.content}
        </div>
        
        {/* Search results */}
        {isAssistant && message.results && message.results.length > 0 && (
          <div className="mt-3 space-y-2">
            {message.results.map((result) => (
              <ListingResultCard
                key={result.id}
                listing={result}
              />
            ))}
          </div>
        )}
        
        {/* Suggestions */}
        {isAssistant && message.suggestions && message.suggestions.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {message.suggestions.map((suggestion, index) => (
              <button
                key={index}
                className="px-3 py-1 bg-blue-100 text-blue-700 text-sm rounded-full hover:bg-blue-200 transition-colors"
                onClick={() => {
                  // This would be handled by the parent component
                  console.log('Suggestion clicked:', suggestion);
                }}
              >
                {suggestion}
              </button>
            ))}
          </div>
        )}
        
        {/* Timestamp */}
        <div className={cn(
          'text-xs mt-1',
          isUser ? 'text-blue-100' : 'text-gray-500'
        )}>
          {message.timestamp.toLocaleTimeString([], { 
            hour: '2-digit', 
            minute: '2-digit' 
          })}
        </div>
      </div>
    </div>
  );
}

