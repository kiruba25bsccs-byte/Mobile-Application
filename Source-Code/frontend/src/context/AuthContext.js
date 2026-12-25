import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  getUsers,
  saveUsers,
  getResetRequests,
  saveResetRequests,
  sanitizeUser,
} from '../services/localDb';
import { generateId, hashPassword, verifyPassword } from '../utils/localCrypto';

const SESSION_KEY = '@lecturelens_local_session_user_id';

const AuthContext = createContext(null);

/**
 * Offline-first AuthContext.
 * All accounts and sessions are stored locally on the device.
 * Passwords are stored ONLY as salted iterated SHA-256 hashes (never plain text).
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
      const savedUserId = await AsyncStorage.getItem(SESSION_KEY);
      if (!savedUserId) {
        setIsInitializing(false);
        return;
      }
      const users = await getUsers();
      const found = users.find((u) => u.id === savedUserId);
      if (found) {
        setUser(sanitizeUser(found));
        setToken(`local_${found.id}`);
      } else {
        await AsyncStorage.removeItem(SESSION_KEY);
      }
    } catch {
      await AsyncStorage.removeItem(SESSION_KEY);
    } finally {
      setIsInitializing(false);
    }
  };

  const login = async (email, password) => {
    setAuthError(null);
    const normalizedEmail = String(email || '').trim().toLowerCase();
    if (!normalizedEmail || !password) {
      const err = new Error('Email and password are required.');
      setAuthError(err.message);
      throw err;
    }

    const users = await getUsers();
    const found = users.find((u) => u.email === normalizedEmail);
    if (!found || !verifyPassword(String(password), found.passwordHash)) {
      const err = new Error('Invalid email or password.');
      setAuthError(err.message);
      throw err;
    }

    const safe = sanitizeUser(found);
    setUser(safe);
    setToken(`local_${found.id}`);
    await AsyncStorage.setItem(SESSION_KEY, found.id);
    return safe;
  };

  const register = async (name, email, password) => {
    setAuthError(null);
    const trimmedName = String(name || '').trim();
    const normalizedEmail = String(email || '').trim().toLowerCase();

    if (!trimmedName) {
      const err = new Error('Full name is required.');
      setAuthError(err.message);
      throw err;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      const err = new Error('A valid email address is required.');
      setAuthError(err.message);
      throw err;
    }
    if (!password || String(password).length < 6) {
      const err = new Error('Password must be at least 6 characters.');
      setAuthError(err.message);
      throw err;
    }

    const users = await getUsers();
    if (users.some((u) => u.email === normalizedEmail)) {
      const err = new Error('An account with this email already exists on this device.');
      setAuthError(err.message);
      throw err;
    }

    const now = new Date().toISOString();
    const newUser = {
      id: generateId('usr'),
      name: trimmedName,
      email: normalizedEmail,
      passwordHash: hashPassword(String(password)),
      createdAt: now,
      updatedAt: now,
    };

    users.push(newUser);
    await saveUsers(users);

    const safe = sanitizeUser(newUser);
    setUser(safe);
    setToken(`local_${newUser.id}`);
    await AsyncStorage.setItem(SESSION_KEY, newUser.id);
    return safe;
  };

  const updateProfile = async (patch) => {
    if (!user) throw new Error('You must be logged in to update your profile.');
    const users = await getUsers();
    const idx = users.findIndex((u) => u.id === user.id);
    if (idx === -1) throw new Error('Account not found on this device.');

    if (typeof patch.name === 'string') {
      const trimmed = patch.name.trim();
      if (!trimmed) throw new Error('Name cannot be empty.');
      users[idx].name = trimmed;
    }

    if (typeof patch.email === 'string') {
      const normalizedEmail = patch.email.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
        throw new Error('Please provide a valid email address.');
      }
      const taken = users.some((u) => u.email === normalizedEmail && u.id !== user.id);
      if (taken) {
        throw new Error('That email is already used by another local account.');
      }
      users[idx].email = normalizedEmail;
    }

    users[idx].updatedAt = new Date().toISOString();
    await saveUsers(users);

    const safe = sanitizeUser(users[idx]);
    setUser(safe);
    return safe;
  };

  const forgotPassword = async (email) => {
    const normalizedEmail = String(email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      throw new Error('Please provide a valid email address.');
    }
    const requests = await getResetRequests();
    requests.push({
      id: generateId('rst'),
      email: normalizedEmail,
      createdAt: new Date().toISOString(),
    });
    await saveResetRequests(requests);
    return {
      message:
        'LectureLens is running offline on this device. Password reset emails cannot be sent offline; you can create a new local account or remember your existing credentials.',
    };
  };

  const logout = async () => {
    setUser(null);
    setToken(null);
    setAuthError(null);
    await AsyncStorage.removeItem(SESSION_KEY);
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
