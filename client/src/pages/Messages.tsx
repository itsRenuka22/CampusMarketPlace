import Navigation from "@/components/Navigation";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Search, Send } from "lucide-react";
import { useState, useEffect, useRef, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "@/hooks/use-toast";
import { Toaster } from "@/components/ui/toaster";
import { apiService, Message as ApiMessage } from "@/services/api";
import { useLocation } from "wouter";
import { webSocketService, Message as WebSocketMessage } from "@/services/websocket";

export default function Messages() {
  const [selectedConversation, setSelectedConversation] = useState<string | null>(null);
  const [newMessage, setNewMessage] = useState("");
  const [messages, setMessages] = useState<ApiMessage[]>([]);
  const [conversations, setConversations] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [allMessages, setAllMessages] = useState<ApiMessage[]>([]); // Global message cache
  const [processedMessages, setProcessedMessages] = useState<Set<string>>(new Set());
  const [messageTimestamps, setMessageTimestamps] = useState<Map<string, number>>(new Map());
  const [pollingInterval, setPollingInterval] = useState<NodeJS.Timeout | null>(null);
  const [isWebSocketConnected, setIsWebSocketConnected] = useState(false);
  const [lastMessageCheck, setLastMessageCheck] = useState<Date>(new Date());
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  
  // Use refs to prevent race conditions with polling intervals
  const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const lastApiCallRef = useRef<number>(0);

  // Helper function to parse Spring Boot LocalDateTime correctly
  // Spring Boot LocalDateTime has no timezone, so we parse it as UTC and convert to local
  const parseMessageTime = useCallback((createdAt: string): Date => {
    if (!createdAt) return new Date();
    
    // Handle ISO string format: "2025-12-01T01:10:53.387716" (Spring Boot LocalDateTime)
    // Spring Boot LocalDateTime has no timezone, treat as UTC and convert to local
    const match = createdAt.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d+))?/);
    if (match) {
      const year = parseInt(match[1], 10);
      const month = parseInt(match[2], 10) - 1; // Convert to 0-indexed
      const day = parseInt(match[3], 10);
      const hour = parseInt(match[4], 10);
      const minute = parseInt(match[5], 10);
      const second = parseInt(match[6], 10);
      // Parse as UTC, then JavaScript will convert to local time for display
      return new Date(Date.UTC(year, month, day, hour, minute, second));
    }
    
    // Fallback: try parsing as-is (for ISO strings with timezone)
    return new Date(createdAt);
  }, []);

  // Load conversations on component mount
  useEffect(() => {
    console.log('Messages page mounted, user:', user);
    loadConversations();
    // Removed initial polling - WebSocket status check will handle fallback polling if needed
  }, []);

  // Connect to WebSocket when user is available
  // TEMPORARILY DISABLED: WebSocket is causing 503 errors and server overload
  // Using REST API + polling instead for now
  useEffect(() => {
    if (user?.id) {
      // Temporarily disable WebSocket to reduce server load
      // console.log('Connecting to WebSocket for user:', user.id);
      // try {
      //   webSocketService.connect(user.id);
      // } catch (error) {
      //   console.error('Error connecting to WebSocket:', error);
      // }
      
      // Start polling immediately since WebSocket is disabled
      console.log('WebSocket temporarily disabled, using polling for message delivery');
      if (!pollingIntervalRef.current) {
        startPolling();
      }

      // WebSocket listeners temporarily disabled
      // const handleConnectionStatusChange = (connected: boolean) => {
      //   ...
      // };
      // webSocketService.onConnectionStatusChange(handleConnectionStatusChange);
      
      // Status check interval disabled - polling handles everything now
      // const statusInterval = setInterval(() => { ... }, 30000);
      
      // WebSocket message handler temporarily disabled - using polling instead
      // Messages will be received via polling every 15 seconds
      /*
      const handleMessage = (message: WebSocketMessage) => {
        console.log('=== WEBSOCKET MESSAGE RECEIVED ===');
        console.log('WebSocket message received:', message);
        console.log('Current user ID:', user.id);
        console.log('Message sender ID:', message.sender.id);
        console.log('Message receiver ID:', message.receiver.id);
        console.log('Message content:', message.content);
        
        // Only process messages where current user is the receiver
        const isReceiver = message.receiver.id === user.id;
        const isSender = message.sender.id === user.id;
        
        if (!isReceiver) {
          console.log('Ignoring message not intended for current user (not receiver)');
          return;
        }
        
        console.log('Processing message for current user (receiver):', { isReceiver, isSender });
        
        // Check if we've already processed this message with improved deduplication
        const messageKey = `${message.id}-${message.content}-${message.sender.id}-${message.receiver.id}`;
        const messageTimestamp = new Date(message.createdAt).getTime();
        
        if (processedMessages.has(messageKey)) {
          console.log('Message already processed, skipping:', message.content);
          return;
        }
        
        // Check if this is a duplicate based on content and timing (within 5 seconds)
        const contentKey = `${message.content}-${message.sender.id}-${message.receiver.id}`;
        const lastTimestamp = messageTimestamps.get(contentKey);
        if (lastTimestamp && Math.abs(messageTimestamp - lastTimestamp) < 5000) {
          console.log('Duplicate message detected by timing, skipping:', message.content);
          return;
        }
        
        // Mark message as processed and update timestamp
        setProcessedMessages(prev => new Set(Array.from(prev).concat(messageKey)));
        setMessageTimestamps(prev => new Map(prev).set(contentKey, messageTimestamp));
        
        // Show notifications for new messages (only for receivers, not senders)
        // This code only runs for receivers since we filter out sender messages earlier
        console.log('Showing notifications for new message (receiver only)');
        playNotificationSound();
        showBrowserNotification(message.content, message.sender.fullName);
        
        // Show toast notification
        toast({
          title: `New message from ${message.sender.fullName}`,
          description: message.content,
          duration: 3000,
        });
        
        // Convert WebSocket message to ApiMessage format
        const apiMessage: ApiMessage = {
          id: message.id,
          content: message.content,
          sender: {
            id: message.sender.id,
            fullName: message.sender.fullName,
            username: message.sender.email, // Use email as username fallback
            email: message.sender.email,
            createdAt: new Date().toISOString(),
            profileImageUrl: message.sender.profileImageUrl
          },
          receiver: {
            id: message.receiver.id,
            fullName: message.receiver.fullName,
            username: message.receiver.email, // Use email as username fallback
            email: message.receiver.email,
            createdAt: new Date().toISOString(),
            profileImageUrl: message.receiver.profileImageUrl
          },
          listingId: message.listingId,
          isRead: message.isRead,
          createdAt: message.createdAt
        };

        // Add to global message cache
        setAllMessages(prev => {
          // Check if message already exists to prevent duplicates
          const exists = prev.some(msg => 
            msg.id === message.id || 
            (msg.content === message.content && 
             msg.sender.id === message.sender.id && 
             msg.receiver.id === message.receiver.id &&
             Math.abs(new Date(msg.createdAt).getTime() - new Date(message.createdAt).getTime()) < 2000)
          );
          if (exists) {
            console.log('Duplicate message detected, skipping:', message.content);
            return prev;
          }
          console.log('Adding new message to cache:', message.content);
          return [...prev, apiMessage];
        });
        
        // Add to current messages if this conversation is selected
        // Generate consistent conversation ID (always sort user IDs alphabetically)
        const userIds = [message.sender.id, message.receiver.id].sort();
        const conversationId = `conv-${userIds[0]}-${userIds[1]}`;
        if (selectedConversation === conversationId) {
          setMessages(prev => {
            const exists = prev.some(msg => 
              msg.id === message.id || 
              (msg.content === message.content && 
               msg.sender.id === message.sender.id && 
               msg.receiver.id === message.receiver.id &&
               Math.abs(new Date(msg.createdAt).getTime() - new Date(message.createdAt).getTime()) < 2000)
            );
            if (exists) {
              console.log('Duplicate message detected in current messages, skipping:', message.content);
              return prev;
            }
            console.log('Adding new message to current messages:', message.content);
            const updatedMessages = [...prev, apiMessage];
            // Sort by creation time to maintain proper order
            return updatedMessages.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
          });
        }
        
        // Update conversations
        const existingConversation = conversations.find(conv => conv.id === conversationId);
        
        if (!existingConversation) {
          // Create new conversation entry (current user is receiver)
          setConversations(prev => [{
            id: conversationId,
            name: message.sender.fullName,
            lastMessage: message.content,
            time: parseMessageTime(message.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true }),
            unread: 1, // Receiver gets unread count
            listingTitle: message.listingId ? 'Listing' : 'General Chat',
            avatar: message.sender.fullName.charAt(0).toUpperCase(),
            otherUserId: message.sender.id,
            listingId: message.listingId
          }, ...prev]);
        } else {
          // Update existing conversation (only increment unread for receiver)
          setConversations(prev => prev.map(conv => 
            conv.id === conversationId 
              ? { 
                  ...conv, 
                  lastMessage: message.content, 
                  time: parseMessageTime(message.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true }),
                  unread: conv.unread + 1 // Only increment unread for receiver
                }
              : conv
          ));
        }
      };
      */

      // WebSocket handlers disabled
      // webSocketService.onMessage(handleMessage);
      // webSocketService.onConnectionStatusChange(handleConnectionStatusChange);

      // Cleanup on unmount
      return () => {
        // WebSocket cleanup disabled
        // webSocketService.removeMessageCallback(handleMessage);
        // webSocketService.removeConnectionStatusCallback(handleConnectionStatusChange);
        // clearInterval(statusInterval);
        stopPolling();
        // Clear refs on cleanup
        if (pollingIntervalRef.current) {
          clearInterval(pollingIntervalRef.current);
          pollingIntervalRef.current = null;
        }
      };
    }
  }, [user?.id]);

  // Polling functions with useRef to prevent race conditions
  // Define stopPolling first to avoid circular dependency
  const stopPolling = useCallback(() => {
    if (pollingIntervalRef.current) {
      console.log('Stopping message polling...');
      clearInterval(pollingIntervalRef.current);
      pollingIntervalRef.current = null;
      setPollingInterval(null);
    }
  }, []);

  const startPolling = useCallback(() => {
    // Use ref to check if already polling (avoids state race conditions)
    if (pollingIntervalRef.current) {
      console.log('Polling already active, skipping');
      return;
    }
    
    console.log('Starting message polling every 6 seconds...');
    const interval = setInterval(async () => {
      try {
        const now = Date.now();
        // Throttling: Don't make API calls if one was made in the last 5 seconds
        if (now - lastApiCallRef.current < 5000) {
          console.log('Throttling: skipping poll, too soon after last call');
          return;
        }
        
        console.log('Polling for new messages...');
        lastApiCallRef.current = now;
        
        const currentCheck = new Date();
        setLastMessageCheck(currentCheck);
        
        // Load conversations to check for new messages
        await loadConversations();
        
        // If we have a selected conversation, also reload its messages
        if (selectedConversation) {
          await loadMessages(selectedConversation);
        }
        
        // Removed checkForNewMessages call - redundant with loadConversations
      } catch (error: any) {
        console.warn('Polling error:', error);
        // Stop polling on server errors to prevent crash
        if (error?.status === 429 || (error?.status && error.status >= 500)) {
          console.error('Server error detected, stopping polling to prevent crash');
          // Clear interval directly to avoid circular dependency
          if (pollingIntervalRef.current) {
            clearInterval(pollingIntervalRef.current);
            pollingIntervalRef.current = null;
            setPollingInterval(null);
          }
        }
      }
    }, 6000); // Set to 6 seconds for optimal balance between responsiveness and server load
    
    pollingIntervalRef.current = interval;
    setPollingInterval(interval);
  }, [selectedConversation]);

  // Check for new messages during polling
  const checkForNewMessages = async (previousCheck: Date, currentCheck: Date) => {
    try {
      // Get all conversations to check for new messages
      const conversationsData = await apiService.getConversations();
      
      // Check each conversation for new messages
      for (const conv of conversationsData) {
        const messagesData = await apiService.getMessages(conv.id);
        
        // Find messages that are new since last check and not from current user
        const newMessages = messagesData.filter(msg => {
          const messageTime = new Date(msg.createdAt);
          const isNew = messageTime > previousCheck && messageTime <= currentCheck;
          const isNotFromCurrentUser = msg.sender.id !== user?.id;
          return isNew && isNotFromCurrentUser;
        });
        
        // Show notifications for new messages
        for (const message of newMessages) {
          console.log('New message found via polling:', message);
          
          // Check if we've already processed this message with improved deduplication
          const messageKey = `${message.id}-${message.content}-${message.sender.id}-${message.receiver.id}`;
          const messageTimestamp = new Date(message.createdAt).getTime();
          
          if (processedMessages.has(messageKey)) {
            continue;
          }
          
          // Check if this is a duplicate based on content and timing (within 5 seconds)
          const contentKey = `${message.content}-${message.sender.id}-${message.receiver.id}`;
          const lastTimestamp = messageTimestamps.get(contentKey);
          if (lastTimestamp && Math.abs(messageTimestamp - lastTimestamp) < 5000) {
            console.log('Duplicate message detected by timing in polling, skipping:', message.content);
            continue;
          }
          
          // Mark message as processed and update timestamp
          setProcessedMessages(prev => new Set(Array.from(prev).concat(messageKey)));
          setMessageTimestamps(prev => new Map(prev).set(contentKey, messageTimestamp));
          
          // Show notifications
          playNotificationSound();
          showBrowserNotification(message.content, message.sender.fullName);
          
          // Show toast notification
          toast({
            title: `New message from ${message.sender.fullName}`,
            description: message.content,
            duration: 3000,
          });
        }
      }
    } catch (error) {
      console.warn('Error checking for new messages:', error);
    }
  };

  // Notification functions
  const playNotificationSound = () => {
    try {
      // Create a more pleasant notification sound using Web Audio API
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      
      // Create a more musical notification sound
      const frequencies = [523.25, 659.25, 783.99]; // C5, E5, G5 chord
      const duration = 0.15;
      
      frequencies.forEach((freq, index) => {
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);
        
        oscillator.frequency.setValueAtTime(freq, audioContext.currentTime + index * 0.05);
        oscillator.type = 'sine';
        
        gainNode.gain.setValueAtTime(0, audioContext.currentTime + index * 0.05);
        gainNode.gain.linearRampToValueAtTime(0.1, audioContext.currentTime + index * 0.05 + 0.01);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + index * 0.05 + duration);
        
        oscillator.start(audioContext.currentTime + index * 0.05);
        oscillator.stop(audioContext.currentTime + index * 0.05 + duration);
      });
    } catch (error) {
      console.warn('Could not play notification sound:', error);
    }
  };

  const showBrowserNotification = (message: string, senderName: string) => {
    // Check if notifications are supported and request permission if needed
    if ('Notification' in window) {
      if (Notification.permission === 'default') {
        Notification.requestPermission().then(permission => {
          if (permission === 'granted') {
            showNotification(message, senderName);
          }
        });
      } else if (Notification.permission === 'granted') {
        showNotification(message, senderName);
      }
    }
  };

  const showNotification = (message: string, senderName: string) => {
    try {
      const notification = new Notification(`New message from ${senderName}`, {
        body: message,
        icon: '/favicon.ico',
        tag: 'campus-marketplace-message',
        requireInteraction: false
      });
      
      // Auto-close after 5 seconds
      setTimeout(() => {
        notification.close();
      }, 5000);
      
      // Focus window when notification is clicked
      notification.onclick = () => {
        window.focus();
        notification.close();
      };
    } catch (error) {
      console.warn('Could not show browser notification:', error);
    }
  };

  // Handle URL parameters for conversation selection
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const conversationId = params.get('conversationId');
    if (conversationId) {
      setSelectedConversation(conversationId);
      // Clean the URL to prevent re-triggering on refresh
      window.history.replaceState({}, '', '/messages');
    }
  }, []);

  // Update messages when conversation changes
  useEffect(() => {
    console.log('=== CONVERSATION CHANGED EFFECT ===');
    console.log('Selected conversation:', selectedConversation);
    console.log('Effect triggered, loading messages...');
    if (selectedConversation) {
      console.log('Calling loadMessages for:', selectedConversation);
      loadMessages(selectedConversation);
      // Mark conversation as read when selected
      markConversationAsRead(selectedConversation);
    } else {
      console.log('No conversation selected, clearing messages');
      setMessages([]);
    }
  }, [selectedConversation]);

  const loadConversations = async () => {
    try {
      setLoading(true);
      console.log('Loading conversations for user:', user);
      console.log('Current user from localStorage:', JSON.parse(localStorage.getItem('currentUser') || '{}'));
      const conversationsData = await apiService.getConversations();
      console.log('=== CONVERSATIONS LOADED ===');
      console.log('Conversations data:', conversationsData);
      console.log('Number of conversations:', conversationsData.length);
      
      // Filter out duplicate conversations and invalid ones
      const uniqueConversations = conversationsData.filter((conv, index, self) => {
        // Remove conversations with undefined user IDs
        if (!conv.otherUserId || conv.otherUserId === 'undefined') {
          console.log('Removing conversation with undefined user:', conv);
          return false;
        }
        // Keep only unique conversations based on conversation ID
        return self.findIndex(c => c.id === conv.id) === index;
      });
      
      console.log('Filtered conversations:', uniqueConversations);
      setConversations(uniqueConversations);
      
      // If we have a selected conversation from URL but it's not in the list,
      // it might be a new conversation that was just created
      if (selectedConversation && !uniqueConversations.find(conv => conv.id === selectedConversation)) {
        // Add a temporary conversation entry for the new chat
        const newConversation = {
          id: selectedConversation,
          name: 'New Conversation',
          lastMessage: 'Starting conversation...',
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          unread: 0,
          listingTitle: 'New Listing',
          avatar: 'NC',
          otherUserId: 'unknown'
        };
        setConversations(prev => [newConversation, ...prev]);
      }
    } catch (error) {
      console.warn('Failed to load conversations, using mock data:', error);
      // Fallback to mock data if API fails
      const mockConversations = [
        {
          id: 'conv-1',
          name: 'John Doe',
          lastMessage: 'Is this still available?',
          time: '2:30 PM',
          unread: 2,
          listingTitle: 'MacBook Pro 13"',
          avatar: 'JD',
          otherUserId: 'user-2'
        },
        {
          id: 'conv-2', 
          name: 'Sarah Wilson',
          lastMessage: 'What\'s the condition like?',
          time: '1:15 PM',
          unread: 0,
          listingTitle: 'Calculus Textbook',
          avatar: 'SW',
          otherUserId: 'user-3'
        }
      ];
      
      // If user is abhishek, add a conversation with ekant
      if (user?.fullName?.toLowerCase().includes('abhishek') || user?.email?.includes('abhishek')) {
        mockConversations.unshift({
          id: 'conv-abhishek-ekant',
          name: 'Ekant Kapgate',
          lastMessage: 'Hi! I\'m interested in your listing. Is it still available?',
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          unread: 1,
          listingTitle: 'Cool Anime Wallpaper',
          avatar: 'EK',
          otherUserId: user?.id || 'unknown'
        });
      }
      
      // If we have a selected conversation from URL, add it to mock data
      if (selectedConversation && !mockConversations.find(conv => conv.id === selectedConversation)) {
        const newConversation = {
          id: selectedConversation,
          name: 'New Conversation',
          lastMessage: 'Starting conversation...',
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          unread: 0,
          listingTitle: 'New Listing',
          avatar: 'NC',
          otherUserId: 'unknown'
        };
        mockConversations.unshift(newConversation);
      }
      
      setConversations(mockConversations);
    } finally {
      setLoading(false);
    }
  };

  const loadMessages = async (conversationId: string) => {
    try {
      console.log('=== LOADING MESSAGES ===');
      console.log('Conversation ID:', conversationId);
      console.log('Current user:', user);
      console.log('All messages cache length:', allMessages.length);
      console.log('Current messages length:', messages.length);
      console.log('All messages cache:', allMessages);
      console.log('Current messages:', messages);
      
      const messagesData = await apiService.getMessages(conversationId);
      console.log('API response:', messagesData);
      console.log('Number of messages received:', messagesData.length);
      console.log('Messages data structure:', messagesData.map(msg => ({
        id: msg.id,
        content: msg.content,
        senderId: msg.sender?.id,
        receiverId: msg.receiver?.id,
        senderName: msg.sender?.fullName,
        receiverName: msg.receiver?.fullName
      })));
      
      // If API returns empty array, check if we have any locally cached messages
      if (messagesData.length === 0) {
        // Check if this conversation has any messages in our global cache
        const localMessages = allMessages.filter(msg => {
          // Generate consistent conversation ID (always sort user IDs alphabetically)
          const userIds = [msg.sender.id, msg.receiver.id].sort();
          const msgConversationId = `conv-${userIds[0]}-${userIds[1]}`;
          return msgConversationId === conversationId;
        });
        
        if (localMessages.length > 0) {
          console.log('Using cached messages:', localMessages);
          setMessages(localMessages);
          return;
        }
      }
      
      // Always check global cache first and merge with API data
      const localMessages = allMessages.filter(msg => {
        // Generate consistent conversation ID (always sort user IDs alphabetically)
        const userIds = [msg.sender.id, msg.receiver.id].sort();
        const msgConversationId = `conv-${userIds[0]}-${userIds[1]}`;
        console.log('Checking message conversation ID:', msgConversationId, 'against:', conversationId);
        return msgConversationId === conversationId;
      });
      
      console.log('Found local messages for conversation:', localMessages.length);
      
      // Merge API messages with cached messages, removing duplicates
      const allMessagesForConversation = [...messagesData, ...localMessages];
      const uniqueMessages = allMessagesForConversation.filter((msg, index, self) => 
        index === self.findIndex(m => m.id === msg.id)
      );
      
      // Sort by creation time
      uniqueMessages.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
      
      console.log('Setting merged messages in state:', uniqueMessages);
      setMessages(uniqueMessages);
    } catch (error) {
      console.warn('Failed to load messages from API:', error);
      
      // Check if we have any locally cached messages for this conversation
      const localMessages = allMessages.filter(msg => {
        // Generate consistent conversation ID (always sort user IDs alphabetically)
        const userIds = [msg.sender.id, msg.receiver.id].sort();
        const msgConversationId = `conv-${userIds[0]}-${userIds[1]}`;
        return msgConversationId === conversationId;
      });
      
      if (localMessages.length > 0) {
        console.log('Using cached messages from error fallback:', localMessages);
        // Sort by creation time
        localMessages.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
        setMessages(localMessages);
        return;
      }
      
      // For new conversations, show a welcome message
      if (conversationId.startsWith('conv-') && conversationId.includes('-')) {
        setMessages([
          {
            id: 'welcome-msg',
            content: 'Hi! I\'m interested in your listing. Is it still available?',
            sender: { 
              id: user?.id || 'current-user', 
              fullName: user?.fullName || 'You',
              username: user?.email || 'user',
              email: user?.email || 'user@example.com',
              createdAt: new Date().toISOString(),
              profileImageUrl: ''
            },
            receiver: { 
              id: 'other-user', 
              fullName: 'Seller',
              username: 'seller@example.com',
              email: 'seller@example.com',
              createdAt: new Date().toISOString(),
              profileImageUrl: ''
            },
            createdAt: new Date().toISOString(),
            isRead: false
          }
        ]);
      } else {
        // Fallback to mock data for existing conversations
        setMessages([
          {
            id: 'msg-1',
            content: 'Hi! Is this item still available?',
            sender: { 
              id: 'user-2', 
              fullName: 'John Doe',
              username: 'john@example.com',
              email: 'john@example.com',
              createdAt: new Date().toISOString(),
              profileImageUrl: ''
            },
            receiver: { 
              id: user?.id || 'current-user', 
              fullName: user?.fullName || 'You',
              username: user?.email || 'user',
              email: user?.email || 'user@example.com',
              createdAt: new Date().toISOString(),
              profileImageUrl: ''
            },
            createdAt: new Date(Date.now() - 3600000).toISOString(),
            isRead: true
          },
          {
            id: 'msg-2',
            content: 'Yes, it\'s still available! Would you like to see it?',
            sender: { 
              id: user?.id || 'current-user', 
              fullName: user?.fullName || 'You',
              username: user?.email || 'user',
              email: user?.email || 'user@example.com',
              createdAt: new Date().toISOString(),
              profileImageUrl: ''
            },
            receiver: { 
              id: 'user-2', 
              fullName: 'John Doe',
              username: 'john@example.com',
              email: 'john@example.com',
              createdAt: new Date().toISOString(),
              profileImageUrl: ''
            },
            createdAt: new Date(Date.now() - 1800000).toISOString(),
            isRead: true
          },
          {
            id: 'msg-3',
            content: 'Great! When can I come by?',
            sender: { 
              id: 'user-2', 
              fullName: 'John Doe',
              username: 'john@example.com',
              email: 'john@example.com',
              createdAt: new Date().toISOString(),
              profileImageUrl: ''
            },
            receiver: { 
              id: user?.id || 'current-user', 
              fullName: user?.fullName || 'You',
              username: user?.email || 'user',
              email: user?.email || 'user@example.com',
              createdAt: new Date().toISOString(),
              profileImageUrl: ''
            },
            createdAt: new Date(Date.now() - 900000).toISOString(),
            isRead: false
          }
        ]);
      }
    }
  };

  const markConversationAsRead = async (conversationId: string) => {
    try {
      await apiService.markConversationAsRead(conversationId);
      // Update local conversation state to reset unread count
      setConversations(prev => prev.map(conv => 
        conv.id === conversationId 
          ? { ...conv, unread: 0 }
          : conv
      ));
    } catch (error) {
      console.warn('Failed to mark conversation as read:', error);
    }
  };

  const handleViewListing = () => {
    if (currentConversation?.listingId) {
      setLocation(`/listing/${currentConversation.listingId}`);
    }
  };

  const handleSend = async () => {
    console.log('=== HANDLE SEND DEBUG ===');
    console.log('newMessage:', newMessage);
    console.log('selectedConversation:', selectedConversation);
    console.log('user:', user);
    console.log('user?.id:', user?.id);
    
    if (!newMessage.trim()) {
      console.log('No message to send');
      return;
    }
    
    if (!selectedConversation) {
      console.log('No conversation selected');
      return;
    }
    
    if (!user?.id) {
      console.log('No user ID available');
      return;
    }
    
    try {
        // Find the conversation to get the other user's ID
        const conversation = conversations.find(conv => conv.id === selectedConversation);
        if (!conversation) return;

        // Create the message object immediately for local display
        const messageId = `temp-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        const newMsg: ApiMessage = {
          id: messageId,
          content: newMessage.trim(),
          sender: { 
            id: user.id, 
            fullName: user.fullName || '', 
            username: user.email || '',
            email: user.email || '',
            createdAt: new Date().toISOString(),
            profileImageUrl: user.profileImageUrl || ''
          },
          receiver: { 
            id: conversation.otherUserId || conversation.userId, 
            fullName: conversation.name || 'Other User', 
            username: 'other@example.com',
            email: 'other@example.com',
            createdAt: new Date().toISOString(),
            profileImageUrl: ''
          },
          createdAt: new Date().toISOString(),
          isRead: false,
          listingId: conversation.listingId
        };

        // Add message to UI immediately for instant feedback (sender only)
        setAllMessages(prev => [...prev, newMsg]);
        setMessages(prev => [...prev, newMsg]);
        
        // Update conversation list with new message
        setConversations(prev => prev.map(conv => 
          conv.id === selectedConversation 
            ? { 
                ...conv, 
                lastMessage: newMessage.trim(), 
                time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
              }
            : conv
        ));

        const messageContent = newMessage.trim();
        setNewMessage("");
        
        // ALWAYS send via REST API first (reliable, ensures message is saved)
        let messageSent = false;
        try {
          console.log('Sending message via REST API:', {
            receiverId: conversation.otherUserId || conversation.userId,
            content: messageContent,
            listingId: conversation.listingId
          });
          
          const savedMessage = await apiService.sendMessage(
            conversation.otherUserId || conversation.userId,
            messageContent,
            conversation.listingId
          );
          
          console.log('Message sent via REST API successfully:', savedMessage);
          messageSent = true;
          
          // Replace temporary message with real message from server
          // Log to verify timestamp replacement
          console.log('Replacing optimistic message with server response:', {
            optimisticId: messageId,
            serverMessage: savedMessage,
            serverCreatedAt: savedMessage.createdAt,
            parsedTime: parseMessageTime(savedMessage.createdAt).toLocaleTimeString([], { 
              hour: '2-digit', 
              minute: '2-digit',
              hour12: true 
            })
          });
          
          setAllMessages(prev => prev.map(msg => 
            msg.id === messageId ? { ...savedMessage } : msg
          ));
          setMessages(prev => prev.map(msg => 
            msg.id === messageId ? { ...savedMessage } : msg
          ));
          
        } catch (apiError: any) {
          console.error('Failed to send message via REST API:', apiError);
          
          // Remove the optimistic message from UI since it failed
          setAllMessages(prev => prev.filter(msg => msg.id !== messageId));
          setMessages(prev => prev.filter(msg => msg.id !== messageId));
          
          // Revert conversation update
          setConversations(prev => prev.map(conv => 
            conv.id === selectedConversation 
              ? { ...conv, lastMessage: conv.lastMessage || '' }
              : conv
          ));
          
          toast({
            title: "Error",
            description: apiError?.message || "Failed to send message. Please try again.",
            variant: "destructive",
          });
          return; // Stop here if REST API failed
        }
        
        // Also try WebSocket for real-time delivery (optional, REST already saved it)
        if (messageSent && webSocketService.getConnectionStatus()) {
          console.log('WebSocket connected, also sending via WebSocket for real-time delivery');
          try {
            webSocketService.sendMessage(
              user.id,
              conversation.otherUserId || conversation.userId,
              messageContent,
              conversation.listingId
            );
          } catch (wsError) {
            console.warn('WebSocket send failed, but message already saved via REST API:', wsError);
            // Don't show error to user - message was already sent successfully via REST
          }
        } else if (messageSent) {
          console.log('WebSocket not connected, message already sent via REST API');
        }
        
        if (messageSent) {
          toast({
            title: "Message Sent",
            description: "Your message has been sent successfully",
          });
        }
      } catch (error) {
        console.warn('Failed to send message:', error);
        
        toast({
          title: "Error",
          description: "Failed to send message. Please try again.",
          variant: "destructive",
        });
      }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const filteredConversations = conversations.filter(conv =>
    conv.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    conv.listingTitle.toLowerCase().includes(searchQuery.toLowerCase())
  );


  const currentConversation = conversations.find(conv => conv.id === selectedConversation);

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      
      <main className="pt-16 h-screen flex">
        <div className="w-80 border-r border-border flex flex-col">
          <div className="p-4 border-b border-border">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold" data-testid="text-messages-title">Messages</h2>
              <div className="flex items-center gap-2">
                <div className={`w-2 h-2 rounded-full ${isWebSocketConnected ? 'bg-green-500' : 'bg-red-500'}`}></div>
                <span className="text-xs text-muted-foreground">
                  {isWebSocketConnected ? 'Connected' : 'Polling'}
                </span>
              </div>
            </div>
            <div className="relative">
              <Search className="absolute left-3 top-3 w-4 h-4 text-muted-foreground" />
              <Input 
                placeholder="Search conversations..." 
                className="pl-10" 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                data-testid="input-search-conversations" 
              />
            </div>
          </div>
          
          <div className="flex-1 overflow-y-auto">
            {filteredConversations.length > 0 ? (
              filteredConversations.map((conv) => (
                <button
                  key={conv.id}
                  onClick={() => {
                    console.log('=== CONVERSATION CLICKED ===');
                    console.log('Clicked conversation ID:', conv.id);
                    console.log('Current selected conversation:', selectedConversation);
                    setSelectedConversation(conv.id);
                    // Force load messages immediately
                    setTimeout(() => {
                      console.log('Force loading messages after conversation click');
                      loadMessages(conv.id);
                    }, 100);
                  }}
                  className={`w-full p-4 border-b border-border text-left hover-elevate transition-colors ${
                    selectedConversation === conv.id ? "bg-accent" : ""
                  } ${conv.unread > 0 ? "border-l-4 border-l-blue-500 bg-blue-50/30" : ""}`}
                  data-testid={`button-conversation-${conv.id}`}
                >
                  <div className="flex items-start gap-3">
                    <Avatar className="w-12 h-12">
                      <AvatarFallback>{conv.name[0]}</AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-1">
                        <p className={`font-medium truncate ${conv.unread > 0 ? "font-semibold" : ""}`}>
                          {conv.name}
                        </p>
                        <span className="text-xs text-muted-foreground flex-shrink-0">{conv.time}</span>
                      </div>
                      <p className="text-sm text-muted-foreground truncate">{conv.lastMessage}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <p className="text-xs text-muted-foreground truncate">{conv.listingTitle}</p>
                        {conv.unread > 0 && (
                          <div className="flex items-center gap-1">
                            <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse"></div>
                            <Badge className="rounded-full px-2 py-0 text-xs bg-blue-500 hover:bg-blue-600" data-testid={`badge-unread-${conv.id}`}>
                              {conv.unread}
                            </Badge>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </button>
              ))
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-center p-8">
                <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mb-4">
                  <svg className="w-8 h-8 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                  </svg>
                </div>
                <h3 className="text-lg font-medium mb-2">No conversations yet</h3>
                <p className="text-muted-foreground text-sm">
                  Start a conversation by messaging someone about their listing.
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="flex-1 flex flex-col">
          {currentConversation ? (
            <>
              <div className="p-4 border-b border-border flex items-center gap-3">
                <Avatar>
                  <AvatarFallback>{currentConversation.name[0]}</AvatarFallback>
                </Avatar>
                <div className="flex-1">
                  <p className="font-semibold" data-testid="text-chat-name">{currentConversation.name}</p>
                  <p className="text-sm text-muted-foreground">{currentConversation.listingTitle}</p>
                </div>
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={handleViewListing}
                  data-testid="button-view-listing"
                >
                  View Listing
                </Button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                <div className="text-center">
                  <span className="text-xs text-muted-foreground bg-muted px-3 py-1 rounded-full">Today</span>
                </div>
                
                {messages.map((msg) => {
                  const isMe = msg.sender.id === user?.id;
                  // Use helper function to parse Spring Boot LocalDateTime correctly
                  const time = parseMessageTime(msg.createdAt).toLocaleTimeString([], { 
                    hour: '2-digit', 
                    minute: '2-digit',
                    hour12: true // Ensure 12-hour format with AM/PM
                  });
                  console.log('Rendering message:', {
                    id: msg.id,
                    content: msg.content,
                    senderId: msg.sender.id,
                    receiverId: msg.receiver.id,
                    isMe: isMe,
                    user: user?.id,
                    createdAt: msg.createdAt,
                    parsedTime: time
                  });
                  
                  return (
                    <div
                      key={msg.id}
                      className={`flex ${isMe ? "justify-end" : "justify-start"}`}
                      data-testid={`message-${msg.id}`}
                    >
                      <div className={`max-w-[70%] ${isMe ? "items-end" : "items-start"} flex flex-col gap-1`}>
                        <div
                          className={`px-4 py-2 rounded-lg ${
                            isMe
                              ? "bg-primary text-primary-foreground rounded-tr-none"
                              : "bg-muted text-foreground rounded-tl-none"
                          }`}
                        >
                          <p>{msg.content}</p>
                        </div>
                        <span className="text-xs text-muted-foreground">{time}</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="p-4 border-t border-border">
                <div className="flex gap-2">
                  <Input
                    placeholder="Type a message..."
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    onKeyPress={handleKeyPress}
                    data-testid="input-message"
                  />
                  <Button 
                    size="icon" 
                    onClick={handleSend} 
                    disabled={!newMessage.trim()}
                    data-testid="button-send"
                  >
                    <Send className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center">
                <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
                  <svg className="w-8 h-8 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                  </svg>
                </div>
                <h3 className="text-lg font-medium mb-2">Select a conversation</h3>
                <p className="text-muted-foreground text-sm">
                  Choose a conversation from the sidebar to start messaging.
                </p>
              </div>
            </div>
          )}
        </div>
      </main>
      <Toaster />
    </div>
  );
}
