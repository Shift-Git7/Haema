# Haema (해마) - Team Recruitment Service

## Project Overview

Haema is a team recruitment service for **대덕소프트웨어마이스터고등학교 (DSM High School)** students. Students can recruit team members for hackathons, contests, and competitions, and apply to other teams' recruitment posts. Built as a monorepo with separate `Backend/` and `Frontend/` directories.

**Target users**: DSM 1st-3rd year students
**Auth domain**: `dsm.hs.kr` (or subdomain `*.dsm.hs.kr`) email addresses only

## Tech Stack

| Layer | Tech |
|-------|------|
| Frontend | React 19, Vite 6, vanilla CSS, JSX |
| Backend | Node.js 22+, Express 5, `@supabase/supabase-js` |
| Database | Supabase PostgreSQL (RLS enabled) |
| Auth | Supabase Auth (email/password, confirm email OFF) |
| Email | nodemailer (SMTP), transactional outbox pattern |
| Testing | Node `--test`, supertest, PGlite |

## Directory Structure

```
/Haema
  AGENTS.md
  docs/              # SRD.md, UserFlow.md, SiteMap.md, FSD.md (Korean)
  .env.example       # Frontend root: API_BASE_URL=http://localhost:3000
  vercel.json        # Vercel Services config (backend + frontend services)
  Backend/
    package.json     # name: haema-backend, type: module, node >=22
    src/
      server.js      # Express app, exports default app; listens on config.port when run directly
      app.js         # Express app, CORS, JSON limit 32kb, error handler, all routes mounted under /api
      config.js      # dotenv, required: SUPABASE_URL, SUPABASE_ANON_KEY
      lib/
        supabase.js  # supabase (anon), createUserClient(token), createAdminClient()
        passwordPolicy.js  # 10+ chars, upper, lower, digit, !@#$%^&*
      middleware/
        requireAuth.js     # Bearer token verification via supabase.auth.getUser
      routes/
        auth.js          # POST /api/common/sign-up, POST /api/common/log-in
        board.js         # GET /api/common/board, GET /api/common/board/:id (auth required)
        profile.js       # GET/PATCH /api/common/mypage/:id, GET/PATCH /api/common/record/:id
        account.js       # DELETE /api/common/account
        host.js          # GET/POST /api/host/board, GET/PATCH/DELETE /api/host/board/:id,
                         #   GET /api/host/app/list, GET/PATCH /api/host/app/:id
        application.js   # POST/GET/DELETE /api/app/record/:boardId,
                         #   GET /api/app/record, GET /api/app/record/state/:boardId
      host/
        errors.js        # HttpError class, checkDb() SQL error mapper
        validation.js    # boardInput(), pagination(), decision(), uuid()
      email-worker.js    # sendBatch() - processes email_outbox via nodemailer
    supabase/
      migrations/
        202611240001_create_profiles.sql
        202611260001_create_boards_and_applications.sql
        202611270001_host_management.sql
    test/
      api.test.js, host-database.test.js, host-email.test.js, host.test.js
    .env             # SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, CORS_ORIGINS, SMTP_*, MAIL_FROM
    README.md        # Backend setup & API documentation
    docs/host-api.md   # Host (recruiter) API details
  Frontend/
    package.json     # name: haema, React 19, Vite
    vite.config.js   # React plugin + loadEnv + define (__API_BASE_URL__)
    index.html       # <div id="root">, src/main.jsx
    src/
      main.jsx       # React StrictMode root render
      App.jsx        # Router (pages: login/signup/board/create/mypage), all data fetching
      api.js         # API_BASE_URL (inlined via vite define), apiRequest(), mapBoard(), getApplicationStatusLabel(), localStorage helpers
      styles.css     # All styling (DM Sans + Noto Sans KR fonts)
      components/
        Header.jsx, Footer.jsx, Brand.jsx
        RecruitmentCard.jsx, RecruitmentModal.jsx, ApplyModal.jsx
        ApplicantDetailModal.jsx, AccountActionModal.jsx
      data/
        recruitments.js  # categories, categoryClassName(), formatPeople()
    public/
    dist/
```

## Database Schema

**Tables** (all RLS enabled, `anon` and `authenticated` revoked, `service_role` granted all):

1. `profiles(id uuid PK references auth.users, major text, awards text, created_at timestamptz)` — auto-created via `handle_new_user()` trigger on `auth.users` insert; RLS owner read/update only.

2. `boards(id uuid PK, owner_id uuid, event_name text, deadline date, source_url text, title text, recruiting_content text, recruitment_count integer, contact_email text, created_at, updated_at)` — service_role only. `recruitment_count` = additional members needed (excluding author).

3. `applications(id uuid PK, board_id uuid, applicant_id uuid, content text, status text default 'pending' check in pending/accepted/rejected, created_at, updated_at, unique(board_id, applicant_id))` — service_role only.

4. `email_outbox(id uuid PK, application_id uuid unique, recipient text, event_name text, status check accepted/rejected, created_at, sent_at, attempts, next_attempt_at, locked_at, lock_token, last_error text)` — service_role only. Transactional outbox for decision result emails.

**DB Functions** (security definer, `service_role` execute only):

- `update_host_board(p_owner_id uuid, p_board_id uuid, p_patch jsonb)` — locks board row, validates fields, enforces capacity >= accepted count, returns updated board.
- `decide_host_application(p_owner_id uuid, p_application_id uuid, p_status text)` — locks board+application, idempotent same-decision, final decisions can't be reversed, capacity check for accept, inserts into email_outbox.
- `claim_host_emails()` — claims up to 10 unsent emails with SKIP LOCKED for worker concurrency.

## API Reference

### Base URL
`http://localhost:3000` (backend), `http://localhost:5173` (frontend dev)

All backend routes are mounted under the `/api` prefix.

### Auth (all under `/api/common`)

| Method | Path | Body | Response | Notes |
|--------|------|------|----------|-------|
| POST | `/sign-up` | `{email, password, passwordConfirm, major?, awards?}` | 201 `{message}` | dsm.hs.kr only, password policy, no token issued |
| POST | `/log-in` | `{email, password}` | 200 `{accessToken, tokenType, expiresAt, userId}` | No refresh token |
| GET | `/mypage/:id` | — | 200 `{profile, createdBoards[], appliedBoards[]}` | Bearer token, id must match token owner |
| GET | `/record` | — | 200 `{record: {major, awards}}` | Bearer token |
| PATCH | `/record/:id` | `{major?, awards?}` | 200 `{record}` | id must match token owner |
| DELETE | `/account` | — | 204 | Bearer token, deletes Supabase Auth user |

### Board (all under `/api/common`, auth required)

| Method | Path | Query | Response |
|--------|------|-------|----------|
| GET | `/board` | `?limit=1..100&offset=0..100000` | 200 `{items[], pagination}` |
| GET | `/board/:id` | — | 200 `{board}` |

### Host / Recruiter (all under `/api/host`, auth required, service-role DB)

| Method | Path | Body | Response |
|--------|------|------|----------|
| GET | `/board` | `?limit&offset` | 200 `{items[], pagination}` |
| POST | `/board` | 7 required fields | 201 `{board}`, `Location` header |
| GET | `/board/:id` | — | 200 `{board}` |
| PATCH | `/board/:id` | partial fields | 200 `{board}` |
| DELETE | `/board/:id` | — | 204 |
| GET | `/app/list` | `?boardId&limit&offset` | 200 `{items[], pagination}` |
| GET | `/app/:id` | — | 200 `{application}` |
| PATCH | `/app/:id` | `{status: 'accepted'\|'rejected'}` | 200 `{application}` |

Board fields: `eventName`(1-200), `deadline`(YYYY-MM-DD), `sourceUrl`(HTTP(S), max 2048), `title`(1-200), `recruitingContent`(1-10000), `recruitmentCount`(1-100), `contactEmail`(max 254).

### Applicant (all under `/api/app`, auth required)

| Method | Path | Body | Response |
|--------|------|------|----------|
| POST | `/record/:boardId` | `{content}` | 201 `{application}` |
| GET | `/record` | — | 200 `{applications[]}` |
| GET | `/record/state/:boardId` | — | 200 `{status, statusLabel}` |
| DELETE | `/record/:boardId` | — | 204 |

### Application statuses
`pending` = 검토 중, `accepted` = 합격, `rejected` = 탈락. Decisions are final (cannot reverse or return to pending).

## Frontend Pages & State

Pages managed in `App.jsx` via `page` state: `login`, `signup`, `board`, `create`, `mypage`.

Auth state persisted in `localStorage`:
- `haema-access-token` — access token
- `haema-user-id` — Supabase user UUID
- `haema-account-email` — email (UI display only, not returned by API)

Key data flow:
1. On login, fetches `/api/common/board`, `/api/common/mypage/:id`, `/api/common/record`
2. For owned boards, fetches `/api/host/app/list?boardId=` for each to get received applications
3. `mapBoard()` in `api.js` converts snake_case board to camelCase UI fields (`organizer` = eventName, `people` = recruitmentCount, `contact` = contactEmail)
4. Application decisions via `PATCH /api/host/app/:id` with `{status}`

## Environment Variables

**Backend `.env`** (required):
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (server-only, never to frontend)
- `CORS_ORIGINS` (default `http://localhost:5173`)
- `PORT` (default 3000)
- SMTP (for email worker): `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`

**Frontend `.env`** (not committed; set in Vercel dashboard for production):
- `API_BASE_URL` (default `http://localhost:3000`) — backend origin, inlined at build time via vite `define`

## Scripts

**Backend** (`cd Backend`):
- `npm run dev` — `node --watch src/server.js`
- `npm start` — `node src/server.js`
- `npm test` — `node --test`
- `npm run worker` — email worker (processes up to 10 emails, schedule via cron every minute)

**Frontend** (`cd Frontend`):
- `npm run dev` — `vite`
- `npm run build` — `vite build`
- `npm run preview` — `vite preview`

## Setup Steps

1. Create a Supabase project.
2. Set `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` in `Backend/.env`.
3. In Supabase Authentication: enable email signups, turn OFF "Confirm email".
4. Run all 3 migration SQL files in `supabase/migrations/` in timestamp order.
5. Configure SMTP in `.env` if you want decision result emails.
6. Backend: `npm install && npm run dev`
7. Frontend: `npm install && npm run dev`

## Deployment (Vercel)

Two standalone Vercel projects:

- **Frontend project** (`haema-frontend`): connects to repo root, build command `npm install && npm run build` in `Frontend/`. Set `API_BASE_URL` env var to the backend production URL.
- **Backend project** (`haemabackend`): connects to repo root, build command `npm install` in `Backend/`. Set `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `CORS_ORIGINS` (frontend production URL).

## Key Constraints & Rules

- Only `dsm.hs.kr` email addresses can sign up.
- Password: 10+ chars, must contain uppercase, lowercase, digit, and one of `!@#$%^&*`.
- No refresh token; user must log in again after access token expiry.
- No public profiles; RLS limits reads/updates to authenticated owner.
- Contact email in a board is separate from the signup email.
- Recruiter cannot apply to their own board.
- Application decisions (accept/reject) are final and idempotent.
- Capacity enforced: cannot accept more applications than `recruitment_count`.
- Email worker must be run separately (`npm run worker`); API does not send emails automatically.
- Do not expose `SUPABASE_SERVICE_ROLE_KEY` to the frontend.

## Documentation

- `docs/SRD.md` — Service Requirements Definition (Korean)
- `docs/UserFlow.md` — Recruiter and Applicant user flows (Korean)
- `docs/SiteMap.md` — Site map (Korean)
- `docs/FSD.md` — Feature list (Korean)
- `Backend/README.md` — Backend setup and API docs
- `Backend/docs/host-api.md` — Host API details
