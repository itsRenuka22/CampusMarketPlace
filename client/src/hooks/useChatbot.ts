import { useState, useEffect, useCallback } from 'react';
import { sendChatMessage, createConversation, clearConversation, trackListingClick, type ChatbotResponse, type ChatbotRequest } from '../lib/chatbot-api';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  results?: ChatbotResponse['results'];
  suggestions?: string[];
  searchMetadata?: ChatbotResponse['searchMetadata'];
}

export interface UseChatbotReturn {
  messages: ChatMessage[];
  sessionId: string | null;
  isLoading: boolean;
  sendMessage: (message: string) => Promise<void>;
  clearChat: () => Promise<void>;
  trackClick: (listingId: string) => void;
}

const SESSION_STORAGE_KEY = 'chatbot_session_id';

export function useChatbot(): UseChatbotReturn {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // Initialize session on mount
  useEffect(() => {
    const initializeSession = async () => {
      try {
        // Check for existing session in localStorage
        const existingSessionId = localStorage.getItem(SESSION_STORAGE_KEY);
        
        if (existingSessionId) {
          setSessionId(existingSessionId);
        } else {
          // Create new session
          const newSessionId = await createConversation();
          setSessionId(newSessionId);
          localStorage.setItem(SESSION_STORAGE_KEY, newSessionId);
        }
      } catch (error) {
        console.error('Failed to initialize chatbot session:', error);
        // Still try to create a new session
        try {
          const newSessionId = await createConversation();
          setSessionId(newSessionId);
          localStorage.setItem(SESSION_STORAGE_KEY, newSessionId);
        } catch (createError) {
          console.error('Failed to create new session:', createError);
        }
      }
    };

    initializeSession();
  }, []);

  // Persist sessionId to localStorage when it changes
  useEffect(() => {
    if (sessionId) {
      localStorage.setItem(SESSION_STORAGE_KEY, sessionId);
    } else {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    }
  }, [sessionId]);

  // Send message to chatbot
  const sendMessage = useCallback(async (message: string) => {
    if (!sessionId || isLoading || !message.trim()) {
      return;
    }

    setIsLoading(true);

    try {
      // Add user message to state immediately
      const userMessage: ChatMessage = {
        id: `user-${Date.now()}`,
        role: 'user',
        content: message.trim(),
        timestamp: new Date(),
      };

      setMessages(prev => [...prev, userMessage]);

      // Send to API
      const request: ChatbotRequest = {
        message: message.trim(),
        sessionId,
      };

      const response = await sendChatMessage(request);

      // Add assistant response to state
      const assistantMessage: ChatMessage = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: response.message,
        timestamp: new Date(response.timestamp),
        results: response.results,
        suggestions: response.suggestions,
        searchMetadata: response.searchMetadata,
      };

      setMessages(prev => [...prev, assistantMessage]);

    } catch (error) {
      console.error('Failed to send message:', error);
      
      // Add error message to state
      const errorMessage: ChatMessage = {
        id: `error-${Date.now()}`,
        role: 'assistant',
        content: 'I\'m sorry, I encountered an error. Please try again.',
        timestamp: new Date(),
      };

      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  }, [sessionId, isLoading]);

  // Clear chat and create new session
  const clearChat = useCallback(async () => {
    if (!sessionId) {
      return;
    }

    try {
      // Clear conversation on server
      await clearConversation(sessionId);
      
      // Create new session
      const newSessionId = await createConversation();
      setSessionId(newSessionId);
      
      // Clear messages
      setMessages([]);
      
    } catch (error) {
      console.error('Failed to clear chat:', error);
      // Still clear local state even if server call fails
      setMessages([]);
    }
  }, [sessionId]);

  // Track listing click
  const trackClick = useCallback((listingId: string) => {
    if (sessionId) {
      trackListingClick(listingId, sessionId).catch(error => {
        console.error('Failed to track click:', error);
      });
    }
  }, [sessionId]);

  return {
    messages,
    sessionId,
    isLoading,
    sendMessage,
    clearChat,
    trackClick,
  };
}

