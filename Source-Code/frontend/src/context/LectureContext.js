import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  getAllLectures,
  saveAllLectures,
  addSearchHistoryEntry,
} from '../services/localDb';
import {
  saveBoardImageLocally,
  saveAudioLocally,
  deleteLocalFile,
} from '../services/localMedia';
import { generateId } from '../utils/localCrypto';
import {
  combineBoardAndTranscription,
  generateLocalSummary,
  searchLocalLectures,
} from '../utils/localProcessor';
import { useAuth } from './AuthContext';

const LectureContext = createContext(null);

/**
 * Offline-first LectureContext.
 * All lectures, board photos, audio recordings, notes, definitions, summaries,
 * and searches run 100% locally on the device using AsyncStorage + expo-file-system.
 */
export function LectureProvider({ children }) {
  const { isAuthenticated, user } = useAuth();
  const [lectures, setLectures] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const loadLectures = useCallback(async () => {
    if (!isAuthenticated || !user) {
      setLectures([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const all = await getAllLectures();
      const mine = all
        .filter((l) => l.userId === user.id)
        .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
      setLectures(mine);
    } catch (err) {
      setError(err.message || 'Could not load lectures from device storage.');
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, user]);

  useEffect(() => {
    loadLectures();
  }, [loadLectures]);

  const persistUserUpdate = async (mutator) => {
    const all = await getAllLectures();
    const { nextAll, result } = mutator(all);
    await saveAllLectures(nextAll);
    if (user) {
      const mine = nextAll
        .filter((l) => l.userId === user.id)
        .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
      setLectures(mine);
    }
    return result;
  };

  const createLecture = async (payload) => {
    if (!user) throw new Error('You must be logged in to create a lecture.');
    const now = new Date().toISOString();
    const lecture = {
      id: generateId('lec'),
      userId: user.id,
      lectureTitle: String(payload.lectureTitle || '').trim(),
      subject: String(payload.subject || '').trim(),
      lecturerName: String(payload.lecturerName || '').trim(),
      lectureDate: payload.lectureDate || now.slice(0, 10),
      startTime: payload.startTime || '',
      endTime: payload.endTime || '',
      boardImages: [],
      audioRecording: null,
      transcription: '',
      extractedText: '',
      organisedNotes: '',
      definitions: [],
      keyTopics: [],
      summary: null,
      createdAt: now,
      updatedAt: now,
    };

    return persistUserUpdate((all) => ({
      nextAll: [lecture, ...all],
      result: lecture,
    }));
  };

  const updateLecture = async (id, patch) => {
    if (!user) throw new Error('You must be logged in to update a lecture.');
    return persistUserUpdate((all) => {
      const idx = all.findIndex((l) => l.id === id && l.userId === user.id);
      if (idx === -1) throw new Error('Lecture not found.');

      const allowed = [
        'lectureTitle',
        'subject',
        'lecturerName',
        'lectureDate',
        'startTime',
        'endTime',
        'transcription',
        'extractedText',
        'organisedNotes',
        'definitions',
        'keyTopics',
        'summary',
      ];
      const updated = { ...all[idx] };
      for (const field of allowed) {
        if (patch[field] !== undefined) {
          updated[field] = patch[field];
        }
      }
      updated.updatedAt = new Date().toISOString();
      const nextAll = [...all];
      nextAll[idx] = updated;
      return { nextAll, result: updated };
    });
  };

  const deleteLecture = async (id) => {
    if (!user) throw new Error('You must be logged in to delete a lecture.');
    const all = await getAllLectures();
    const target = all.find((l) => l.id === id && l.userId === user.id);
    if (!target) throw new Error('Lecture not found.');

    // Clean up local media files
    for (const img of target.boardImages || []) {
      await deleteLocalFile(img.uri || img.url);
    }
    if (target.audioRecording?.uri || target.audioRecording?.url) {
      await deleteLocalFile(target.audioRecording.uri || target.audioRecording.url);
    }

    const nextAll = all.filter((l) => !(l.id === id && l.userId === user.id));
    await saveAllLectures(nextAll);
    setLectures((prev) => prev.filter((l) => l.id !== id));
  };

  const uploadBoardImage = async (lectureId, asset) => {
    if (!user) throw new Error('You must be logged in.');
    const fileName = asset.fileName || `${generateId('board')}.jpg`;
    const stored = await saveBoardImageLocally(asset.uri, fileName);

    const imageRecord = {
      id: generateId('img'),
      lectureId,
      userId: user.id,
      originalName: asset.fileName || fileName,
      filename: fileName,
      mimeType: asset.mimeType || 'image/jpeg',
      size: stored.size || 0,
      uri: stored.uri,
      url: stored.uri,
      ocrText: '',
      capturedAt: new Date().toISOString(),
    };

    const updatedLecture = await persistUserUpdate((all) => {
      const idx = all.findIndex((l) => l.id === lectureId && l.userId === user.id);
      if (idx === -1) throw new Error('Lecture not found.');
      const nextAll = [...all];
      nextAll[idx] = {
        ...all[idx],
        boardImages: [...(all[idx].boardImages || []), imageRecord],
        updatedAt: new Date().toISOString(),
      };
      return { nextAll, result: nextAll[idx] };
    });

    return {
      lecture: updatedLecture,
      image: imageRecord,
      ocr: {
        text: '',
        provider: 'none-offline',
        configured: false,
        warning:
          'Photo saved permanently on your device! Automatic OCR is unavailable in offline mode without a bundled ML model — please type or paste the board text below.',
      },
    };
  };

  const deleteBoardImage = async (lectureId, imageId) => {
    if (!user) throw new Error('You must be logged in.');
    const all = await getAllLectures();
    const idx = all.findIndex((l) => l.id === lectureId && l.userId === user.id);
    if (idx === -1) throw new Error('Lecture not found.');

    const images = all[idx].boardImages || [];
    const target = images.find((img) => img.id === imageId);
    if (target) {
      await deleteLocalFile(target.uri || target.url);
    }

    const updated = {
      ...all[idx],
      boardImages: images.filter((img) => img.id !== imageId),
      updatedAt: new Date().toISOString(),
    };
    const nextAll = [...all];
    nextAll[idx] = updated;
    await saveAllLectures(nextAll);
    setLectures(
      nextAll
        .filter((l) => l.userId === user.id)
        .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
    );
    return updated;
  };

  const uploadAudio = async (lectureId, uri, durationSeconds) => {
    if (!user) throw new Error('You must be logged in.');
    const fileName = `${generateId('audio')}.m4a`;
    const stored = await saveAudioLocally(uri, fileName);

    const audioRecord = {
      id: generateId('aud'),
      lectureId,
      userId: user.id,
      originalName: fileName,
      filename: fileName,
      mimeType: 'audio/m4a',
      size: stored.size || 0,
      uri: stored.uri,
      url: stored.uri,
      durationSeconds: Number(durationSeconds || 0),
      uploadedAt: new Date().toISOString(),
    };

    const updatedLecture = await persistUserUpdate((all) => {
      const idx = all.findIndex((l) => l.id === lectureId && l.userId === user.id);
      if (idx === -1) throw new Error('Lecture not found.');
      const nextAll = [...all];
      nextAll[idx] = {
        ...all[idx],
        audioRecording: audioRecord,
        updatedAt: new Date().toISOString(),
      };
      return { nextAll, result: nextAll[idx] };
    });

    return {
      lecture: updatedLecture,
      transcription: {
        text: '',
        provider: 'none-offline',
        configured: false,
        warning:
          'Audio saved permanently on your device! Automatic speech-to-text requires an offline Whisper/Vosk model not bundled in this APK — you can type or use your Android keyboard dictation microphone below and tap Save Transcription.',
      },
    };
  };

  const deleteAudio = async (lectureId) => {
    if (!user) throw new Error('You must be logged in.');
    const all = await getAllLectures();
    const idx = all.findIndex((l) => l.id === lectureId && l.userId === user.id);
    if (idx === -1) throw new Error('Lecture not found.');

    const existing = all[idx].audioRecording;
    if (existing) {
      await deleteLocalFile(existing.uri || existing.url);
    }

    const updated = {
      ...all[idx],
      audioRecording: null,
      updatedAt: new Date().toISOString(),
    };
    const nextAll = [...all];
    nextAll[idx] = updated;
    await saveAllLectures(nextAll);
    setLectures(
      nextAll
        .filter((l) => l.userId === user.id)
        .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
    );
    return updated;
  };

  const combineLectureNotes = async (lectureId, payload = {}) => {
    if (!user) throw new Error('You must be logged in.');
    const current = lectures.find((l) => l.id === lectureId);
    if (!current) throw new Error('Lecture not found.');

    const combined = combineBoardAndTranscription({
      lectureTitle: current.lectureTitle,
      subject: current.subject,
      extractedText: payload.extractedText ?? current.extractedText,
      transcription: payload.transcription ?? current.transcription,
    });

    const updated = await updateLecture(lectureId, {
      organisedNotes: combined.organisedNotes,
      keyTopics: combined.keyTopics,
      definitions:
        combined.definitions.length > 0 ? combined.definitions : current.definitions,
    });

    return { lecture: updated, combined };
  };

  const summarizeLecture = async (lectureId) => {
    if (!user) throw new Error('You must be logged in.');
    const current = lectures.find((l) => l.id === lectureId);
    if (!current) throw new Error('Lecture not found.');

    const summary = generateLocalSummary(current);
    const updated = await updateLecture(lectureId, {
      summary,
      definitions:
        summary.definitions.length > 0 ? summary.definitions : current.definitions,
      keyTopics:
        summary.keyTopics.length > 0 ? summary.keyTopics : current.keyTopics,
    });

    return { lecture: updated, summary };
  };

  const searchLectures = async ({ q = '', subject = '', date = '', title = '' } = {}) => {
    if (user && q.trim()) {
      await addSearchHistoryEntry(user.id, q.trim());
    }
    return searchLocalLectures(lectures, { q, subject, date, title });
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
