# PickUp AI

**AI companion for people juggling multiple projects.**

> *"Where did I leave off, what did my teammates finish, and what should I do next?"*

[![CI](https://github.com/YOUR_ORG/pickup-ai/actions/workflows/ci.yml/badge.svg)](https://github.com/YOUR_ORG/pickup-ai/actions)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

---

## Features

- **Portfolio Dashboard** — See all your projects, missed updates, blocked tasks, and what needs attention
- **Project Timeline** — Shared feed of tasks, notes, decisions, and GitHub activity with timestamps and attribution
- **Personalized Catch-up** — Per-person, per-project tracking of what you've seen. Click "Catch me up" to see what changed, who did it, and your suggested next step
- **GitHub Sync** — Import commits, PRs, and issues with dedup-safe retries. Distinguishes pushed work, open/merged/closed PRs, and open/closed issues. Supports manual trigger and automatic background sync via cron
- **AI Chat with Citations** — Ask "Am I still blocked?" and get answers grounded in evidence with clickable source links
- **Handoff Briefs** — Generate a structured brief for a teammate joining the project: goal, recent work, key decisions, open tasks, and team
- **Decision History** — Record why an approach was chosen. Ask the AI what changed since
- **Quick Updates** — Save chat messages as shared timeline updates (e.g., "I tested sign-in and it passed")
- **Demo Mode** — Runs fully offline without GitHub or AI API keys

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     Next.js App (TypeScript)                │
│  ┌──────────┐  ┌──────────────┐  ┌────────────────────┐    │
│  │ Dashboard │  │   Project    │  │    AI Chat Panel    │    │
│  │   (SSR)   │  │  Workspace   │  │  + Catch-up Button  │    │
│  └──────────┘  └──────────────┘  └────────────────────┘    │
│         │              │                   │                │
│  ┌──────┴──────────────┴───────────────────┴──────────┐    │
│  │                 API Routes (/api/*)                  │    │
│  │  projects · timeline · catchup · chat · handoff     │    │
│  │  decisions · tasks · sync · members · auth · cron   │    │
│  └──────┬──────────────┬───────────────────┬──────────┘    │
│         │              │                   │                │
│  ┌──────┴────┐  ┌──────┴──────┐  ┌────────┴───────────┐   │
│  │  Prisma   │  │  AI Module  │  │   GitHub Sync       │   │
│  │  (ORM)    │  │  (Demo/LLM) │  │   (Octokit/Demo)    │   │
│  └──────┬────┘  └─────────────┘  └────────────────────┘   │
│         │                                                   │
│  ┌──────┴──────┐  ┌──────────────┐  ┌──────────────────┐  │
│  │ Rate Limit  │  │  Validation  │  │  Security Headers │  │
│  │ (in-memory) │  │  + Sanitize  │  │  (Middleware)      │  │
│  └─────────────┘  └──────────────┘  └──────────────────┘  │
│         │                                                   │
└─────────┼───────────────────────────────────────────────────┘
          │
   ┌──────┴──────┐
   │ PostgreSQL  │
   │ + pgvector  │
   └─────────────┘
```

## Quick Start

### Prerequisites

- **Node.js** >= 18
- **PostgreSQL** >= 15 (or use Docker)

### Option 1: Docker Compose (recommended)

```bash
git clone https://github.com/YOUR_ORG/pickup-ai.git
cd pickup-ai
docker-compose up -d
# App runs at http://localhost:3000
```

### Option 2: Local Development

```bash
# 1. Clone and install
git clone https://github.com/YOUR_ORG/pickup-ai.git
cd pickup-ai
npm install

# 2. Start PostgreSQL (choose one):
# a) Via Docker:
docker run -d --name pickup-db -e POSTGRES_USER=pickup -e POSTGRES_PASSWORD=pickup -e POSTGRES_DB=pickup_ai -p 5432:5432 postgres:16
# b) Via Homebrew:
brew install postgresql@16 && brew services start postgresql@16
createuser pickup -s && createdb pickup_ai -O pickup

# 3. Configure environment
cp .env.example .env
# Edit .env if needed (defaults work for demo mode)

# 4. Set up database and seed demo data
npx prisma generate
npx prisma db push
npx tsx prisma/seed.ts

# 5. Start the dev server
npm run dev
# Open http://localhost:3000
```

### Demo Accounts

| User | Email | Role |
|------|-------|------|
| **Alex Chen** | `alex@demo.com` | Developer returning after a week — sees missed updates |
| **Jordan Lee** | `jordan@demo.com` | Teammate who merged the API fix — fully caught up |
| **Sam Rivera** | `sam@demo.com` | New teammate joining — can generate handoff brief |

**Password for all:** `password123`

## Demo Walkthrough

### The Flagship Scenario

1. **Sign in as Alex Chen** (`alex@demo.com` / `password123`)
2. **Dashboard** shows "Auth Service" with missed updates and a blocked task
3. **Click "Auth Service"** to open the project workspace
4. **Click "Catch me up"** to see that Jordan merged the API fix (PR #43), the token endpoint is on staging, and the sign-in test is still open
5. **Click the PR link** to go to the GitHub source
6. **Ask "Am I still blocked?"** to get an AI answer grounded in evidence
7. **Click "Mark caught up"** to advance your position
8. **Sign out, sign in as Sam Rivera** to see Auth Service
9. **Click "Handoff" tab** to see the full project brief with goal, recent work, decisions, open tasks, and team

### Key Features to Try

- **Timeline tab** — scroll through all events with source links
- **Tasks tab** — see blocked/open/done tasks with assignees
- **Decisions tab** — record a decision and see the history
- **Chat** — ask "What changed?", "Why PKCE?", "Who fixed the API?"
- **Save button** — save a chat message as a team update
- **Sync GitHub** — trigger GitHub sync (uses demo data in demo mode)

## Configuration

### LLM Provider

Set `DEMO_MODE=false` and configure an OpenAI-compatible API:

```env
DEMO_MODE=false
LLM_API_KEY=sk-...
LLM_MODEL=gpt-4o-mini
LLM_BASE_URL=  # Optional, for Ollama or other providers
```

### GitHub Integration

For real GitHub sync:

```env
DEMO_MODE=false
GITHUB_TOKEN=ghp_...
```

### Automatic Background Sync

PickUp AI supports automatic GitHub sync via a cron endpoint:

```bash
# Set a cron secret in .env
CRON_SECRET=your-secret-here

# Call the endpoint every 15 minutes (e.g., from a cron job, Vercel cron, or external scheduler)
curl -H "Authorization: Bearer your-secret-here" http://localhost:3000/api/cron/sync
```

In demo mode, the cron endpoint works without authentication for easy testing.

## Security

PickUp AI includes several security layers:

- **Rate limiting** — Login (10/min per email), chat (20/min per user), sync (5/min per project), invitations (10/min per user)
- **Input validation and sanitization** — All user input is validated for type, length, and format. HTML tags and script injection attempts are stripped server-side
- **Security headers** — CSP, HSTS, X-Frame-Options (DENY), X-Content-Type-Options, Referrer-Policy, Permissions-Policy via middleware
- **Authentication** — NextAuth with JWT strategy, bcrypt password hashing, server-side session validation on every API route
- **Authorization** — Project membership checked on every project-scoped API call. Owners-only actions (invitations) enforced server-side
- **SQL injection** — Prisma ORM parameterizes all queries
- **Safe error responses** — 500 errors in production never leak internal details
- **CSRF** — Mitigated by SameSite cookies (NextAuth default) and JSON-only API endpoints

## Testing

```bash
# Type checking
npx tsc --noEmit

# Lint
npm run lint

# RAG evaluation (outdated info, conflicts, missing evidence)
npx tsx src/lib/__tests__/rag-eval.ts

# Unit tests
npm test
```

## Project Structure

```
src/
├── app/
│   ├── api/
│   │   ├── auth/[...nextauth]/   # NextAuth endpoints
│   │   ├── cron/sync/            # Background GitHub sync (cron)
│   │   └── projects/
│   │       ├── route.ts          # List projects
│   │       └── [id]/
│   │           ├── timeline/     # Timeline CRUD
│   │           ├── catchup/      # Catch-up summary + mark read
│   │           ├── chat/         # AI chat with RAG
│   │           ├── handoff/      # Handoff brief generation
│   │           ├── decisions/    # Decision history
│   │           ├── tasks/        # Task management
│   │           ├── sync/         # GitHub sync trigger
│   │           └── members/      # Team management
│   ├── login/                    # Login page
│   ├── project/[id]/             # Project workspace
│   └── page.tsx                  # Dashboard
├── components/
│   ├── Dashboard.tsx             # Portfolio dashboard
│   └── Providers.tsx             # NextAuth provider
├── lib/
│   ├── ai.ts                     # LLM + demo mode AI
│   ├── auth.ts                   # NextAuth config
│   ├── github.ts                 # GitHub sync engine
│   ├── prisma.ts                 # Prisma client singleton
│   ├── rate-limit.ts             # In-memory rate limiter
│   ├── session.ts                # Auth helpers
│   ├── utils.ts                  # Formatting utilities
│   ├── validate.ts               # Input validation + sanitization
│   └── __tests__/rag-eval.ts     # RAG evaluation suite
├── middleware.ts                  # Security headers
├── types/
│   └── index.ts                  # TypeScript types
prisma/
├── schema.prisma                 # Database schema
└── seed.ts                       # Demo data seeder
```

## License

MIT — see [LICENSE](LICENSE).
