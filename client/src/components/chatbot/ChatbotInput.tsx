import React, { useState, useRef, useEffect } from 'react';
import { Send, Loader2 } from 'lucide-react';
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
            'w-full px-4 py-3 pr-12 border border-gray-300 rounded-lg',
            'focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent',
            'resize-none overflow-hidden',
            'placeholder-gray-500',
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
              ? 'bg-blue-600 text-white hover:bg-blue-700'
              : 'bg-gray-300 text-gray-500 cursor-not-allowed'
          )}
        >
          {disabled ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Send className="w-4 h-4" />
          )}
        </button>
      </div>
      
      {/* Character counter */}
      <div className="flex justify-between items-center text-xs text-gray-500">
        <span>
          Press Enter to send, Shift+Enter for new line
        </span>
        <span className={cn(
          isNearLimit && 'text-orange-500',
          remainingChars < 0 && 'text-red-500'
        )}>
          {remainingChars} characters remaining
        </span>
      </div>
    </form>
  );
}

