import { useState, useEffect, useCallback } from 'react';
import {
  sendChatMessage,
  createConversation,
  clearConversation,
  trackListingClick,
  getConversationHistory,
  type ChatbotResponse,
  type ChatbotRequest
} from '../lib/chatbot-api';
import { useAuth } from '../contexts/AuthContext';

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
  isLoadingHistory: boolean;
  sendMessage: (message: string) => Promise<void>;
  clearChat: () => Promise<void>;
  trackClick: (listingId: string) => void;
  handleSuggestionClick: (suggestion: string) => void;
}

const SESSION_STORAGE_KEY = 'chatbot_session_id';

export function useChatbot(): UseChatbotReturn {
  const { user } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);

  // Load conversation history
  const loadHistory = useCallback(async (sid: string) => {
    try {
      setIsLoadingHistory(true);
      const history = await getConversationHistory(sid);

      if (history.messages && history.messages.length > 0) {
        const loadedMessages: ChatMessage[] = history.messages.map(msg => ({
          id: msg.id,
          role: msg.role as 'user' | 'assistant',
          content: msg.content,
          timestamp: new Date(msg.timestamp),
          // Metadata from assistant messages might contain results
          results: msg.metadata?.results,
          suggestions: msg.metadata?.suggestions,
          searchMetadata: msg.metadata?.searchMetadata,
        }));
        setMessages(loadedMessages);
      }
    } catch (error) {
      console.error('Failed to load conversation history:', error);
      // Don't show error to user, just start fresh
    } finally {
      setIsLoadingHistory(false);
    }
  }, []);

  // Initialize session on mount
  useEffect(() => {
    const initializeSession = async () => {
      try {
        // Check for existing session in localStorage
        const existingSessionId = localStorage.getItem(SESSION_STORAGE_KEY);

        if (existingSessionId) {
          setSessionId(existingSessionId);
          // Load conversation history for existing session
          await loadHistory(existingSessionId);
        } else {
          // Create new session
          const newSessionId = await createConversation(user?.id);
          setSessionId(newSessionId);
          localStorage.setItem(SESSION_STORAGE_KEY, newSessionId);
        }
      } catch (error) {
        console.error('Failed to initialize chatbot session:', error);
        // Still try to create a new session
        try {
          const newSessionId = await createConversation(user?.id);
          setSessionId(newSessionId);
          localStorage.setItem(SESSION_STORAGE_KEY, newSessionId);
        } catch (createError) {
          console.error('Failed to create new session:', createError);
        }
      }
    };

    initializeSession();
  }, [loadHistory, user?.id]);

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
        userId: user?.id, // Include user ID for authentication checks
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
        suggestions: ['Try again', 'Start over', 'Browse marketplace'],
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
      const newSessionId = await createConversation(user?.id);
      setSessionId(newSessionId);

      // Clear messages
      setMessages([]);

    } catch (error) {
      console.error('Failed to clear chat:', error);
      // Still clear local state even if server call fails
      setMessages([]);
    }
  }, [sessionId, user?.id]);

  // Track listing click
  const trackClick = useCallback((listingId: string) => {
    if (sessionId) {
      trackListingClick(listingId, sessionId, user?.id).catch(error => {
        console.error('Failed to track click:', error);
      });
    }
  }, [sessionId, user?.id]);

  // Handle suggestion click - sends suggestion as a message
  const handleSuggestionClick = useCallback((suggestion: string) => {
    sendMessage(suggestion);
  }, [sendMessage]);

  return {
    messages,
    sessionId,
    isLoading,
    isLoadingHistory,
    sendMessage,
    clearChat,
    trackClick,
    handleSuggestionClick,
  };
}
