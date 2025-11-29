import React from 'react';
import { ChatMessage } from '../../hooks/useChatbot';
import { ListingResultCard } from './ListingResultCard';
import { cn } from '../../lib/utils';

interface ChatbotMessageProps {
  message: ChatMessage;
  onSuggestionClick?: (suggestion: string) => void;
  onListingClick?: (listingId: string) => void;
}

export function ChatbotMessage({ message, onSuggestionClick, onListingClick }: ChatbotMessageProps) {
  const isUser = message.role === 'user';
  const isAssistant = message.role === 'assistant';

  return (
    <div className={cn(
      'flex mb-4',
      isUser ? 'justify-end' : 'justify-start'
    )}>
      <div className={cn(
        'max-w-[85%] rounded-lg px-4 py-3',
        isUser
          ? 'bg-primary text-primary-foreground shadow-md'
          : 'bg-card text-card-foreground shadow-sm border border-card-border'
      )}>
        {/* Message content */}
        <div className="whitespace-pre-wrap break-words text-sm">
          {message.content}
        </div>

        {/* Search results */}
        {isAssistant && message.results && message.results.length > 0 && (
          <div className="mt-3 space-y-2">
            {message.results.map((result) => (
              <ListingResultCard
                key={result.id}
                listing={result}
                onClick={() => onListingClick?.(result.id)}
              />
            ))}
          </div>
        )}

        {/* Search metadata */}
        {isAssistant && message.searchMetadata && message.searchMetadata.totalResults > 0 && (
          <div className="mt-2 pt-2 border-t border-card-border">
            <p className="text-xs text-muted-foreground">
              Found {message.searchMetadata.totalResults} result{message.searchMetadata.totalResults !== 1 ? 's' : ''}
              {message.searchMetadata.category && ` in ${message.searchMetadata.category.toLowerCase()}`}
            </p>
          </div>
        )}

        {/* Suggestions */}
        {isAssistant && message.suggestions && message.suggestions.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {message.suggestions.map((suggestion, index) => (
              <button
                key={index}
                className="px-3 py-1.5 bg-accent text-accent-foreground text-xs rounded-full hover:bg-accent/80 transition-colors border border-accent-border hover-elevate"
                onClick={() => onSuggestionClick?.(suggestion)}
              >
                {suggestion}
              </button>
            ))}
          </div>
        )}

        {/* Timestamp */}
        <div className={cn(
          'text-xs mt-2',
          isUser ? 'text-primary-foreground/70' : 'text-muted-foreground'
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
