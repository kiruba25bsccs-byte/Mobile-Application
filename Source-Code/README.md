# LectureLens

**Your Classroom. Your Notes. Your Access.**

LectureLens is an accessible classroom note-capture assistant for hearing-impaired students. It combines classroom board photographs (OCR), lecture audio recordings (speech-to-text), organised unified notes, highlighted definitions, and AI summaries in a searchable, shareable application.

## Technology Stack

- **Frontend:** React Native, Expo SDK 52, React Native Web, React Navigation, Expo Camera, Expo AV, Expo Print & Sharing, AsyncStorage
- **Backend:** Node.js, Express.js, Multer (media uploads), HMAC-SHA256 JWT auth, Node `scrypt` password hashing, JSON-backed persistent store

## Project Structure

```text
Source-Code/
├── frontend/             # Expo React Native & Web application
│   ├── src/
│   │   ├── components/   # Reusable UI components
│   │   ├── context/      # Auth, Lecture, and Settings state
│   │   ├── navigation/   # AuthStack + AppStack + bottom tabs
│   │   ├── screens/      # All LectureLens screens
│   │   ├── services/     # Centralised API client
│   │   ├── theme/        # Design tokens & dark/light themes
│   │   └── utils/        # Validation & lecture utilities + tests
│   ├── app.json
│   └── package.json
├── backend/              # Node.js + Express API server
│   ├── src/
│   │   ├── db/           # Persistent store
│   │   ├── middleware/   # Auth middleware
│   │   ├── services/     # OCR, Whisper & AI summary adapters
│   │   ├── utils/        # Crypto & text processor
│   │   └── server.js     # Express routes & CORS config
│   ├── tests/            # API & unit tests
│   ├── uploads/          # Uploaded board images & audio (gitignored)
│   └── package.json
├── scripts/
│   └── dev.js            # Zero-dependency dual-service dev runner
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

## Installation

```powershell
cd C:\Application\Source-Code
npm run install:all
```

## Environment Configuration

Copy the example files and configure as needed:

```powershell
copy backend\.env.example backend\.env
copy frontend\.env.example frontend\.env
```

Optional external API keys in `backend/.env`:
- `OCR_SPACE_API_KEY` – automatic OCR extraction from classroom board photos.
- `OPENAI_API_KEY` – automatic Whisper speech-to-text transcription and GPT summarization.
- `JWT_SECRET` – strong random secret for JWT signing.
- `CORS_ORIGIN` – comma-separated allowed origins (defaults include `http://localhost:8081`).

## Running Both Services (Single Command)

```powershell
cd C:\Application\Source-Code
npm run dev
```

- **Backend API:** http://localhost:5000 (health check: http://localhost:5000/api/health)
- **Frontend (Web):** http://localhost:8081

Press `Ctrl+C` to stop both processes cleanly.

### Running Independently

```powershell
npm run dev:backend
npm run dev:frontend
```

## Testing

```powershell
npm test           # Run backend and frontend tests
npm run test:backend
npm run test:frontend
```

## Troubleshooting

- **"Cannot reach LectureLens backend at http://localhost:5000" / "Failed to fetch":** Make sure both services are started with `npm run dev`, and check `http://localhost:5000/api/health` in your browser.
- **Physical Android/iOS device:** Set `EXPO_PUBLIC_API_URL=http://<YOUR_PC_LAN_IP>:5000` in `frontend/.env`.

## Android APK Preparation

```powershell
cd C:\Application\Source-Code\frontend
npm install -g eas-cli
eas login
eas build -p android --profile preview
```
