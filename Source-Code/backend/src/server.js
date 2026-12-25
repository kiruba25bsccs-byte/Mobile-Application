require('dotenv').config();
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const { readDb, writeDb } = require('./db/store');
const { hashPassword, verifyPassword, signToken } = require('./utils/crypto');
const {
  cleanText,
  normalizeSearch,
  combineBoardAndTranscription,
} = require('./utils/textProcessor');
const {
  extractTextFromImage,
  transcribeAudioFile,
  generateLectureSummary,
} = require('./services/aiService');
const { requireAuth } = require('./middleware/auth');

const app = express();
const PORT = Number(process.env.PORT || 5000);
const UPLOAD_DIR = path.resolve(
  process.env.UPLOAD_DIR || path.join(__dirname, '..', 'uploads')
);

if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const allowedOrigins = (
  process.env.CORS_ORIGIN ||
  'http://localhost:8081,http://127.0.0.1:8081,http://localhost:19006,http://localhost:3000'
)
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (mobile apps, curl, server-to-server)
      if (!origin || allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
        return callback(null, true);
      }
      return callback(new Error(`CORS blocked origin: ${origin}`));
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
  })
);
app.options('*', cors());
app.use(express.json({ limit: '10mb' }));
app.use('/uploads', express.static(UPLOAD_DIR));

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '') || '.bin';
    cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024 }, // 25 MB max
});

function sanitizeUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

function buildPublicUrl(req, filename) {
  return `${req.protocol}://${req.get('host')}/uploads/${filename}`;
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'LectureLens API',
    timestamp: new Date().toISOString(),
    capabilities: {
      ocrConfigured: Boolean(process.env.OCR_SPACE_API_KEY),
      transcriptionConfigured: Boolean(process.env.OPENAI_API_KEY),
      aiSummaryConfigured: Boolean(process.env.OPENAI_API_KEY),
    },
  });
});

// ======================== AUTH ========================

app.post('/api/auth/register', (req, res) => {
  const { name, email, password } = req.body || {};
  const trimmedName = (name || '').trim();
  const normalizedEmail = (email || '').trim().toLowerCase();

  if (!trimmedName) {
    return res.status(400).json({ error: 'Full name is required.' });
  }
  if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return res.status(400).json({ error: 'A valid email address is required.' });
  }
  if (!password || String(password).length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }

  const db = readDb();
  if (db.users.some((u) => u.email === normalizedEmail)) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  const now = new Date().toISOString();
  const user = {
    id: `usr_${crypto.randomUUID()}`,
    name: trimmedName,
    email: normalizedEmail,
    passwordHash: hashPassword(String(password)),
    createdAt: now,
    updatedAt: now,
  };

  db.users.push(user);
  writeDb(db);

  const token = signToken({ userId: user.id, email: user.email });
  return res.status(201).json({ token, user: sanitizeUser(user) });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  const normalizedEmail = (email || '').trim().toLowerCase();

  if (!normalizedEmail || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  const db = readDb();
  const user = db.users.find((u) => u.email === normalizedEmail);
  if (!user || !verifyPassword(String(password), user.passwordHash)) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  const token = signToken({ userId: user.id, email: user.email });
  return res.json({ token, user: sanitizeUser(user) });
});

app.post('/api/auth/forgot-password', (req, res) => {
  const { email } = req.body || {};
  const normalizedEmail = (email || '').trim().toLowerCase();
  if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return res.status(400).json({ error: 'Please provide a valid email address.' });
  }

  const db = readDb();
  const user = db.users.find((u) => u.email === normalizedEmail);
  if (user) {
    db.resetRequests.push({
      id: `rst_${crypto.randomUUID()}`,
      userId: user.id,
      email: normalizedEmail,
      createdAt: new Date().toISOString(),
    });
    writeDb(db);
  }

  // Never reveal whether an email exists
  return res.json({
    message:
      'If an account matches that email address, password reset instructions have been queued.',
  });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  return res.json({ user: sanitizeUser(req.user) });
});

app.put('/api/auth/profile', requireAuth, (req, res) => {
  const { name, email } = req.body || {};
  const db = readDb();
  const userIdx = db.users.findIndex((u) => u.id === req.user.id);
  if (userIdx === -1) {
    return res.status(404).json({ error: 'User not found.' });
  }

  if (typeof name === 'string') {
    const trimmed = name.trim();
    if (!trimmed) {
      return res.status(400).json({ error: 'Name cannot be empty.' });
    }
    db.users[userIdx].name = trimmed;
  }

  if (typeof email === 'string') {
    const normalizedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return res.status(400).json({ error: 'Please provide a valid email address.' });
    }
    const taken = db.users.some(
      (u) => u.email === normalizedEmail && u.id !== req.user.id
    );
    if (taken) {
      return res.status(409).json({ error: 'That email is already in use.' });
    }
    db.users[userIdx].email = normalizedEmail;
  }

  db.users[userIdx].updatedAt = new Date().toISOString();
  writeDb(db);
  return res.json({ user: sanitizeUser(db.users[userIdx]) });
});

// ======================== LECTURES ========================

app.get('/api/lectures', requireAuth, (req, res) => {
  const db = readDb();
  const userLectures = db.lectures
    .filter((l) => l.userId === req.user.id)
    .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  return res.json({ lectures: userLectures });
});

app.post('/api/lectures', requireAuth, (req, res) => {
  const {
    lectureTitle,
    subject,
    lecturerName,
    lectureDate,
    startTime,
    endTime,
  } = req.body || {};

  if (!lectureTitle || !String(lectureTitle).trim()) {
    return res.status(400).json({ error: 'Lecture title is required.' });
  }
  if (!subject || !String(subject).trim()) {
    return res.status(400).json({ error: 'Subject is required.' });
  }

  const now = new Date().toISOString();
  const lecture = {
    id: `lec_${crypto.randomUUID()}`,
    userId: req.user.id,
    lectureTitle: String(lectureTitle).trim(),
    subject: String(subject).trim(),
    lecturerName: String(lecturerName || '').trim(),
    lectureDate: lectureDate || now.slice(0, 10),
    startTime: startTime || '',
    endTime: endTime || '',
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

  const db = readDb();
  db.lectures.push(lecture);
  writeDb(db);
  return res.status(201).json({ lecture });
});

app.get('/api/lectures/:id', requireAuth, (req, res) => {
  const db = readDb();
  const lecture = db.lectures.find(
    (l) => l.id === req.params.id && l.userId === req.user.id
  );
  if (!lecture) {
    return res.status(404).json({ error: 'Lecture not found.' });
  }
  return res.json({ lecture });
});

app.put('/api/lectures/:id', requireAuth, (req, res) => {
  const db = readDb();
  const idx = db.lectures.findIndex(
    (l) => l.id === req.params.id && l.userId === req.user.id
  );
  if (idx === -1) {
    return res.status(404).json({ error: 'Lecture not found.' });
  }

  const allowedFields = [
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

  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      if (field === 'transcription' || field === 'extractedText' || field === 'organisedNotes') {
        if (typeof req.body[field] !== 'string') {
          return res.status(400).json({ error: `${field} must be a string.` });
        }
      }
      db.lectures[idx][field] = req.body[field];
    }
  }

  db.lectures[idx].updatedAt = new Date().toISOString();
  writeDb(db);
  return res.json({ lecture: db.lectures[idx] });
});

app.delete('/api/lectures/:id', requireAuth, (req, res) => {
  const db = readDb();
  const idx = db.lectures.findIndex(
    (l) => l.id === req.params.id && l.userId === req.user.id
  );
  if (idx === -1) {
    return res.status(404).json({ error: 'Lecture not found.' });
  }

  const [removed] = db.lectures.splice(idx, 1);

  // Clean up any associated board images and audio recording files safely
  if (Array.isArray(removed.boardImages)) {
    for (const img of removed.boardImages) {
      if (img?.filename) {
        const filePath = path.join(UPLOAD_DIR, img.filename);
        if (fs.existsSync(filePath)) {
          try {
            fs.unlinkSync(filePath);
          } catch {
            // Do not fail lecture deletion if a file was already removed
          }
        }
      }
    }
  }
  if (removed.audioRecording?.filename) {
    const audioPath = path.join(UPLOAD_DIR, removed.audioRecording.filename);
    if (fs.existsSync(audioPath)) {
      try {
        fs.unlinkSync(audioPath);
      } catch {
        // Ignore missing/locked file errors
      }
    }
  }

  writeDb(db);
  return res.json({ message: 'Lecture deleted successfully.', deletedId: removed.id });
});

// ======================== BOARD IMAGES & OCR ========================

app.post(
  '/api/lectures/:id/board-images',
  requireAuth,
  upload.single('image'),
  async (req, res) => {
    const db = readDb();
    const idx = db.lectures.findIndex(
      (l) => l.id === req.params.id && l.userId === req.user.id
    );
    if (idx === -1) {
      return res.status(404).json({ error: 'Lecture not found.' });
    }
    if (!req.file) {
      return res.status(400).json({ error: 'No image file uploaded.' });
    }

    let ocrResult = { text: '', provider: 'none', configured: false };
    try {
      ocrResult = await extractTextFromImage(req.file.path);
    } catch (err) {
      ocrResult = {
        text: '',
        provider: 'ocr.space',
        configured: true,
        warning: err.message,
      };
    }

    const imageRecord = {
      id: `img_${crypto.randomUUID()}`,
      lectureId: req.params.id,
      userId: req.user.id,
      originalName: req.file.originalname || req.file.filename,
      filename: req.file.filename,
      mimeType: req.file.mimetype || 'image/jpeg',
      size: req.file.size || 0,
      url: buildPublicUrl(req, req.file.filename),
      ocrText: ocrResult.text,
      capturedAt: new Date().toISOString(),
    };

    db.lectures[idx].boardImages.push(imageRecord);
    if (ocrResult.text) {
      const existing = db.lectures[idx].extractedText || '';
      db.lectures[idx].extractedText = cleanText(
        existing ? `${existing}\n\n${ocrResult.text}` : ocrResult.text
      );
    }
    db.lectures[idx].updatedAt = new Date().toISOString();
    writeDb(db);

    return res.status(201).json({
      lecture: db.lectures[idx],
      image: imageRecord,
      ocr: ocrResult,
    });
  }
);

app.delete('/api/lectures/:id/board-images/:imageId', requireAuth, (req, res) => {
  const db = readDb();
  const idx = db.lectures.findIndex(
    (l) => l.id === req.params.id && l.userId === req.user.id
  );
  if (idx === -1) {
    return res.status(404).json({ error: 'Lecture not found.' });
  }

  const images = db.lectures[idx].boardImages || [];
  const imgIdx = images.findIndex((img) => img.id === req.params.imageId);
  if (imgIdx === -1) {
    return res.status(404).json({ error: 'Board image not found.' });
  }

  const [removed] = images.splice(imgIdx, 1);
  if (removed?.filename) {
    const filePath = path.join(UPLOAD_DIR, removed.filename);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }

  db.lectures[idx].updatedAt = new Date().toISOString();
  writeDb(db);
  return res.json({ lecture: db.lectures[idx] });
});

// ======================== AUDIO & TRANSCRIPTION ========================

app.post(
  '/api/lectures/:id/audio',
  requireAuth,
  upload.single('audio'),
  async (req, res) => {
    const db = readDb();
    const idx = db.lectures.findIndex(
      (l) => l.id === req.params.id && l.userId === req.user.id
    );
    if (idx === -1) {
      return res.status(404).json({ error: 'Lecture not found.' });
    }
    if (!req.file) {
      return res.status(400).json({ error: 'No audio file uploaded.' });
    }

    const durationSeconds = Number(req.body?.durationSeconds || 0);
    let transcriptionResult = { text: '', provider: 'none', configured: false };
    try {
      transcriptionResult = await transcribeAudioFile(
        req.file.path,
        req.file.mimetype
      );
    } catch (err) {
      transcriptionResult = {
        text: '',
        provider: 'openai-whisper',
        configured: true,
        warning: err.message,
      };
    }

    db.lectures[idx].audioRecording = {
      id: `aud_${crypto.randomUUID()}`,
      lectureId: req.params.id,
      userId: req.user.id,
      originalName: req.file.originalname || req.file.filename,
      filename: req.file.filename,
      mimeType: req.file.mimetype || 'audio/m4a',
      size: req.file.size || 0,
      url: buildPublicUrl(req, req.file.filename),
      durationSeconds,
      uploadedAt: new Date().toISOString(),
    };

    if (transcriptionResult.text) {
      db.lectures[idx].transcription = transcriptionResult.text;
    }

    db.lectures[idx].updatedAt = new Date().toISOString();
    writeDb(db);

    return res.status(201).json({
      lecture: db.lectures[idx],
      transcription: transcriptionResult,
    });
  }
);

app.delete('/api/lectures/:id/audio', requireAuth, (req, res) => {
  const db = readDb();
  const idx = db.lectures.findIndex(
    (l) => l.id === req.params.id && l.userId === req.user.id
  );
  if (idx === -1) {
    return res.status(404).json({ error: 'Lecture not found.' });
  }

  const audio = db.lectures[idx].audioRecording;
  if (audio?.filename) {
    const filePath = path.join(UPLOAD_DIR, audio.filename);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }

  db.lectures[idx].audioRecording = null;
  db.lectures[idx].updatedAt = new Date().toISOString();
  writeDb(db);
  return res.json({ lecture: db.lectures[idx] });
});

// ======================== COMBINE & SUMMARIZE ========================

app.post('/api/lectures/:id/combine', requireAuth, (req, res) => {
  const db = readDb();
  const idx = db.lectures.findIndex(
    (l) => l.id === req.params.id && l.userId === req.user.id
  );
  if (idx === -1) {
    return res.status(404).json({ error: 'Lecture not found.' });
  }

  const lecture = db.lectures[idx];
  const combined = combineBoardAndTranscription({
    lectureTitle: lecture.lectureTitle,
    subject: lecture.subject,
    extractedText: req.body?.extractedText ?? lecture.extractedText,
    transcription: req.body?.transcription ?? lecture.transcription,
  });

  lecture.organisedNotes = combined.organisedNotes;
  lecture.keyTopics = combined.keyTopics;
  if (combined.definitions.length > 0) {
    lecture.definitions = combined.definitions;
  }
  lecture.updatedAt = new Date().toISOString();
  writeDb(db);

  return res.json({ lecture, combined });
});

app.post('/api/lectures/:id/summarize', requireAuth, async (req, res) => {
  const db = readDb();
  const idx = db.lectures.findIndex(
    (l) => l.id === req.params.id && l.userId === req.user.id
  );
  if (idx === -1) {
    return res.status(404).json({ error: 'Lecture not found.' });
  }

  try {
    const summary = await generateLectureSummary(db.lectures[idx]);
    db.lectures[idx].summary = summary;
    if (summary.definitions?.length) {
      db.lectures[idx].definitions = summary.definitions;
    }
    if (summary.keyTopics?.length) {
      db.lectures[idx].keyTopics = summary.keyTopics;
    }
    db.lectures[idx].updatedAt = new Date().toISOString();
    writeDb(db);
    return res.json({ lecture: db.lectures[idx], summary });
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message });
  }
});

// ======================== GLOBAL SEARCH ========================

app.get('/api/search', requireAuth, (req, res) => {
  const query = normalizeSearch(String(req.query.q || ''));
  const subjectFilter = normalizeSearch(String(req.query.subject || ''));
  const dateFilter = String(req.query.date || '').trim();
  const titleFilter = normalizeSearch(String(req.query.title || ''));

  const db = readDb();
  const userLectures = db.lectures.filter((l) => l.userId === req.user.id);

  const results = userLectures.filter((lecture) => {
    if (subjectFilter && !normalizeSearch(lecture.subject).includes(subjectFilter)) {
      return false;
    }
    if (dateFilter && lecture.lectureDate !== dateFilter) {
      return false;
    }
    if (titleFilter && !normalizeSearch(lecture.lectureTitle).includes(titleFilter)) {
      return false;
    }
    if (!query) return true;

    const searchable = [
      lecture.lectureTitle,
      lecture.subject,
      lecture.lecturerName,
      lecture.transcription,
      lecture.extractedText,
      lecture.organisedNotes,
      ...(lecture.keyTopics || []),
      ...(lecture.definitions || []).map((d) => `${d.term} ${d.definition}`),
      lecture.summary?.shortSummary || '',
      lecture.summary?.detailedSummary || '',
    ]
      .join(' ')
      .toLowerCase();

    return searchable.includes(query);
  });

  return res.json({ results, count: results.length });
});

// Start only if run directly (allows importing app in tests)
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`LectureLens API server running on http://localhost:${PORT}`);
  });
}

module.exports = { app };
