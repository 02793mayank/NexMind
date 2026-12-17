<!-- readme-templates:project -->
<p align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./assets/block-party-hero-dark.svg">
  <img alt="NexMind. The name is built from bricks beside a blocky street concert, with a host on stage, an equaliser wall and a jumping crowd. 0 stars, 0 forks." src="./assets/block-party-hero-light.svg" width="100%">
</picture>
</p>

<p align="center"><b>NexMind</b></p>

<p align="center"><a href="#project-overview">Project overview</a> · <a href="#features">Features</a> · <a href="#installation">Installation</a> · <a href="#technologies-used">Technologies used</a> · <a href="#project-structure">Project structure</a> · <a href="#contributing">Contributing</a></p>

## Project overview

> **AI-powered mental wellness journaling — thoughtful responses powered by BERTopic, TF-IDF retrieval, and Llama 3.2.**

**Maintainer:** Mayank

NexMind is a private, locally-hosted mental wellness assistant. You write a journal entry — NexMind analyzes its emotional topic, retrieves the most relevant therapist-authored responses from a curated dataset, then uses a local LLM (Llama 3.2 via Ollama) to synthesize a thoughtful, context-aware reply.

**No data leaves your machine. No subscriptions. No cloud.**

## Features

| Feature | Status |
|---|---|
| Text journaling with AI response | ✅ |
| BERTopic topic classification | ✅ |
| TF-IDF + cosine similarity retrieval | ✅ |
| RAG pipeline (Llama 3.2 via Ollama) | ✅ |
| Mood analytics dashboard | ✅ |
| Dark mode | ✅ |
| Voice input / voice output | ❌ Removed |

## Installation

<p align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./assets/block-party-install-dark.svg">
  <img alt="The install steps as an obstacle course: Clone (Get the code), then Install (Get the packages), then Install (Get the packages)." src="./assets/block-party-install-light.svg" width="100%">
</picture>
</p>

### 1 — Clone & frontend setup

```bash
git clone <your-repo-url>
cd nexmind

npm install

cp .env.example .env
# .env is pre-filled with local defaults — edit only if your ports differ
```

### 2 — Python backend setup

```bash
pip install -r requirements.txt
```

### 3 — Ollama setup

```bash
# Install Ollama: https://ollama.ai
ollama pull llama3.2
```

## Technologies used

| Layer | Technology |
|---|---|
| Frontend | Next.js 14, React 18, TypeScript, Tailwind CSS, Recharts |
| UI components | Radix UI, Lucide React, Geist font |
| Backend | Python 3, Flask 3, Flask-CORS |
| Topic modeling | BERTopic (`all-MiniLM-L6-v2` embeddings) |
| Retrieval | scikit-learn TF-IDF + cosine similarity |
| LLM inference | Ollama → Llama 3.2 (local, no API key needed) |
| Databases | SQLite (`database.db`, `time_series_database.db`) |
| Dataset | [Mental Health Counseling Conversations](https://huggingface.co/datasets/Amod/mental_health_counseling_conversations) — 3 507 rows |

## Project structure

```
nexmind/
├── app/                          # Next.js App Router
│   ├── layout.tsx                # Root layout — Nav + metadata
│   ├── page.tsx                  # Home — journal input
│   ├── dashboard/page.tsx        # Mood analytics dashboard
│   ├── globals.css               # Tailwind base styles
│   └── error.tsx                 # Error boundary
│
├── components/
│   ├── Journal-input.tsx         # Main text journal + AI response
│   ├── character-prompt.tsx      # AI prompt card
│   ├── Dashboard.tsx             # Emotion dashboard component
│   ├── EmotionPieChart.tsx       # Recharts pie chart
│   ├── EmotionLineChart.tsx      # Recharts line chart
│   ├── Nav.tsx                   # Navigation bar
│   ├── logos/NexMind.tsx         # Logo component
│   └── ui/                       # Radix UI primitives
│
├── utils/
│   ├── index.ts                  # cn() utility
│   └── parseData.ts              # CSV/mood data parser
│
├── data_preprocessing/
│   ├── test_backend.py           # 🔑 Flask orchestrator (:8003)
│   ├── flask-apis/reranking.py   # 🔑 TF-IDF reranking (:5000)
│   ├── scripts/
│   │   ├── bertopic_api.py       # 🔑 BERTopic predict (:9000)
│   │   ├── BERTopic_modelling.py # (training script — run once)
│   │   └── helper_functions.py   # Ollama helpers
│   └── database/
│       ├── database.db           # Main therapist-response DB (in root)
│       └── time_series_database.db
│
├── saved_models/
│   └── user_BERT_model/          # Pre-trained BERTopic model
│
├── public/
│   └── nexmind-logo.svg          # NexMind logo
│
├── requirements.txt              # Python dependencies
├── .env.example                  # Environment variable template
└── .gitignore
```

## Contributing

1. Fork the repository.
2. Create a branch for your change.
3. Commit and push it.
4. Open a pull request that says what changed and why.

## Architecture

```
Browser (Next.js :3000)
  │
  │  POST /process  {"user_input": "..."}
  ▼
Flask Orchestrator (:8003)  ← test_backend.py
  │
  ├──▶ BERTopic API (:9000)      predict topic ID
  │     └── saved_models/user_BERT_model
  │
  ├──▶ Reranking API (:5000)     TF-IDF cosine similarity
  │     └── database.db (3 507 therapist responses)
  │
  └──▶ Ollama (:11434)           llama3.2 RAG generation
        └── prompt = user_input + topic + top-3 responses

Response → Browser
```

## Prerequisites

| Requirement | Notes |
|---|---|
| **Node.js ≥ 18** | `node -v` to check |
| **Python ≥ 3.9** | `python3 --version` |
| **Ollama** | [Install](https://ollama.ai) + `ollama pull llama3.2` |
| `pip` packages | see `requirements.txt` |

## Running the Application

You need **four terminal tabs** (plus Ollama running in the background).

```bash
# Tab 1 — Ollama (must be running first)
ollama serve

# Tab 2 — BERTopic prediction API
cd data_preprocessing/scripts
python bertopic_api.py
# → http://127.0.0.1:9000

# Tab 3 — Reranking API
cd data_preprocessing/flask-apis
python reranking.py
# → http://127.0.0.1:5000

# Tab 4 — Orchestration API
cd data_preprocessing
python test_backend.py
# → http://127.0.0.1:8003

# Tab 5 — Next.js frontend
npm run dev
# → http://localhost:3000
```

Open **http://localhost:3000** in your browser.

## Environment Variables

Copy `.env.example` to `.env`. All defaults work for local development without changes.

| Variable | Default | Purpose |
|---|---|---|
| `NEXT_PUBLIC_BACKEND_URL` | `http://127.0.0.1:8003` | Flask backend URL (frontend) |
| `ORCHESTRATOR_PORT` | `8003` | Orchestration service port |
| `RERANKING_PORT` | `5000` | Reranking service port |
| `BERTOPIC_PORT` | `9000` | BERTopic service port |
| `BERTOPIC_API_URL` | `http://127.0.0.1:9000/predict` | Used by orchestrator |
| `RERANKING_API_URL` | `http://127.0.0.1:5000/rerank` | Used by orchestrator |
| `OLLAMA_API_URL` | `http://127.0.0.1:11434/api/generate` | Ollama endpoint |
| `OLLAMA_MODEL` | `llama3.2` | Model name |
| `SQLITE_DB_PATH` | `./database.db` | Auto-detected if empty |
| `BERTOPIC_MODEL_PATH` | `./saved_models/user_BERT_model` | Auto-detected if empty |

## Testing

```bash
# TypeScript check (no compilation errors)
npm run type-check

# ESLint
npm run lint

# Production build
npm run build

# Python imports
python3 -c "import flask, flask_cors, sklearn, bertopic, pandas, requests; print('All OK')"

# BERTopic health check (while bertopic_api.py is running)
curl http://127.0.0.1:9000/health

# Reranking test
curl -X POST http://127.0.0.1:5000/rerank \
  -H "Content-Type: application/json" \
  -d '{"input_str":"I feel anxious about work","num":42,"rank":3}'

# Full pipeline test
curl -X POST http://127.0.0.1:8003/process \
  -H "Content-Type: application/json" \
  -d '{"user_input":"I have been feeling stressed about my workload recently and I am having trouble staying focused."}'
```

## Security Notes

- `.env` is Git-ignored. **Never commit it.**
- No API keys are required for core functionality (Ollama is local).
- The original `.env` contained Hume AI and ElevenLabs keys that were committed — **those keys should be considered exposed and rotated immediately** at [platform.hume.ai](https://platform.hume.ai) and [elevenlabs.io](https://elevenlabs.io).
- All AI inference runs locally — no data is sent to external services.

## Troubleshooting

| Problem | Fix |
|---|---|
| `Could not reach AI backend` | Start all Python services. Check that ports 5000, 8003, 9000 are free. |
| `Model not loaded` | Ensure `saved_models/user_BERT_model/` exists. Run `bertopic_api.py` from the repo root or set `BERTOPIC_MODEL_PATH`. |
| `ENOTFOUND registry.npmjs.org` | You are in a network-restricted environment. Run `npm install` with network access. |
| Ollama errors | Run `ollama pull llama3.2` and `ollama serve`. |
| `database.db not found` | Ensure `database.db` is in the project root (it is 11 MB, pre-populated). |

## Limitations

- **Dashboard data is sample-only** — real-time mood history from the time-series DB is not yet wired to the UI.
- **Ollama + Llama 3.2 requires ~4 GB RAM** and takes 10–30 s per response on CPU.
- **No user accounts** — all data is local per machine.
- **Single-user design** — not built for multi-tenant deployment.

## Disclaimer

NexMind is a personal project and is **not a substitute for professional mental health care**. If you are in crisis, please contact a licensed mental health professional or a crisis helpline.

<p align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./assets/block-party-encore-dark.svg">
  <img alt="The whole crowd waving goodbye. Badge unlocked: You stayed for the encore." src="./assets/block-party-encore-light.svg" width="100%">
</picture>
</p>
