import React from 'react';
import { MessageCircle } from 'lucide-react';
import { cn } from '../../lib/utils';

interface ChatbotButtonProps {
  onClick: () => void;
  unreadCount?: number;
  className?: string;
}

export function ChatbotButton({ onClick, unreadCount = 0, className }: ChatbotButtonProps) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'w-14 h-14 rounded-full',
        'bg-primary text-primary-foreground',
        'shadow-lg hover:shadow-xl',
        'transition-all duration-200',
        'hover:scale-105 active:scale-95',
        'hover-elevate active-elevate-2',
        'flex items-center justify-center',
        'group',
        'relative',
        className
      )}
      aria-label="Open chatbot"
    >
      <MessageCircle className="w-6 h-6" />
      
      {/* Unread count badge */}
      {unreadCount > 0 && (
        <span className="absolute -top-1 -right-1 bg-destructive text-destructive-foreground text-xs rounded-full w-5 h-5 flex items-center justify-center font-medium">
          {unreadCount > 9 ? '9+' : unreadCount}
        </span>
      )}
      
      {/* Hover tooltip */}
      <div className="absolute bottom-full right-0 mb-2 px-2 py-1 bg-foreground text-background text-sm rounded opacity-0 group-hover:opacity-100 transition-opacity duration-200 whitespace-nowrap">
        Chat with us!
      </div>
    </button>
  );
}


