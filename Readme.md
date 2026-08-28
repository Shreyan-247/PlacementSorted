# PlacementSorted

An AI-powered career preparation platform built as a microservices system. It analyzes resumes against job descriptions, runs live AI-driven mock interviews with a real code editor, generates personalized learning roadmaps, and manages subscriptions/credits — all behind a single API gateway.

> Note: this project was built as a learning exercise following a tutorial-based architecture, then extended and deployed independently to AWS.

---

## Features

- **AI Resume Analyzer** — Upload a resume + job description and get a structured ATS score, skill-gap breakdown, and role recommendations (Groq-hosted LLM).
- **Live AI Mock Interviews** — A LangGraph multi-agent pipeline (interview → feedback → summary agents) conducts and scores technical/HR interviews in real time, with an in-browser Monaco code editor for coding rounds.
- **Personalized Roadmaps** — A second LangGraph pipeline (roadmap → resource agents) turns a target role/skill gap into a structured learning roadmap, enriched with official docs and matched YouTube tutorials (YouTube Data API v3).
- **Resume Builder** — Drag-and-drop resume builder with PDF export.
- **Billing & Credits** — Razorpay-based subscription/coin system for gating interview sessions.
- **Session-based Auth** — Firebase authentication on the frontend, backed by Redis-stored server-side sessions (not JWTs) for revocable login state.

---

## Architecture

The backend is split into an API gateway and five independent microservices, each with its own database connection and `.env` config, containerized separately and deployed on AWS ECS.

```
                              ┌─────────────┐
                    Client →  │   Gateway   │  (Express + express-http-proxy)
                              │  :8000      │  - CORS, cookie parsing
                              └──────┬──────┘  - Redis session check (isAuth)
                                     │            → injects x-user-id header
        ┌───────────┬────────────────┼────────────────┬───────────────┐
        │            │                │                │               │
   ┌────▼────┐  ┌────▼──────┐  ┌──────▼─────┐  ┌───────▼──────┐  ┌─────▼──────┐
   │  Auth   │  │ Interview │  │   Resume   │  │   Roadmap    │  │  Billing   │
   │ :8001   │  │  :8002    │  │   :8003    │  │    :8004     │  │   :8005    │
   └────┬────┘  └─────┬─────┘  └──────┬─────┘  └───────┬──────┘  └─────┬──────┘
        │             │               │                │               │
        │        LangGraph:      Groq (resume       LangGraph:      Razorpay
        │      interview→        parsing/ATS      roadmap→resource   orders +
        │      feedback→          scoring)          (Groq + YT       webhooks
        │      summary                               Data API)
        │
   MongoDB (users) · Redis (sessions, shared across all services)
```

**Deployment:** Docker images are built per-service, pushed to AWS ECR, and run as separate ECS tasks inside a VPC, sitting behind an Application Load Balancer with target-group routing.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Redux Toolkit, React Router, Tailwind CSS, Monaco Editor, Firebase Auth |
| Gateway | Node.js, Express, express-http-proxy, cookie-parser, CORS |
| Services | Node.js, Express, Mongoose (MongoDB) |
| AI / Agents | LangChain, LangGraph, Groq (`llama-3.3-70b-versatile`) |
| Caching / Sessions | Redis (ioredis) |
| Payments | Razorpay |
| External APIs | YouTube Data API v3 |
| Infra | Docker, AWS ECR, AWS ECS, AWS ALB, AWS VPC |

---

## Repository Structure

```
fresherAI/
├── backend/
│   ├── docker-compose.yml        # local Redis for dev
│   ├── gateway/                  # API gateway (routing + auth check)
│   ├── shared/
│   │   └── redis/redis.js        # shared ioredis client (imported per-service)
│   └── services/
│       ├── auth-service/         # Firebase verification, sessions, coin balance
│       ├── interview-service/    # LangGraph interview pipeline
│       ├── resume-service/       # Resume/JD analysis via Groq
│       ├── roadmap-service/      # LangGraph roadmap pipeline
│       └── billing-service/      # Razorpay orders + webhook verification
└── frontend/
    └── src/
        ├── pages/                # Home, Dashboard, InterviewStart, InterviewPage,
        │                         # InterviewReport, Roadmap, ResumeBuilder, Scorer, Pricing
        ├── redux/
        └── api/
```

---

## Getting Started

### Prerequisites
- Node.js 18+
- Docker (for local Redis) or a running Redis instance
- MongoDB (local or Atlas/CockroachDB-compatible URI)
- API keys: Groq, YouTube Data API v3, Razorpay, Firebase project config

### 1. Clone and install
```bash
git clone https://github.com/Shreyan-247/PlacementSorted.git
cd PlacementSorted

# install each service
cd backend/gateway && npm install
cd ../services/auth-service && npm install
cd ../interview-service && npm install
cd ../resume-service && npm install
cd ../roadmap-service && npm install
cd ../billing-service && npm install

# install frontend
cd ../../../frontend && npm install
```

### 2. Start Redis locally
```bash
cd backend
docker-compose up -d
```

### 3. Configure environment variables
Each service has its own `.env` — set at minimum:

**gateway/.env**
```
PORT=8000
AUTH_SERVICE_URL=http://localhost:8001
INTERVIEW_SERVICE_URL=http://localhost:8002
RESUME_SERVICE_URL=http://localhost:8003
ROADMAP_SERVICE_URL=http://localhost:8004
BILLING_SERVICE_URL=http://localhost:8005
REDIS_URL=redis://localhost:6379
```

**each service's `.env`** (auth, interview, resume, roadmap)
```
PORT=800X
MONGODB_URL=<your MongoDB/CockroachDB URI>
REDIS_URL=redis://localhost:6379
GROQ_API_KEY=<your Groq API key>       # interview, resume, roadmap only
YOUTUBE_API_KEY=<your YouTube API key>  # roadmap only
```

**billing-service/.env**
```
PORT=8005
MONGODB_URL=<your MongoDB URI>
RAZORPAY_KEY_ID=<your Razorpay key>
RAZORPAY_KEY_SECRET=<your Razorpay secret>
```

**frontend/.env**
```
VITE_API_BASE_URL=http://localhost:8000
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
# ...remaining Firebase config
```

### 4. Run everything
```bash
# from each service directory
npm run dev

# from frontend/
npm run dev
```

The gateway runs on `:8000` and routes to each service; the frontend runs on Vite's default port and talks to the gateway only.

---

## API Overview

All routes are exposed through the gateway and prefixed accordingly:

| Prefix | Service | Notes |
|---|---|---|
| `/api/auth` | auth-service | login, logout, add-coins, use-interview-coins |
| `/api/interview` | interview-service | start/continue interview, get report |
| `/api/resume` | resume-service | analyze resume vs. job description |
| `/api/roadmap` | roadmap-service | generate learning roadmap |
| `/api/billing` | billing-service | create Razorpay order, verify payment |

Authenticated routes are gated at the gateway via `isAuth` middleware, which validates the session cookie against Redis and forwards the resolved user as an `x-user-id` header to downstream services.

---

## Known Limitations

This is an actively evolving learning project. A few things intentionally left as-is / worth knowing if extending it:

- Downstream services trust the `x-user-id` header from the gateway rather than independently re-verifying identity — fine as long as services aren't reachable outside the gateway's network path.
- Coin crediting after a successful payment is currently triggered from the frontend rather than chained server-side inside the billing webhook — a hardening candidate for production use.
- No JWTs are used anywhere; auth is Firebase ID-token verification + Redis-backed session cookies.

---

## License

MIT