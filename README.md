# AURA AI — Personal Health Companion

An AI health assistant with persistent memory, specialised agents, deterministic
health calculators, voice input/output and RAG knowledge retrieval.

---
## Live Demo

- **Frontend:** https://aura-ai-coach.vercel.app
- **Backend API:** https://aura-ai-coach-m720.onrender.com

---
## Architecture

```
Browser (Next.js 16 / React 19 / TypeScript)
   │  Web Speech API  →  speech-to-text (in-browser)
   │  fetch           →  REST
   ▼
FastAPI  (backend/main.py, port 8000)
   │
   ├── POST /chat ──► router_agent.route_detailed()
   │                    │
   │                    ├─ 1. Memory cascade      (regex capture + recall)
   │                    ├─ 2. Health calculators  (BMI / calories / protein)
   │                    ├─ 3. Progress tracker
   │                    ├─ 4. RAG retrieval       (ChromaDB + MiniLM, optional)
   │                    └─ 5. Agent dispatch      (Gemini 2.5 Flash)
   │                          🥗 Diet · 🏋️ Fitness · 🩺 Health · 🧘 Life Coach
   │
   ├── GET/POST /profile, GET /metrics, GET/DELETE /history, GET /workouts
   ├── POST /speak ──► Edge TTS (en-US-JennyNeural)
   └── GET /status ──► subsystem health (Gemini, RAG, TTS)
```

**Key design point:** steps 1–3 are deterministic and never call the LLM, so
memory recall and health numbers are exact, instant and free. Only genuinely
open-ended questions reach Gemini.

### Storage

Flat JSON, no database server required:

| File | Contents |
|---|---|
| `backend/data/users/user_profile.json` | name, age, weight, height, goal, diet type, activity level |
| `backend/data/users/progress.json` | workouts completed |
| `backend/data/conversations/chat_history.json` | full transcript (role, message, timestamp, agent) |
| `backend/database/chroma_db/` | RAG vector index built from `knowledge_base/` |

---

## Running it

### Backend

```bash
cd backend
cp .env.example .env          # then add your Gemini API key
pip install -r requirements.txt
uvicorn main:app --reload     # http://127.0.0.1:8000  (docs at /docs)
```

Must be run **from the `backend/` directory** — the JSON and Chroma paths are
relative to it.

### Frontend

```bash
cd frontend
npm install
npm run dev                   # http://localhost:3000
```

The API base URL defaults to `http://127.0.0.1:8000` and can be overridden with
`NEXT_PUBLIC_API_URL`.

### RAG index (optional)

```bash
cd backend
python load_knowledge.py      # indexes knowledge_base/**/*.txt
```

RAG is **optional at runtime**. If `torch` / `chromadb` cannot load, the API
still starts and every other feature works — retrieval simply returns no
context and `GET /status` reports `rag.available: false`.

> On Windows, `torch` and `chromadb` need the Microsoft VC++ Redistributable
> (<https://aka.ms/vs/17/release/vc_redist.x64.exe>). Without it, RAG stays
> disabled but the app is fully usable.

---

## Resilience

Every external dependency degrades instead of crashing:

| Failure | Behaviour |
|---|---|
| Backend down | UI shows an offline banner and a red connection dot |
| Gemini unreachable | Friendly message; memory, profile and calculators still answer |
| RAG unavailable | Agents answer without knowledge-base context |
| TTS failure | Text reply still shown, banner explains |
| Mic blocked / unsupported | Explains how to fix; typing still works |
| Empty message | Rejected client-side and server-side |
| Invalid profile value | Range-checked with a specific message |
