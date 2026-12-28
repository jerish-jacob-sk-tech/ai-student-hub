# AI Student Hub

An AI-powered student study hub built with React + Vite + Tailwind CSS (Netlify), Python + FastAPI (Vercel), Supabase (PostgreSQL, Auth, Storage, `pgvector`), and the Google Gemini API for RAG-based question answering.

## Project Structure

```text
std-1/
├── backend/                 # Python + FastAPI REST API (Vercel)
│   ├── app/
│   │   ├── core/config.py   # Pydantic environment settings
│   │   └── main.py          # FastAPI app, CORS, /health endpoint
│   ├── tests/
│   │   └── test_health.py   # Stage 1 health & CORS tests
│   ├── .env.example
│   ├── requirements.txt
│   └── vercel.json
├── frontend/                # React + Vite + Tailwind CSS (Netlify)
│   ├── src/
│   │   ├── lib/api.js       # Backend API client
│   │   ├── App.jsx          # Stage 1 UI & live health check
│   │   ├── index.css        # Tailwind CSS v4 entry
│   │   └── main.jsx
│   ├── .env.example
│   ├── netlify.toml
│   ├── package.json
│   └── vite.config.js
└── README.md
```

## Staged Build Plan

- **Stage 1 (Current):** Project scaffolding, environment variable templates, CORS setup, Vercel/Netlify deployment configs, and `/health` endpoint verification.
- **Stage 2:** Supabase configuration (PostgreSQL schema, `pgvector` extension, RLS policies, Auth, and Storage bucket) + FastAPI Supabase client & auth verification.
- **Stage 3:** Study material upload, text extraction/chunking, Gemini embeddings, and `pgvector` storage.
- **Stage 4:** RAG question-answering endpoint with Google Gemini + full frontend workspace UI.

## Stage 1 Local Setup

### 1. Backend (FastAPI)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
uvicorn app.main:app --reload --port 8000
```

Run backend tests:

```powershell
pytest
```

### 2. Frontend (React + Vite + Tailwind CSS)

```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```

Build for production:

```powershell
npm run build
```

## Deployment Notes

- **Backend (Vercel):** Set the Vercel project Root Directory to `backend`, add `CORS_ORIGINS` (including your Netlify URL), and configure `SUPABASE_*` and `GEMINI_API_KEY` environment variables.
- **Frontend (Netlify):** Set the Netlify Base Directory to `frontend`, build command `npm run build`, publish directory `dist`, and configure `VITE_API_BASE_URL` to point to your Vercel backend URL.
