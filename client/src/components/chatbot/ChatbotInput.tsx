import React, { useState, useRef, useEffect } from 'react';
import { Send, Loader2, Mic } from 'lucide-react';
import { cn } from '../../lib/utils';

interface ChatbotInputProps {
  onSend: (message: string) => void;
  disabled?: boolean;
  placeholder?: string;
  maxLength?: number;
  className?: string;
}

export function ChatbotInput({ 
  onSend, 
  disabled = false, 
  placeholder = "Type your message...",
  maxLength = 1000,
  className 
}: ChatbotInputProps) {
  const [message, setMessage] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (message.trim() && !disabled) {
      onSend(message.trim());
      setMessage('');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  }, [message]);

  const remainingChars = maxLength - message.length;
  const isNearLimit = remainingChars < 100;

  return (
    <form onSubmit={handleSubmit} className={cn('flex flex-col gap-2', className)}>
      <div className="relative">
        <textarea
          ref={textareaRef}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          disabled={disabled}
          maxLength={maxLength}
          rows={1}
          className={cn(
            'w-full px-4 py-3 pr-12 border border-input rounded-lg',
            'focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent',
            'resize-none overflow-hidden',
            'bg-background text-foreground',
            'placeholder:text-muted-foreground',
            disabled && 'opacity-50 cursor-not-allowed'
          )}
          style={{ minHeight: '48px', maxHeight: '120px' }}
        />
        
        <button
          type="submit"
          disabled={disabled || !message.trim()}
          className={cn(
            'absolute right-2 top-1/2 -translate-y-1/2',
            'w-8 h-8 rounded-lg flex items-center justify-center',
            'transition-colors duration-200',
            message.trim() && !disabled
              ? 'bg-primary text-primary-foreground hover-elevate active-elevate-2'
              : 'bg-muted text-muted-foreground cursor-not-allowed'
          )}
        >
          {disabled ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Send className="w-4 h-4" />
          )}
        </button>
      </div>
      
      {/* Character counter and hints */}
      <div className="flex justify-between items-center text-xs text-muted-foreground">
        <span>
          Enter to send
        </span>
        {isNearLimit && (
          <span className={cn(
            'text-destructive/80',
            remainingChars < 0 && 'text-destructive'
          )}>
            {remainingChars}
          </span>
        )}
      </div>
    </form>
  );
}


