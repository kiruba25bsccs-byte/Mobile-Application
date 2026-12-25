import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiRequest, setAuthToken } from '../services/api';

const TOKEN_KEY = '@lecturelens_token';
const USER_KEY = '@lecturelens_user';

const AuthContext = createContext(null);

/**
 * AuthContext with persistent session management (Prompts 7 & 8).
 * Never stores plain-text passwords locally.
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const [authError, setAuthError] = useState(null);

  useEffect(() => {
    restoreSession();
  }, []);

  const restoreSession = async () => {
    try {
      const savedToken = await AsyncStorage.getItem(TOKEN_KEY);
      if (!savedToken) {
        setIsInitializing(false);
        return;
      }
      setAuthToken(savedToken);
      const data = await apiRequest('/api/auth/me');
      setToken(savedToken);
      setUser(data.user);
      await AsyncStorage.setItem(USER_KEY, JSON.stringify(data.user));
    } catch {
      // Expired or invalid token
      setAuthToken(null);
      setToken(null);
      setUser(null);
      await AsyncStorage.multiRemove([TOKEN_KEY, USER_KEY]);
    } finally {
      setIsInitializing(false);
    }
  };

  const persistSession = async (nextToken, nextUser) => {
    setAuthToken(nextToken);
    setToken(nextToken);
    setUser(nextUser);
    await AsyncStorage.setItem(TOKEN_KEY, nextToken);
    await AsyncStorage.setItem(USER_KEY, JSON.stringify(nextUser));
  };

  const login = async (email, password) => {
    setAuthError(null);
    try {
      const data = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: { email, password },
      });
      await persistSession(data.token, data.user);
      return data.user;
    } catch (err) {
      setAuthError(err.message);
      throw err;
    }
  };

  const register = async (name, email, password) => {
    setAuthError(null);
    try {
      const data = await apiRequest('/api/auth/register', {
        method: 'POST',
        body: { name, email, password },
      });
      await persistSession(data.token, data.user);
      return data.user;
    } catch (err) {
      setAuthError(err.message);
      throw err;
    }
  };

  const updateProfile = async (patch) => {
    const data = await apiRequest('/api/auth/profile', {
      method: 'PUT',
      body: patch,
    });
    setUser(data.user);
    await AsyncStorage.setItem(USER_KEY, JSON.stringify(data.user));
    return data.user;
  };

  const forgotPassword = async (email) => {
    return apiRequest('/api/auth/forgot-password', {
      method: 'POST',
      body: { email },
    });
  };

  const logout = async () => {
    setAuthToken(null);
    setToken(null);
    setUser(null);
    setAuthError(null);
    await AsyncStorage.multiRemove([TOKEN_KEY, USER_KEY]);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: Boolean(user && token),
        isInitializing,
        authError,
        login,
        register,
        logout,
        updateProfile,
        forgotPassword,
        restoreSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
