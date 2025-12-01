import { Client } from '@stomp/stompjs';
// @ts-ignore - SockJS doesn't have TypeScript definitions
import SockJS from 'sockjs-client';
import { getApiBaseUrl } from '@/lib/utils';

export interface Message {
  id: string;
  content: string;
  sender: {
    id: string;
    fullName: string;
    email: string;
    profileImageUrl: string;
  };
  receiver: {
    id: string;
    fullName: string;
    email: string;
    profileImageUrl: string;
  };
  listingId?: string;
  isRead: boolean;
  createdAt: string;
}

class WebSocketService {
  private client: Client | null = null;
  private isConnected = false;
  private messageCallbacks: ((message: Message) => void)[] = [];
  private currentUserId: string | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectInterval: NodeJS.Timeout | null = null;
  private connectionStatusCallbacks: ((status: boolean) => void)[] = [];
  private shouldStopReconnecting = false; // Flag to stop reconnection after too many failures

  connect(userId: string) {
    if (this.isConnected && this.currentUserId === userId) {
      console.log('WebSocket already connected for user:', userId);
      return;
    }

    // Disconnect existing connection if different user
    if (this.currentUserId !== userId) {
      this.disconnect();
    }

    this.currentUserId = userId;
    this.reconnectAttempts = 0;
    
    // Construct WebSocket URL from API base URL
    // Convert https:// to wss:// and http:// to ws:// for proper WebSocket protocol
    const apiBase = getApiBaseUrl();
    let wsBase = apiBase.replace(/\/api$/, '');
    
    // Handle relative URLs (e.g., "/api" -> use window.location)
    if (wsBase.startsWith('/')) {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      wsBase = `${protocol}//${window.location.host}`;
    } else {
      // Replace protocol: https -> wss, http -> ws
      if (wsBase.startsWith('https://')) {
        wsBase = wsBase.replace(/^https:/, 'wss:');
      } else if (wsBase.startsWith('http://')) {
        wsBase = wsBase.replace(/^http:/, 'ws:');
      }
    }
    const wsUrl = `${wsBase}/ws`;
    
    console.log('=== WEBSOCKET CONNECTION ATTEMPT ===');
    console.log('Attempting to connect WebSocket for user:', userId);
    console.log('WebSocket URL:', wsUrl);

    this.client = new Client({
      // STOMP heartbeat settings (ms) - keep short for responsiveness
      heartbeatIncoming: 5000,
      heartbeatOutgoing: 5000,
      webSocketFactory: () => new SockJS(wsUrl),
      debug: (str) => {
        console.log('WebSocket Debug:', str);
      },
      onConnect: (frame) => {
        console.log('WebSocket connected successfully:', frame);
        this.isConnected = true;
        this.reconnectAttempts = 0;
        this.shouldStopReconnecting = false; // Reset flag on successful connection
        this.notifyConnectionStatus(true);
        
        // Subscribe to user-specific messages
        const subscription = this.client?.subscribe(`/user/${userId}/queue/messages`, (message) => {
          console.log('=== WEBSOCKET SUBSCRIPTION RECEIVED ===');
          console.log('Raw message body:', message.body);
          console.log('Message headers:', message.headers);
          try {
            const messageData = JSON.parse(message.body);
            console.log('Parsed message data:', messageData);
            console.log('Calling message callbacks, count:', this.messageCallbacks.length);
            this.messageCallbacks.forEach(callback => callback(messageData));
          } catch (error) {
            console.error('Error parsing WebSocket message:', error);
          }
        });
        
        if (subscription) {
          console.log('Successfully subscribed to user messages for:', userId);
        } else {
          console.error('Failed to subscribe to user messages');
        }
      },
      onStompError: (frame) => {
        console.error('WebSocket STOMP error:', frame);
        this.isConnected = false;
        this.notifyConnectionStatus(false);
        this.scheduleReconnect(userId);
      },
      onWebSocketClose: (event) => {
        console.log('WebSocket disconnected:', event);
        this.isConnected = false;
        this.notifyConnectionStatus(false);
        this.scheduleReconnect(userId);
      },
      onWebSocketError: (error) => {
        console.error('WebSocket error:', error);
        this.isConnected = false;
        this.notifyConnectionStatus(false);
        this.scheduleReconnect(userId);
      }
    });

    try {
      this.client.activate();
      console.log('WebSocket client activated');
    } catch (error) {
      console.error('Error activating WebSocket client:', error);
      this.scheduleReconnect(userId);
    }
  }

  disconnect() {
    if (this.client) {
      console.log('Disconnecting WebSocket');
      this.client.deactivate();
      this.client = null;
      this.isConnected = false;
      this.currentUserId = null;
      this.notifyConnectionStatus(false);
    }
    
    if (this.reconnectInterval) {
      clearTimeout(this.reconnectInterval);
      this.reconnectInterval = null;
    }
  }

  private scheduleReconnect(userId: string) {
    // Stop reconnecting if we've given up
    if (this.shouldStopReconnecting) {
      console.log('WebSocket reconnection disabled after too many failures - relying on polling instead');
      return;
    }
    
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.log('Max reconnection attempts reached, disabling WebSocket reconnection - relying on polling instead');
      this.shouldStopReconnecting = true;
      return;
    }

    this.reconnectAttempts++;
    // Increased delay significantly - start with 10 seconds, max 60 seconds
    // This reduces server load from constant reconnection attempts
    const delay = Math.min(10000 * this.reconnectAttempts, 60000); // 10s, 20s, 30s, 40s, 50s, 60s max
    
    console.log(`Scheduling reconnection attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts} in ${delay}ms`);
    
    this.reconnectInterval = setTimeout(() => {
      console.log('Attempting to reconnect WebSocket...');
      this.connect(userId);
    }, delay);
  }

  private notifyConnectionStatus(connected: boolean) {
    this.connectionStatusCallbacks.forEach(callback => callback(connected));
  }

  onConnectionStatusChange(callback: (connected: boolean) => void) {
    this.connectionStatusCallbacks.push(callback);
  }

  removeConnectionStatusCallback(callback: (connected: boolean) => void) {
    const index = this.connectionStatusCallbacks.indexOf(callback);
    if (index > -1) {
      this.connectionStatusCallbacks.splice(index, 1);
    }
  }

  sendMessage(senderId: string, receiverId: string, content: string, listingId?: string) {
    console.log('WebSocket sendMessage called:', { senderId, receiverId, content, listingId });
    console.log('WebSocket client:', this.client);
    console.log('WebSocket isConnected:', this.isConnected);
    
    if (!this.client) {
      console.error('WebSocket client not initialized');
      return;
    }

    if (!this.isConnected) {
      console.error('WebSocket not connected, attempting to reconnect...');
      this.connect(senderId);
      // Wait a bit for connection to establish
      setTimeout(() => {
        if (this.isConnected) {
          this.sendMessage(senderId, receiverId, content, listingId);
        } else {
          console.error('Failed to establish WebSocket connection');
        }
      }, 2000);
      return;
    }

    const messageData = {
      senderId,
      receiverId,
      content,
      listingId
    };
    
    console.log('Publishing WebSocket message:', messageData);
    try {
      this.client.publish({
        destination: '/app/chat.sendMessage',
        body: JSON.stringify(messageData)
      });
      console.log('WebSocket message published successfully');
    } catch (error) {
      console.error('Error publishing WebSocket message:', error);
    }
  }

  onMessage(callback: (message: Message) => void) {
    this.messageCallbacks.push(callback);
  }

  removeMessageCallback(callback: (message: Message) => void) {
    const index = this.messageCallbacks.indexOf(callback);
    if (index > -1) {
      this.messageCallbacks.splice(index, 1);
    }
  }

  getConnectionStatus() {
    return this.isConnected;
  }

  getCurrentUserId() {
    return this.currentUserId;
  }

  // Test WebSocket connection
  testConnection() {
    console.log('=== WEBSOCKET CONNECTION TEST ===');
    console.log('Client exists:', !!this.client);
    console.log('Is connected:', this.isConnected);
    console.log('Current user ID:', this.currentUserId);
    console.log('Message callbacks count:', this.messageCallbacks.length);
    
    if (this.client) {
      console.log('Client state:', this.client.state);
      console.log('Client connected:', this.client.connected);
    }
  }
}

export const webSocketService = new WebSocketService();
export default webSocketService;
