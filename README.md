# Maya — AI Companion

Maya is a full-stack AI companion app featuring real-time streaming chat, voice interaction, image understanding, document RAG (Document Hub), long-term memory, and shared/group conversations across web and mobile (Android/iOS via Capacitor).

**Live Web App:** https://maya-companian.vercel.app

---

## Features

- **Streaming AI Chat:** Real-time Server-Sent Events (SSE) chat powered by Groq with automatic deprecated-model mapping and multi-model failover (`openai/gpt-oss-120b` / `openai/gpt-oss-20b`).
- **Voice Mode & Audio:** Speech-to-text (`whisper-large-v3-turbo`) and text-to-speech (`canopylabs/orpheus-v1-english`) for hands-free conversations.
- **Vision & File Analysis:** Upload or `@`-mention images and files inside chat for analysis.
- **Document Hub (RAG):** Upload PDFs, Word docs, spreadsheets, text, and code files indexed into ChromaDB for context-aware answers.
- **Long-Term Memory:** Extracts and stores key facts/preferences in ChromaDB across conversations, with a built-in Memory manager to view, delete, or clear memories.
- **Shared & Group Chats:** Share conversations via link, clone shared chats, or collaborate in synced group chat rooms with Android App Link deep linking.
- **Spotlight Search:** Quickly search conversations with `Cmd/Ctrl + K`.
- **Fast, Persistent Login:** Single round-trip login (`/api/auth/login` returns token + user profile), instant chat composer on launch, cached session list, lazy ChromaDB initialization, and background session cleanup/auto-titling.

---

## Tech Stack

- **Frontend:** React 18, Vite 5, Tailwind CSS, Axios, Lucide React
- **Mobile:** Capacitor 8 (Android & iOS)
- **Backend:** FastAPI, SQLAlchemy (async) + `asyncpg`, PostgreSQL (Supabase), Pydantic Settings, JWT + `bcrypt`
- **AI & Memory:** Groq API (LLM, Whisper STT, Orpheus TTS, Vision), ChromaDB, Hugging Face Inference API (or local `sentence-transformers`) for embeddings

---

## Project Structure

```text
chatbot/
├── backend/
│   ├── app/
│   │   ├── ai/prompts/        # System & companion persona prompts
│   │   ├── routes/            # auth, chat, memory, upload, vision, voice
│   │   ├── services/          # llm, memory, vector, embedding, pdf, speech, vision
│   │   ├── utils/             # security (JWT/bcrypt) & file helpers
│   │   ├── config.py          # Pydantic settings & DATABASE_URL normalization
│   │   ├── database.py        # Async SQLAlchemy engine & session factory
│   │   ├── main.py            # FastAPI app, CORS, lifespan, /health
│   │   ├── models.py          # ORM models
│   │   └── schemas.py         # Request/response schemas
│   └── requirements.txt
└── frontend/
    ├── android/               # Capacitor Android project
    ├── ios/                   # Capacitor iOS project
    ├── public/                # Static assets & .well-known/assetlinks.json
    ├── src/
    │   ├── components/        # ChatWindow, Sidebar, DocumentHub, VoiceMode, etc.
    │   ├── context/           # AuthContext, ChatContext
    │   ├── pages/             # Auth (Sign In / Sign Up)
    │   └── App.jsx
    ├── capacitor.config.json  # Points to live Vercel URL for OTA frontend updates
    ├── vercel.json            # SPA rewrite config
    └── vite.config.js         # Local dev server & /api proxy
```

---

## Getting Started (Local Development)

### Prerequisites

- Python 3.10+
- Node.js 18+
- A PostgreSQL database (e.g., Supabase)
- A [Groq API key](https://console.groq.com/)

### 1. Backend Setup

```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

Create `backend/.env`:

```env
ENV=development
PORT=8000
DEBUG=true

# PostgreSQL / Supabase connection URL (automatically converted to postgresql+asyncpg://)
DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/postgres

# JWT
JWT_SECRET_KEY=replace-with-a-strong-random-hex-secret
JWT_ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=525600

# Groq LLM
GROQ_API_KEY=your_groq_api_key
PRIMARY_LLM=openai/gpt-oss-120b
BACKUP_LLM=openai/gpt-oss-20b

# Embeddings ("api" for Hugging Face Inference API, or "local" for sentence-transformers)
EMBEDDING_MODE=api
HF_API_TOKEN=your_huggingface_token
CHROMA_DB_PATH=./app/vector_db/chroma_db
UPLOAD_DIR=./app/uploads

# Allowed production frontend origin(s), comma-separated
FRONTEND_URL=https://maya-companian.vercel.app
```

Run the backend:

```bash
uvicorn app.main:app --reload --port 8000
```

Health check: `GET http://127.0.0.1:8000/health`

### 2. Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

Vite runs on `http://localhost:5173` and proxies `/api` requests to `http://127.0.0.1:8000` (configured in `frontend/vite.config.js`).

For production builds, set `VITE_API_URL` in your hosting provider (e.g., Vercel) to your deployed backend URL:

```env
VITE_API_URL=https://your-backend-domain.com
```

---

## API Overview

| Group | Method | Endpoint | Description |
| :--- | :--- | :--- | :--- |
| System | `GET` | `/health` | Operational status and active primary model |
| Auth | `POST` | `/api/auth/signup` | Register a new account |
| Auth | `POST` | `/api/auth/login` | Authenticate and return JWT + user profile |
| Auth | `GET` | `/api/auth/me` | Fetch current authenticated user |
| Chat | `GET` | `/api/chat/sessions` | List user & joined sessions |
| Chat | `POST` | `/api/chat/sessions` | Create a new chat session |
| Chat | `PUT` | `/api/chat/sessions/{session_id}` | Rename a session |
| Chat | `DELETE` | `/api/chat/sessions/{session_id}` | Delete or leave a session |
| Chat | `GET` | `/api/chat/sessions/{session_id}/messages` | Fetch session message history |
| Chat | `POST` | `/api/chat/sessions/{session_id}/send` | Send message and stream AI reply (SSE) |
| Chat | `PUT` | `/api/chat/messages/{message_id}` | Edit a message |
| Chat | `DELETE` | `/api/chat/messages/{message_id}` | Delete a message |
| Chat | `POST` | `/api/chat/messages/{message_id}/regenerate` | Regenerate AI reply (SSE) |
| Share | `GET` | `/api/chat/shared/{session_id}` | View a shared conversation |
| Share | `POST` | `/api/chat/shared/{session_id}/send` | Send a message in a shared session |
| Share | `POST` | `/api/chat/sessions/clone/{shared_session_id}` | Clone a shared session |
| Share | `POST` | `/api/chat/sessions/join/{shared_session_id}` | Join a synced group/shared session |
| Documents | `POST` | `/api/upload/pdf` | Upload & index a document into ChromaDB |
| Documents | `POST` | `/api/upload/image` | Upload & analyze an image |
| Documents | `GET` | `/api/upload/documents` | List uploaded documents |
| Documents | `DELETE` | `/api/upload/documents/{doc_id}` | Delete a document |
| Vision | `POST` | `/api/vision/analyze` | Analyze an uploaded image or file |
| Memory | `GET` | `/api/memory` | List stored long-term memories |
| Memory | `DELETE` | `/api/memory/items/{memory_id}` | Delete a single memory |
| Memory | `DELETE` | `/api/memory/clear` | Clear all memories for the user |
| Voice | `POST` | `/api/voice/transcribe` | Transcribe audio to text |
| Voice | `POST` | `/api/voice/speak` | Synthesize speech audio from text |

---

## Android Release Build (Command Line)

`frontend/capacitor.config.json` is configured with `server.url` pointing to `https://maya-companian.vercel.app`, so frontend deployments update automatically in the installed APK without rebuilding.

To build a new signed APK locally (for native changes, plugins, or updated fallback assets):

1. Ensure your keystore (`frontend/android/app/release.jks`) and `frontend/android/app/keystore.properties` exist locally (both are gitignored):

```properties
storeFile=release.jks
storePassword=your_store_password
keyAlias=your_key_alias
keyPassword=your_key_password
```

*(Alternatively, provide `KEYSTORE_FILE`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, and `KEY_PASSWORD` as environment variables.)*

2. Build the frontend, sync Capacitor, and assemble the release APK:

```bash
cd frontend
npm run build
npx cap sync
cd android
JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home" ./gradlew assembleRelease
```

The signed APK is generated at:

```text
frontend/android/app/build/outputs/apk/release/app-release.apk
```

---

## Security & Privacy Notes

- Keep `.env`, `*.jks`, `*.keystore`, `keystore.properties`, `*.apk`, uploaded files (`backend/app/uploads/`, `backend/static/uploads/`), and vector stores (`backend/app/vector_db/`) out of Git — all are listed in `.gitignore`.
- Never commit API keys, database URLs, or signing passwords.
