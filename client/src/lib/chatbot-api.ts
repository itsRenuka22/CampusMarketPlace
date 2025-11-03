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
      throw new Error(`HTTP error! status: ${response.status}`);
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
export async function createConversation(): Promise<string> {
  try {
    const response = await fetch(`${API_BASE_URL}/chatbot/conversations/new`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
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
export async function trackListingClick(listingId: string, sessionId: string): Promise<void> {
  try {
    const response = await fetch(`${API_BASE_URL}/chatbot/analytics/click`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ listingId, sessionId }),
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
 * Get conversation history (placeholder for future implementation)
 */
export async function getConversationHistory(sessionId: string): Promise<any> {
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

