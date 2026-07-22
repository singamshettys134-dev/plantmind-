# PlantMind — Industrial Knowledge Intelligence

ET AI Hackathon 2026 · Problem 8: "AI for Industrial Knowledge Intelligence: Unified Asset & Operations Brain"

PlantMind ingests heterogeneous plant documents (P&IDs, maintenance records, permits, inspection
reports, regulatory text) and turns them into one queryable, continuously-updated intelligence layer:
a RAG-powered copilot with source citations, an interactive knowledge graph, and an automated
compliance-deviation monitor.

## Stack

- **Frontend**: React (Vite) — multi-page (React Router), Framer Motion for transitions,
  `d3-force` for a real physics-based knowledge graph, Recharts for the compliance dashboard.
- **Backend**: Node.js + Express, JWT auth with role-based access control (technician / engineer / admin).
- **Data layer**: runs fully in-memory out of the box (zero setup for the demo). Mongoose models are
  included and wired to auto-connect to MongoDB Atlas the moment you set `MONGO_URI` — see
  `backend/src/config/db.js`.
- **ML**: entity extraction, document classification, and compliance-deviation checking each call out
  to a FastAPI microservice (`ML_SERVICE_URL`) first, and fall back to a heuristic implementation if
  that service isn't reachable — see `backend/src/services/mlService.js`. The app runs end-to-end
  today, and swapping in your trained models later requires zero changes to routes or frontend code.
- **LLM synthesis**: the Copilot calls the Anthropic API if `LLM_API_KEY` is set, otherwise falls back
  to an extractive synthesizer built directly from retrieved passages (still real, still cited — just
  not generatively rewritten).

## Running it locally

### Backend
```bash
cd backend
npm install
cp .env.example .env   # fill in JWT_SECRET at minimum; everything else is optional
npm run dev
```
Runs on `http://localhost:5000`. On first boot it seeds 5 realistic demo documents (permit logs,
maintenance records, inspection reports, an OISD regulation excerpt, and a near-miss report), pre-chunked,
embedded, entity-extracted, and cross-referenced into 4 compliance flags — so the app is fully populated
the moment you open it.

### Frontend
```bash
cd frontend
npm install
npm run dev
```
Runs on `http://localhost:5173` and proxies `/api/*` to the backend (see `vite.config.js`).

Open the app and click **"Try the demo"** on the landing page (logs in as the seeded demo engineer,
`demo@plantmind.ai` / `demo1234`), or register your own account.

## Project structure

```
backend/
  server.js                  Express entry point
  src/
    config/db.js              Mongo connection (optional — falls back to in-memory)
    models/index.js           Mongoose schemas (User, Document, Chunk, Entity, ComplianceFlag, QueryLog)
    data/store.js             In-memory data store (same shape as the Mongo schemas)
    middleware/auth.js        JWT + RBAC
    services/
      embeddingService.js     Deterministic embedding fallback (swap for a real embedding model)
      mlService.js            Calls FastAPI for entity extraction / classification / compliance
      llmService.js           Calls Anthropic API for copilot synthesis, extractive fallback
    routes/
      auth.js  documents.js  query.js  compliance.js  graph.js  stats.js
    seed/seed.js               Demo data

frontend/
  src/
    pages/
      Landing.jsx              Hero with a live physics-based "convergence" visualization
      Copilot.jsx               Chat interface with citation cards
      KnowledgeGraph.jsx        Interactive force-directed graph explorer
      Compliance.jsx            Verdict dashboard + ad-hoc compliance checker
      Ingestion.jsx              Drag-and-drop upload with animated pipeline stages
    components/
      ForceGraph.jsx            Reusable d3-force physics graph (used by Landing + KnowledgeGraph)
      AppShell.jsx               Sidebar navigation shell
    api/client.js                Fetch wrapper with JWT handling
    hooks/useAuth.jsx            Auth context
    styles/tokens.css             Design tokens (color, type, radius)
```

## Plugging in your trained models

Once you've fine-tuned the entity-extraction and compliance-deviation models and stood up a FastAPI
service exposing:

- `POST /extract-entities   { text, documentId } -> { entities: [{type, value, confidence}] }`
- `POST /check-compliance   { procedureExcerpt, clauseText } -> { verdict, confidence }`
- `POST /classify-document  { text } -> { type, confidence }`

...just set `ML_SERVICE_URL` in `backend/.env` and restart. The heuristic fallback stops being used
automatically — no other code changes needed.

## Design notes

Dark, control-room-inspired palette (`#090c10` void background, teal `#5eead4` signal accent for
"live intelligence," amber/critical/ok states that map directly to real system status — not
decorative color). Typography: Space Grotesk for display, Inter for body, IBM Plex Mono for data/tags/
equipment IDs. The signature element is the physics-based knowledge graph — used both as the landing
page's hero visualization (a literal, animated depiction of "scattered documents converging into one
brain") and as the actual interactive graph explorer in the app.
