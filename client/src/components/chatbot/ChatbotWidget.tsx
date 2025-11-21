import React, { useState, useEffect } from 'react';
import { ChatbotButton } from './ChatbotButton';
import { ChatbotWindow } from './ChatbotWindow';
import { cn } from '../../lib/utils';

interface ChatbotWidgetProps {
  className?: string;
}

export function ChatbotWidget({ className }: ChatbotWidgetProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  // Handle window resize for mobile responsiveness
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth < 768) {
        setIsMinimized(false); // Don't minimize on mobile
      }
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleToggle = () => {
    setIsOpen(!isOpen);
    if (isOpen) {
      setUnreadCount(0);
    }
  };

  const handleClose = () => {
    setIsOpen(false);
    setUnreadCount(0);
  };

  const handleMinimize = () => {
    setIsMinimized(!isMinimized);
  };

  // Simulate unread count (in a real app, this would come from state management)
  useEffect(() => {
    if (!isOpen) {
      // This would be replaced with actual unread count logic
      // For now, we'll just show 0
      setUnreadCount(0);
    }
  }, [isOpen]);

  return (
    <div className={cn('fixed bottom-6 right-6 z-50', className)}>
      {/* Chatbot Window */}
      {isOpen && (
        <div className={cn(
          'absolute bottom-16 right-0',
          'transition-all duration-300 ease-in-out',
          isMinimized ? 'opacity-0 scale-95 pointer-events-none' : 'opacity-100 scale-100',
          // Mobile responsiveness
          'w-full max-w-md sm:w-96',
          // Mobile: full screen overlay
          'md:relative md:bottom-0 md:right-0',
          'md:block'
        )}>
          {/* Mobile overlay */}
          <div 
            className="fixed inset-0 bg-black bg-opacity-50 md:hidden"
            onClick={handleClose}
          />
          
          {/* Chat window */}
          <div className={cn(
            'relative',
            // Mobile: full screen
            'h-screen md:h-[600px]',
            // Desktop: positioned window
            'md:absolute md:bottom-0 md:right-0'
          )}>
            <ChatbotWindow
              onClose={handleClose}
              onMinimize={window.innerWidth >= 768 ? handleMinimize : undefined}
              className={cn(
                'h-full',
                // Mobile: full screen
                'md:h-[600px]',
                // Desktop: shadow and border
                'md:shadow-xl md:border md:border-gray-200'
              )}
            />
          </div>
        </div>
      )}
      
      {/* Chatbot Button */}
      <ChatbotButton
        onClick={handleToggle}
        unreadCount={unreadCount}
        className={cn(
          'transition-all duration-300',
          isOpen && 'rotate-45'
        )}
      />
    </div>
  );
}


