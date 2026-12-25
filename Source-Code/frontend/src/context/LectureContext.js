import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiRequest } from '../services/api';
import { useAuth } from './AuthContext';

const CACHE_KEY_PREFIX = '@lecturelens_lectures_';

const LectureContext = createContext(null);

export function LectureProvider({ children }) {
  const { isAuthenticated, user } = useAuth();
  const [lectures, setLectures] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const cacheKey = user ? `${CACHE_KEY_PREFIX}${user.id}` : null;

  const saveCache = async (items) => {
    if (!cacheKey) return;
    try {
      await AsyncStorage.setItem(cacheKey, JSON.stringify(items));
    } catch {
      // Ignore cache error
    }
  };

  const loadLectures = useCallback(async () => {
    if (!isAuthenticated) {
      setLectures([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest('/api/lectures');
      setLectures(data.lectures || []);
      await saveCache(data.lectures || []);
    } catch (err) {
      setError(err.message);
      // Fallback to offline cache if available
      if (cacheKey) {
        const cached = await AsyncStorage.getItem(cacheKey);
        if (cached) {
          setLectures(JSON.parse(cached));
        }
      }
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, cacheKey]);

  useEffect(() => {
    loadLectures();
  }, [loadLectures]);

  const upsertLecture = (updated) => {
    setLectures((prev) => {
      const exists = prev.some((l) => l.id === updated.id);
      const next = exists
        ? prev.map((l) => (l.id === updated.id ? updated : l))
        : [updated, ...prev];
      saveCache(next);
      return next;
    });
  };

  const createLecture = async (payload) => {
    const data = await apiRequest('/api/lectures', {
      method: 'POST',
      body: payload,
    });
    upsertLecture(data.lecture);
    return data.lecture;
  };

  const updateLecture = async (id, patch) => {
    const data = await apiRequest(`/api/lectures/${id}`, {
      method: 'PUT',
      body: patch,
    });
    upsertLecture(data.lecture);
    return data.lecture;
  };

  const deleteLecture = async (id) => {
    await apiRequest(`/api/lectures/${id}`, { method: 'DELETE' });
    setLectures((prev) => {
      const next = prev.filter((l) => l.id !== id);
      saveCache(next);
      return next;
    });
  };

  const uploadBoardImage = async (lectureId, asset) => {
    const fileName = asset.fileName || `board-${Date.now()}.jpg`;
    const mimeType = asset.mimeType || 'image/jpeg';
    const formData = new FormData();

    if (Platform.OS === 'web') {
      const response = await fetch(asset.uri);
      const blob = await response.blob();
      formData.append('image', blob, fileName);
    } else {
      formData.append('image', {
        uri: asset.uri,
        name: fileName,
        type: mimeType,
      });
    }

    const data = await apiRequest(`/api/lectures/${lectureId}/board-images`, {
      method: 'POST',
      body: formData,
      isFormData: true,
      timeoutMs: 30000,
    });
    upsertLecture(data.lecture);
    return data;
  };

  const deleteBoardImage = async (lectureId, imageId) => {
    const data = await apiRequest(`/api/lectures/${lectureId}/board-images/${imageId}`, {
      method: 'DELETE',
    });
    upsertLecture(data.lecture);
    return data.lecture;
  };

  const uploadAudio = async (lectureId, uri, durationSeconds) => {
    const formData = new FormData();

    if (Platform.OS === 'web') {
      const response = await fetch(uri);
      const blob = await response.blob();
      const ext = blob.type.includes('webm')
        ? 'webm'
        : blob.type.includes('ogg')
        ? 'ogg'
        : blob.type.includes('wav')
        ? 'wav'
        : blob.type.includes('mp4')
        ? 'mp4'
        : 'm4a';
      formData.append('audio', blob, `lecture-${Date.now()}.${ext}`);
    } else {
      formData.append('audio', {
        uri,
        name: `lecture-${Date.now()}.m4a`,
        type: 'audio/m4a',
      });
    }

    formData.append('durationSeconds', String(durationSeconds || 0));
    const data = await apiRequest(`/api/lectures/${lectureId}/audio`, {
      method: 'POST',
      body: formData,
      isFormData: true,
      timeoutMs: 60000,
    });
    upsertLecture(data.lecture);
    return data;
  };

  const deleteAudio = async (lectureId) => {
    const data = await apiRequest(`/api/lectures/${lectureId}/audio`, {
      method: 'DELETE',
    });
    upsertLecture(data.lecture);
    return data.lecture;
  };

  const combineLectureNotes = async (lectureId, payload = {}) => {
    const data = await apiRequest(`/api/lectures/${lectureId}/combine`, {
      method: 'POST',
      body: payload,
    });
    upsertLecture(data.lecture);
    return data;
  };

  const summarizeLecture = async (lectureId) => {
    const data = await apiRequest(`/api/lectures/${lectureId}/summarize`, {
      method: 'POST',
      timeoutMs: 45000,
    });
    upsertLecture(data.lecture);
    return data;
  };

  const searchLectures = async ({ q = '', subject = '', date = '', title = '' }) => {
    const params = new URLSearchParams();
    if (q) params.append('q', q);
    if (subject) params.append('subject', subject);
    if (date) params.append('date', date);
    if (title) params.append('title', title);
    const data = await apiRequest(`/api/search?${params.toString()}`);
    return data.results || [];
  };

  const getLectureById = (id) => lectures.find((l) => l.id === id);

  return (
    <LectureContext.Provider
      value={{
        lectures,
        loading,
        error,
        loadLectures,
        createLecture,
        updateLecture,
        deleteLecture,
        uploadBoardImage,
        deleteBoardImage,
        uploadAudio,
        deleteAudio,
        combineLectureNotes,
        summarizeLecture,
        searchLectures,
        getLectureById,
      }}
    >
      {children}
    </LectureContext.Provider>
  );
}

export function useLectures() {
  const ctx = useContext(LectureContext);
  if (!ctx) {
    throw new Error('useLectures must be used within a LectureProvider');
  }
  return ctx;
}
