const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api';

export interface User {
  id: string;
  username: string;
  email: string;
  fullName: string;
  studentId?: string;
  bio?: string;
  profileImageUrl?: string;
  isVerified?: boolean;
  suspended?: boolean;
  deleted?: boolean;
  role?: string;
  createdAt: string;
}

export interface Listing {
  id: string;
  title: string;
  description: string;
  price: number;
  category: string;
  condition: string;
  location: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  seller: User;
  imageUrls?: string[];
}

export interface Message {
  id: string;
  content: string;
  isRead: boolean;
  createdAt: string;
  sender: User;
  receiver: User;
  listingId?: string;
}

export interface Report {
  id: number;
  listingId: string;
  userId: string;
  reason: 'SPAM' | 'FRAUD' | 'INAPPROPRIATE_CONTENT' | 'OTHER';
  notes?: string;
  evidenceUrl?: string;
  createdAt: string;
  status: 'OPEN' | 'PENDING' | 'UNDER_REVIEW' | 'RESOLVED';
}

export interface ModerationAction {
  id: number;
  adminId: string;
  action: string;
  reportId?: number | null;
  listingId?: string | null;
  reason?: string | null;
  notes?: string | null;
  createdAt: string;
}

export interface SearchParams {
  title?: string;
  category?: string;
  minPrice?: number;
  maxPrice?: number;
  page?: number;
  size?: number;
}

class ApiService {
  private baseUrl: string;

  constructor(baseUrl: string = API_BASE_URL) {
    this.baseUrl = baseUrl;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`;
    const token = localStorage.getItem('authToken');

    const config: RequestInit = {
      headers: {
        'Content-Type': 'application/json',
        ...(token && { Authorization: `Bearer ${token}` }),
        ...options.headers,
      },
      ...options,
    };

    try {
      const response = await fetch(url, config);

      if (!response.ok) {
        // Try to parse error body for richer message
        const contentType = response.headers.get('content-type') || '';
        let errorBody: any = null;
        try {
          if (contentType.includes('application/json')) {
            errorBody = await response.json();
          } else {
            errorBody = await response.text();
          }
        } catch (e) {
          // ignore parse errors
        }

        const message = errorBody && typeof errorBody === 'object' && errorBody.message
          ? errorBody.message
          : (typeof errorBody === 'string' ? errorBody : `${response.status} ${response.statusText}`);

        const err = new Error(`API request failed: ${message}`);
        // @ts-ignore attach status for callers
        err.status = response.status;
        throw err;
      }

      // Handle empty responses (like DELETE requests)
      const contentType = response.headers.get('content-type');
      if (!contentType) {
        return {} as T;
      }

      if (contentType.includes('application/json')) {
        const data = await response.json();
        return data as T;
      }

      // If server returned plain text (like success messages), return that as well
      const text = await response.text();
      // @ts-ignore allow returning string into T when expected
      return text as unknown as T;
    } catch (error) {
      console.warn(`API request failed for ${endpoint}:`, error);
      throw error;
    }
  }

  // Helper to get parsed current user from localStorage
  private getCurrentUser(): Partial<User> | null {
    try {
      const u = localStorage.getItem('currentUser');
      if (!u) return null;
      return JSON.parse(u) as Partial<User>;
    } catch (e) {
      return null;
    }
  }

  // User API
  async login(email: string, password: string): Promise<{ user: User; token: string }> {
    const response = await this.request<{ user: User; token: string }>('/users/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    
    // Store the token for future requests
    localStorage.setItem('authToken', response.token);
    return response;
  }

  async signup(email: string, password: string, fullName: string, studentId?: string): Promise<User> {
    // Generate username from email (part before @)
    const username = email.split('@')[0];
    
    const response = await this.request<{ user: User; token: string }>('/users/register', {
      method: 'POST',
      body: JSON.stringify({ email, password, fullName, username, studentId }),
    });
    
    // Store the token for future requests
    localStorage.setItem('authToken', response.token);
    return response.user;
  }

  async registerUser(userData: Partial<User>, password: string): Promise<User> {
    // Ensure username is included
    const userDataWithUsername = {
      ...userData,
      username: userData.username || userData.email?.split('@')[0] || 'user'
    };
    
    return this.request<User>('/users/register', {
      method: 'POST',
      body: JSON.stringify({ ...userDataWithUsername, password }),
    });
  }

  async getUserById(id: string): Promise<User> {
    return this.request<User>(`/users/${id}`);
  }

  async getUserByUsername(username: string): Promise<User> {
    return this.request<User>(`/users/username/${username}`);
  }

  async updateUser(id: string, userData: Partial<User>): Promise<User> {
    return this.request<User>(`/users/${id}`, {
      method: 'PUT',
      body: JSON.stringify(userData),
    });
  }

  async deleteUser(id: string): Promise<void> {
    return this.request<void>(`/users/${id}`, {
      method: 'DELETE',
    });
  }

  async checkUsername(username: string): Promise<boolean> {
    const response = await this.request<boolean>(`/users/check-username?username=${username}`);
    return response;
  }

  async checkEmail(email: string): Promise<boolean> {
    const response = await this.request<boolean>(`/users/check-email?email=${email}`);
    return response;
  }

  // Admin: fetch all users
  async getAllUsers(): Promise<User[]> {
    return this.request<User[]>(`/users`);
  }

  // Admin-specific user management endpoints
  async getAllUsersForAdmin(): Promise<User[]> {
    return this.request<User[]>(`/admin/users`);
  }

  async getRecentUsers(limit: number = 5): Promise<User[]> {
    return this.request<User[]>(`/admin/users/recent?limit=${limit}`);
  }

  async suspendUser(userId: string, suspended: boolean): Promise<string> {
    return this.request<string>(`/admin/users/${userId}/suspend`, {
      method: 'PUT',
      body: JSON.stringify({ suspended }),
    });
  }

  async updateUserStatus(userId: string, suspended: boolean): Promise<string> {
    return this.request<string>(`/admin/users/${userId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ suspended }),
    });
  }

  async deleteUserAsAdmin(userId: string): Promise<void> {
    return this.request<void>(`/admin/users/${userId}`, {
      method: 'DELETE',
    });
  }

  // Listing API
  async createListing(listingData: Partial<Listing>): Promise<Listing> {
    // Get current user ID for authentication
    const currentUser = JSON.parse(localStorage.getItem('currentUser') || '{}');
    const userId = currentUser.id;
    
    return this.request<Listing>('/listings', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-User-ID': userId // Send user ID in header
      },
      body: JSON.stringify(listingData),
    });
  }

  async createListingWithImages(
    title: string,
    description: string,
    price: number,
    category: string,
    condition: string,
    location: string,
    files: File[]
  ): Promise<Listing> {
    const formData = new FormData();
    formData.append('title', title);
    formData.append('description', description);
    formData.append('price', price.toString());
    formData.append('category', category);
    formData.append('condition', condition);
    formData.append('location', location);
    
    files.forEach(file => {
      formData.append('files', file);
    });

    const token = localStorage.getItem('authToken');
    const currentUser = JSON.parse(localStorage.getItem('currentUser') || '{}');
    const userId = currentUser.id;
    
    const response = await fetch(`${this.baseUrl}/listings/with-images`, {
      method: 'POST',
      headers: {
        ...(token && { Authorization: `Bearer ${token}` }),
        ...(userId && { 'X-User-ID': userId }),
      },
      body: formData,
    });

    if (!response.ok) {
      throw new Error(`API request failed: ${response.status} ${response.statusText}`);
    }

    return response.json();
  }

  async getListingById(id: string): Promise<Listing> {
    return this.request<Listing>(`/listings/${id}`);
  }

  async getAllListings(page: number = 0, size: number = 20): Promise<{ content: Listing[]; totalElements: number; totalPages: number }> {
    return await this.request<{ content: Listing[]; totalElements: number; totalPages: number }>(`/listings?page=${page}&size=${size}`);
  }

  async getListingsBySeller(sellerId: string, page: number = 0, size: number = 20): Promise<{ content: Listing[]; totalElements: number; totalPages: number }> {
    return this.request<{ content: Listing[]; totalElements: number; totalPages: number }>(`/listings/seller/${sellerId}?page=${page}&size=${size}`);
  }

  async getListingsByCategory(category: string, page: number = 0, size: number = 20): Promise<{ content: Listing[]; totalElements: number; totalPages: number }> {
    return await this.request<{ content: Listing[]; totalElements: number; totalPages: number }>(`/listings/category/${category}?page=${page}&size=${size}`);
  }

  async searchListings(params: SearchParams): Promise<{ content: Listing[]; totalElements: number; totalPages: number }> {
    const searchParams = new URLSearchParams();
    
    if (params.title) searchParams.append('title', params.title);
    if (params.category) searchParams.append('category', params.category);
    if (params.minPrice) searchParams.append('minPrice', params.minPrice.toString());
    if (params.maxPrice) searchParams.append('maxPrice', params.maxPrice.toString());
    if (params.page) searchParams.append('page', params.page.toString());
    if (params.size) searchParams.append('size', params.size.toString());

    return this.request<{ content: Listing[]; totalElements: number; totalPages: number }>(`/listings/search?${searchParams.toString()}`);
  }

  async searchByText(query: string, page: number = 0, size: number = 20): Promise<{ content: Listing[]; totalElements: number; totalPages: number }> {
    return await this.request<{ content: Listing[]; totalElements: number; totalPages: number }>(`/listings/search/text?query=${encodeURIComponent(query)}&page=${page}&size=${size}`);
  }

  async getFeaturedListings(): Promise<Listing[]> {
    return await this.request<Listing[]>('/listings/featured');
  }

  async getRecentListings(limit: number = 5): Promise<Listing[]> {
    return this.request<Listing[]>(`/admin/listings/recent?limit=${limit}`);
  }

  async getAllListingsForAdmin(page: number = 0, size: number = 50): Promise<{ content: Listing[]; totalElements: number; totalPages: number }> {
    return this.request<{ content: Listing[]; totalElements: number; totalPages: number }>(`/admin/listings/all?page=${page}&size=${size}`);
  }

  async updateListing(id: string, listingData: Partial<Listing>): Promise<Listing> {
    return this.request<Listing>(`/listings/${id}`, {
      method: 'PUT',
      body: JSON.stringify(listingData),
    });
  }

  async deleteListing(id: string): Promise<void> {
    const currentUser = JSON.parse(localStorage.getItem('currentUser') || '{}');
    const userId = currentUser.id;
    
    return this.request<void>(`/listings/${id}`, {
      method: 'DELETE',
      headers: {
        ...(userId && { 'X-User-ID': userId }),
      },
    });
  }

  async markAsSold(id: string): Promise<Listing> {
    return this.request<Listing>(`/listings/${id}/sold`, {
      method: 'PUT',
    });
  }

  // AI Assistant API
  async chatWithAI(message: string, context?: string): Promise<{ response: string }> {
    try {
      return await this.request<{ response: string }>('/ai/chat', {
        method: 'POST',
        body: JSON.stringify({ message, context }),
      });
    } catch (error) {
      console.warn('Using mock AI response');
      // Simple mock responses based on keywords
      const lowerMessage = message.toLowerCase();
      let response = "I'm here to help you with your campus marketplace needs! ";
      
      if (lowerMessage.includes('textbook') || lowerMessage.includes('book')) {
        response += "I can help you find textbooks. Try searching in the Textbooks category or use keywords like 'calculus', 'chemistry', or 'physics'.";
      } else if (lowerMessage.includes('laptop') || lowerMessage.includes('computer') || lowerMessage.includes('electronics')) {
        response += "For electronics like laptops and computers, check the Electronics category. Make sure to verify the condition before purchasing.";
      } else if (lowerMessage.includes('furniture') || lowerMessage.includes('desk') || lowerMessage.includes('chair')) {
        response += "Furniture items are great for dorm rooms! Look in the Furniture category for desks, chairs, and storage solutions.";
      } else if (lowerMessage.includes('clothing') || lowerMessage.includes('jacket') || lowerMessage.includes('shirt')) {
        response += "Clothing items are available in the Clothing category. Check the size and condition before buying.";
      } else if (lowerMessage.includes('search') || lowerMessage.includes('find')) {
        response += "Use the search bar at the top to find specific items. You can also filter by category using the sidebar.";
      } else {
        response += "You can browse listings by category, use the search function, or ask me about specific items you're looking for.";
      }
      
      return { response };
    }
  }

  async getSearchSuggestions(query: string): Promise<{ suggestions: string }> {
    return this.request<{ suggestions: string }>(`/ai/search-suggestions?query=${encodeURIComponent(query)}`);
  }

  // Message API
  async sendMessage(receiverId: string, content: string, listingId?: string): Promise<Message> {
    // Get current user ID from localStorage or context
    const currentUser = JSON.parse(localStorage.getItem('currentUser') || '{}');
    const senderId = currentUser.id;
    
    if (!senderId) {
      throw new Error('User not authenticated');
    }
    
    return this.request<Message>('/messages', {
      method: 'POST',
      body: JSON.stringify({ receiverId, content, listingId, senderId }),
    });
  }

  async getConversations(): Promise<any[]> {
    // Get current user ID from localStorage or context
    const currentUser = JSON.parse(localStorage.getItem('currentUser') || '{}');
    const userId = currentUser.id;
    
    if (!userId) {
      throw new Error('User not authenticated');
    }
    
    return this.request<any[]>(`/messages/conversations?userId=${userId}`);
  }

  async getMessages(conversationId: string): Promise<Message[]> {
    return this.request<Message[]>(`/messages/conversation/${conversationId}`);
  }

  async getMessagesWithUser(userId: string): Promise<Message[]> {
    return this.request<Message[]>(`/messages/user/${userId}`);
  }

  async markMessageAsRead(messageId: string): Promise<void> {
    return this.request<void>(`/messages/${messageId}/read`, {
      method: 'PUT',
    });
  }

  async markConversationAsRead(conversationId: string): Promise<void> {
    return this.request<void>(`/messages/conversation/${conversationId}/read`, {
      method: 'PUT',
    });
  }

  // Report API
  async submitReport(listingId: string, reportData: Partial<Report>): Promise<void> {
    // Validate basic fields
    if (!listingId) {
      throw new Error('Invalid report data: listingId is required');
    }

    const currentUser = this.getCurrentUser();
    const userId = currentUser?.id || reportData.userId || null;

    if (!userId) {
      throw new Error('User not authenticated. Please log in to submit a report.');
    }

    // Validate report reason
    const validReasons = ['SPAM', 'FRAUD', 'INAPPROPRIATE_CONTENT', 'OTHER'];
    if (!reportData.reason || !validReasons.includes(reportData.reason as any)) {
      throw new Error('Invalid report reason');
    }

    // Validate evidence URL if provided
    if (reportData.evidenceUrl) {
      try {
        new URL(reportData.evidenceUrl);
      } catch {
        throw new Error('Invalid evidence URL format');
      }
    }

    // Build payload and include userId
    const payload = {
      ...reportData,
      userId,
    };

    console.debug('Submitting report with payload:', payload);

    const url = `/reports/${encodeURIComponent(listingId)}`;

    try {
      // Some endpoints return plain text messages; request will return string in that case
      const resp = await this.request<string>(url, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      console.debug('Report submission response:', resp);
      return;
    } catch (err: any) {
      if (err && err.status === 403) {
        throw new Error('Forbidden: you do not have permission to submit this report.');
      }
      throw new Error(err?.message || 'Failed to submit report');
    }
  }

  // Moderation / Audit APIs
  async getModerationActions(): Promise<ModerationAction[]> {
    return this.request<ModerationAction[]>('/admin/moderation/actions');
  }

  async performModerationAction(request: { reportId: number; action: string; notes?: string; listingId?: string }): Promise<ModerationAction> {
    return this.request<ModerationAction>('/admin/moderation/action', {
      method: 'POST',
      body: JSON.stringify(request),
    });
  }

  async getUserReports(userId: string): Promise<Report[]> {
    return this.request<Report[]>(`/reports/user/${userId}`);
  }

  async getMyReports(): Promise<Report[]> {
    const currentUser = JSON.parse(localStorage.getItem('currentUser') || '{}');
    const userId = currentUser.id;
    
    if (!userId) {
      throw new Error('User not authenticated');
    }
    
    return this.request<Report[]>(`/reports/user/${userId}`);
  }

  // Admin Report API
  async getAllReports(status?: string, reason?: string, listingId?: string): Promise<Report[]> {
    const params = new URLSearchParams();
    if (status) params.append('status', status);
    if (reason) params.append('reason', reason);
    if (listingId) params.append('listingId', listingId);
    
    const queryString = params.toString();
    const endpoint = queryString ? `/admin/reports?${queryString}` : '/admin/reports';
    
    return this.request<Report[]>(endpoint);
  }

  async dismissReport(reportId: string | number): Promise<void> {
    return this.request<void>(`/admin/reports/${reportId}/dismiss`, {
      method: 'POST',
    });
  }

  async resolveReport(reportId: string | number): Promise<void> {
    return this.request<void>(`/admin/reports/${reportId}/resolve`, {
      method: 'POST',
    });
  }

  // Settings API (GET list, GET single, PUT single, PATCH batch)
  async getAllSettings(): Promise<{ key: string; value: any }[]> {
    return this.request<{ key: string; value: any }[]>('/admin/settings');
  }

  async getSetting(key: string): Promise<any> {
    return this.request<any>(`/admin/settings/${encodeURIComponent(key)}`);
  }

  async updateSetting(key: string, value: any): Promise<void> {
    return this.request<void>(`/admin/settings/${encodeURIComponent(key)}`, {
      method: 'PUT',
      body: JSON.stringify({ value }),
    });
  }

  async batchUpdateSettings(items: { key: string; value: any }[]): Promise<void> {
    // sanitize items: remove entries with no key or undefined values to ensure valid JSON
    const clean = (items || [])
      .filter(i => i && i.key && i.key.length > 0 && i.value !== undefined)
      .map(i => ({ key: i.key, value: i.value }));

    return this.request<void>('/admin/settings/batch', {
      method: 'PATCH',
      body: JSON.stringify({ items: clean }),
    });
  }

  async getDashboardStats(): Promise<{ totalUsers: number; activeListings: number; messagesToday: number; systemStatus: string }> {
    return this.request<{ totalUsers: number; activeListings: number; messagesToday: number; systemStatus: string }>('/admin/dashboard/stats');
  }

  async getUserCount(): Promise<{ totalUsers: number }> {
    return this.request<{ totalUsers: number }>(`/admin/stats/users/count`);
  }

  async getSettingAudit(key: string): Promise<any[]> {
    return this.request<any[]>(`/admin/settings/audit?key=${encodeURIComponent(key)}`);
  }
}

export const apiService = new ApiService();
export default apiService;
