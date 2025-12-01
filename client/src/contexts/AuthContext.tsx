import React, { createContext, useContext, useState, useEffect, useRef, ReactNode } from 'react';
import { apiService, User } from '@/services/api';
import { webSocketService } from '@/services/websocket';

interface AuthContextType {
  user: User | null;
  login: (email: string, password: string) => Promise<boolean>;
  signup: (email: string, password: string, fullName: string) => Promise<boolean>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  isAuthenticated: boolean;
  isLoading: boolean;
  isAdmin: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// No fallback users - all authentication should come from the database

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const fetchingRef = useRef(false); // Prevent multiple simultaneous calls

  useEffect(() => {
    // Check for existing session on mount
    const checkAuth = async () => {
      // Prevent multiple simultaneous calls
      if (fetchingRef.current) {
        console.log('AuthContext - Already fetching, skipping duplicate call');
        return;
      }
      
      fetchingRef.current = true;
      try {
        const storedUser = localStorage.getItem('currentUser');
        console.log('AuthContext - Checking stored user:', storedUser);
        if (storedUser) {
          const parsedUser = JSON.parse(storedUser);
          console.log('AuthContext - Parsed user:', parsedUser);

          // Set user immediately with stored data
          setUser(parsedUser);

          // Try to fetch fresh user data from backend in the background
          try {
            console.log('AuthContext - Fetching fresh user data...');
            const freshUserData = await apiService.getUserById(parsedUser.id);
            console.log('AuthContext - Fetched fresh user data:', freshUserData);

            // Only update if the data is different
            if (JSON.stringify(freshUserData) !== JSON.stringify(parsedUser)) {
              console.log('AuthContext - Updating with fresh data');
              setUser(freshUserData);
              localStorage.setItem('currentUser', JSON.stringify(freshUserData));
            }
          } catch (error) {
            console.warn('AuthContext - Failed to fetch fresh user data, using stored data:', error);
            // Keep using the stored data - don't break the user experience
          }

          // NOTE: Do NOT auto-connect WebSocket here. Connect lazily when the user
          // opens the Messages page to avoid an extra connection during initial render.
          // Messages.tsx already connects with: webSocketService.connect(user.id)
        } else {
          console.log('AuthContext - No stored user found');
        }
      } catch (error) {
        console.warn('Error loading user session:', error);
        localStorage.removeItem('currentUser');
      } finally {
        fetchingRef.current = false;
        setIsLoading(false);
      }
    };

    checkAuth();
  }, []);

  const login = async (email: string, password: string): Promise<boolean> => {
    setIsLoading(true);

    try {
      console.log('Login attempt:', { email, password });

      // Try to login via API first
      try {
        const response = await apiService.login(email, password);
        console.log('API login successful:', response);

        // Store user session
        localStorage.setItem('currentUser', JSON.stringify(response.user));
        localStorage.setItem('authToken', response.token);
        console.log('Stored user in localStorage:', localStorage.getItem('currentUser'));
        setUser(response.user);
        console.log('Set user in AuthContext:', response.user);

  // Do not auto-connect WebSocket here. Messages page will connect when needed.
  // If you prefer to auto-connect immediately after login, uncomment the line below.
  // webSocketService.connect(response.user.id);

        setIsLoading(false);
        return true;
      } catch (apiError) {
        console.error('API login failed:', apiError);
        setIsLoading(false);
        return false;
      }
    } catch (error) {
      console.error('Login error:', error);
      setIsLoading(false);
      return false;
    }
  };

  const signup = async (email: string, password: string, fullName: string, studentId?: string): Promise<boolean> => {
    setIsLoading(true);

    try {
      console.log('Signup attempt:', { email, password, fullName });

      // Try to signup via API first
      try {
        const user = await apiService.signup(email, password, fullName, studentId);
        console.log('API signup successful:', user);

        // Note: apiService.signup already stores the token in localStorage
        // Store user session
        localStorage.setItem('currentUser', JSON.stringify(user));
        console.log('Stored user in localStorage:', localStorage.getItem('currentUser'));
        setUser(user);
        console.log('Set user in AuthContext:', user);

        // Establish WebSocket connection for real-time messaging
        console.log('Establishing WebSocket connection for user:', user.id);
        webSocketService.connect(user.id);

        setIsLoading(false);
        return true;
      } catch (apiError) {
        console.error('API signup failed:', apiError);
        setIsLoading(false);
        return false;
      }
    } catch (error) {
      console.error('Signup error:', error);
      setIsLoading(false);
      return false;
    }
  };

  const refreshUser = async () => {
    if (!user?.id) return;

    try {
      console.log('Refreshing user data for user:', user.id);
      const freshUserData = await apiService.getUserById(user.id);
      console.log('Fetched fresh user data:', freshUserData);
      setUser(freshUserData);
      localStorage.setItem('currentUser', JSON.stringify(freshUserData));
    } catch (error) {
      console.error('Failed to refresh user data:', error);
      // Don't throw - just log the error
    }
  };

  const logout = () => {
    // Disconnect WebSocket
    webSocketService.disconnect();

    localStorage.removeItem('currentUser');
    localStorage.removeItem('authToken');
    setUser(null);

    // Redirect to home page
    window.location.href = '/';
  };

  const isAuthenticated = !!user;
  // Determine admin by explicit role when available, fallback to legacy checks
  const isAdmin = (user?.role && user.role.toUpperCase() === 'ADMIN') || user?.email === 'admin@sjsu.edu' || user?.username === 'admin';

  // While we load the stored user from localStorage, avoid rendering the app
  // children to prevent a UI "jump" when user changes from null -> object.
  if (isLoading) {
    return <div>Loading...</div>;
  }

  return (
    <AuthContext.Provider value={{
      user,
      login,
      signup,
      logout,
      refreshUser,
      isAuthenticated,
      isLoading,
      isAdmin
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
