// Chatbot API client for frontend

export interface ChatbotRequest {
  message: string;
  sessionId?: string;
  userId?: string;
  context?: Record<string, any>;
}

export interface ChatbotResponse {
  message: string;
  sessionId: string;
  results?: ListingSearchResult[];
  suggestions?: string[];
  timestamp: string;
  searchMetadata?: SearchMetadata;
}

export interface ListingSearchResult {
  id: string;
  title: string;
  description: string;
  price: number;
  category: string;
  condition: string;
  imageUrl?: string;
  seller: SellerInfo;
  relevanceScore?: number;
}

export interface SellerInfo {
  id: string;
  username: string;
  fullName: string;
  isVerified: boolean;
}

export interface SearchMetadata {
  category?: string;
  minPrice?: number;
  maxPrice?: number;
  keywords?: string[];
  totalResults: number;
  searchTime?: number;
  query?: string;
}

export interface ConversationHistory {
  sessionId: string;
  messages: HistoryMessage[];
  messageCount: number;
}

export interface HistoryMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  metadata?: Record<string, any>;
}

export interface ChatbotSuggestions {
  suggestions: string[];
  categories: Array<{
    id: string;
    name: string;
    icon: string;
  }>;
}

export interface AIStatus {
  aiEnabled: boolean;
  provider: string;
  fallbackEnabled: boolean;
  timestamp: string;
}

// API configuration
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api';

/**
 * Send a chat message to the chatbot
 */
export async function sendChatMessage(request: ChatbotRequest): Promise<ChatbotResponse> {
  try {
    const response = await fetch(`${API_BASE_URL}/chatbot/query`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(request),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.message || `HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.error('Error sending chat message:', error);
    throw new Error('Failed to send message. Please try again.');
  }
}

/**
 * Create a new conversation session
 */
export async function createConversation(userId?: string): Promise<string> {
  try {
    const response = await fetch(`${API_BASE_URL}/chatbot/conversations/new`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ userId }),
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    return data.sessionId;
  } catch (error) {
    console.error('Error creating conversation:', error);
    throw new Error('Failed to create conversation. Please try again.');
  }
}

/**
 * Get conversation history
 */
export async function getConversationHistory(sessionId: string): Promise<ConversationHistory> {
  try {
    const response = await fetch(`${API_BASE_URL}/chatbot/conversations/${sessionId}`, {
      method: 'GET',
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    return await response.json();
  } catch (error) {
    console.error('Error getting conversation history:', error);
    throw new Error('Failed to get conversation history. Please try again.');
  }
}

/**
 * Clear/delete a conversation
 */
export async function clearConversation(sessionId: string): Promise<void> {
  try {
    const response = await fetch(`${API_BASE_URL}/chatbot/conversations/${sessionId}`, {
      method: 'DELETE',
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
  } catch (error) {
    console.error('Error clearing conversation:', error);
    throw new Error('Failed to clear conversation. Please try again.');
  }
}

/**
 * Track listing click for analytics
 */
export async function trackListingClick(listingId: string, sessionId: string, userId?: string): Promise<void> {
  try {
    const response = await fetch(`${API_BASE_URL}/chatbot/analytics/click`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ listingId, sessionId, userId }),
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
  } catch (error) {
    console.error('Error tracking click:', error);
    // Don't throw error for analytics - it shouldn't break the user experience
  }
}

/**
 * Get suggested queries and categories
 */
export async function getSuggestions(): Promise<ChatbotSuggestions> {
  try {
    const response = await fetch(`${API_BASE_URL}/chatbot/suggestions`, {
      method: 'GET',
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    return await response.json();
  } catch (error) {
    console.error('Error getting suggestions:', error);
    // Return default suggestions on error
    return {
      suggestions: [
        'Find textbooks for CMPE 202',
        'Laptops under $500',
        'Used furniture',
        'School supplies',
      ],
      categories: [
        { id: 'TEXTBOOKS', name: 'Textbooks', icon: 'book' },
        { id: 'GADGETS', name: 'Electronics', icon: 'laptop' },
        { id: 'ESSENTIALS', name: 'Essentials', icon: 'backpack' },
        { id: 'NON_ESSENTIALS', name: 'Furniture & More', icon: 'chair' },
      ],
    };
  }
}

/**
 * Health check for chatbot service
 */
export async function checkChatbotHealth(): Promise<boolean> {
  try {
    const response = await fetch(`${API_BASE_URL}/chatbot/health`, {
      method: 'GET',
    });

    return response.ok;
  } catch (error) {
    console.error('Error checking chatbot health:', error);
    return false;
  }
}

/**
 * Get AI status
 */
export async function getAIStatus(): Promise<AIStatus> {
  try {
    const response = await fetch(`${API_BASE_URL}/chatbot/ai-status`, {
      method: 'GET',
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    return await response.json();
  } catch (error) {
    console.error('Error getting AI status:', error);
    return {
      aiEnabled: false,
      provider: 'Unknown',
      fallbackEnabled: true,
      timestamp: new Date().toISOString(),
    };
  }
}
