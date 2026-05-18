# Discord Issue Tracker Project Structure

## Completed in this v1

- Next.js App Router app with TypeScript, Tailwind CSS, server actions, and Prisma.
- Internal login with signed HTTP-only session cookie and database-backed team members.
- Manual Discord issue capture from a permanent Discord URL plus optional raw pasted Discord text.
- Notion Bug Tracker import preview for rows where Platform includes `Server` or `Plushie`, with date/discharged filters and per-row buttons that create normal issues.
- AI suggestions are generated remotely by the Codex automation: the app claims a production ticket plus KB context, and the automation writes the generated suggestion back.
- Triage lane splitting is wired into issues: support can classify a ticket, run the cheap KB lane, ask for missing identifiers, deport app-owned cases, or queue gated evidence lookups.
- Server-log evidence has two modes: strict window triage and the backup `Given Device Status` mode, which scans device sessions from the 48 hours before the issue reported date when strict timing is not enough.
- Evidence lookup results can store traceable source metadata plus bounded conversation replay turns and audio artifacts. User ASR clips from archived server `.wav` files render as playable/downloadable audio on the issue page.
- Knowledge base import for the Notion support pages marked `(New)`, with pgvector-backed chunks used as AI suggestion grounding when embeddings are configured.
- AI eval case dashboard seeded from strict Plushie/Server bug-tracker samples, with editable root cause, resolution, KB consensus, and source-of-truth fields.
- Issue inbox with search and filters for status, priority, owner, product area, and customer waiting.
- Issue detail page with customer-provided Discord facts separated from internal triage fields.
- Customer history dashboard for external user profiles, with repair, return, and replacement timelines.
- Issue notes timeline, linked task creation, and activity events for important changes.
- Notes / Thoughts page for standalone or issue-linked notes.
- Note promotion flow that preserves the original note and creates a linked task.
- Planning board grouped by `This Week`, `Next Week`, `Future`, and `Watching`.
- Settings page for team members, seeded tags, and product areas.
- Postgres schema, Prisma migration, seed script, and local Postgres Docker Compose file.
- Automated Vitest workflow tests covering issue, customer history, note, task, promotion, and search/filter behavior.

## Top-level files

- `FIRST_VERSION_IMPLEMENTATION.md`: original guide and acceptance criteria.
- `TEAMMATE_SETUP_WALKTHROUGH.md`: teammate-facing setup and operations guide for login, Notion import, remote AI automation, KB grounding, and deployment handoff.
- `TRIAGE_AUTOMATION_LANE_SPLITTING_IMPLEMENTATION.md`: implementation guide for splitting KB, clarification, evidence, and heavy infra triage lanes with gated automation.
- `package.json`: Next.js, Prisma, lint, typecheck, test, and database scripts.
- `.env.example`: required local and production environment variables.
- `docker-compose.yml`: optional local Postgres for development.
- `prisma/schema.prisma`: application data model.
- `prisma/migrations/00000000000000_init/migration.sql`: initial Postgres migration.
- `prisma/migrations/20260509120000_customer_service_history/migration.sql`: customer profile and service history migration.
- `prisma/migrations/20260516162000_ai_eval_cases/migration.sql`: editable AI eval case table for sample-vs-KB verification.
- `prisma/migrations/20260517033000_triage_lanes/migration.sql`: issue triage lane, evidence queue, identifier, and source-trace fields.
- `prisma/seed.mjs`: creates the first admin user, default tags, and non-production sample data.
- `tests/`: contract-style smoke/unit tests for core workflows.
- `tests/fixtures/ai-suggestion-evals/strict-cases.json`: strict Plushie/Server eval samples imported into the dashboard.

## App structure

- `src/app/layout.tsx`: root layout and authenticated app shell.
- `src/app/actions.ts`: server actions for login, logout, issue updates, customer history, note creation, note promotion, task updates, and member creation.
- `src/app/page.tsx`: dashboard counters, attention queues, and primary Notion import CTA.
- `src/app/login/page.tsx`: internal login.
- `src/app/issues/page.tsx`: issue inbox with filters and quick updates.
- `src/app/issues/new/page.tsx`: manual Discord issue capture.
- `src/app/issues/import/notion/page.tsx`: Notion Bug Tracker preview/import page with Last Reported Date and discharged-row filters.
- `src/app/issues/[id]/page.tsx`: issue detail, source facts, internal triage, evidence identifiers, lane controls, notes, tasks, and activity.
- `src/app/evals/page.tsx`: AI eval case dashboard for reviewing KB consensus and entering root cause/resolution.
- `src/app/api/automation/ai-suggestions/process/route.ts`: token-protected endpoint that claims one queued production AI suggestion request and returns issue facts plus KB foundation.
- `src/app/api/automation/ai-suggestions/complete/route.ts`: token-protected endpoint that stores the remotely generated suggestion, or marks the request failed.
- `src/app/api/automation/kb/import/route.ts`: token-protected endpoint that imports the `(New)` KB snapshot into pgvector using the configured embedding provider.
- `src/app/api/automation/triage/classify/route.ts`: token-protected endpoint that classifies one unclassified active issue and requests the KB lane when appropriate.
- `src/app/api/automation/triage/evidence/process/route.ts`: token-protected endpoint that claims one queued evidence lookup with only the bounded identifiers needed by that lane.
- `src/app/api/automation/triage/evidence/complete/route.ts`: token-protected endpoint that stores source-traceable evidence summaries or marks evidence lookup failed.
- `src/app/api/issues/[id]/evidence-audio/[artifactId]/route.ts`: authenticated route that streams embedded evidence audio payloads or redirects to a provided audio URL.
- `src/app/history/page.tsx`: customer profile directory and profile creation form.
- `src/app/history/[id]/page.tsx`: one customer profile's repair, return, and replacement timeline.
- `src/app/notes/page.tsx`: notes/thoughts capture and note-to-task promotion.
- `src/app/planning/page.tsx`: grouped planning board and task updates.
- `src/app/settings/page.tsx`: team members, KB import/status, tags, and product areas.
- `src/app/globals.css`: shared utility classes and layout styling.

## Shared code

- `src/lib/domain.ts`: statuses, priorities, task buckets, customer history types, labels, and record types.
- `src/lib/validation.ts`: form parsing, validation, normalization, and user-facing validation errors.
- `src/lib/repository.ts`: repository contract used by workflows and tests.
- `src/lib/services.ts`: core workflows for issue creation, issue updates, customer profile/history creation, note creation, note promotion, task updates, search, and inbox sorting.
- `src/lib/notion-import.ts`: fetches and parses public Notion Bug Tracker rows by schema property names, filters Server/Plushie rows by date/progress, and maps previews into normal issue creation input.
- `src/lib/kb-source.ts`: first-priority KB snapshot from the Notion post-sales support database, especially `(New)` pages, used as the pgvector seed and static fallback.
- `src/lib/kb-admin.ts`: imports the `(New)` Notion KB snapshot into Postgres/pgvector and lists imported KB documents for Settings.
- `src/lib/kb-embedding.ts`: 1536-dimension KB embedding helper. Uses OpenAI embeddings when configured, or a deterministic local keyword-hash embedding provider for no-key smoke tests.
- `src/lib/kb-retrieval.ts`: embeds issue context, retrieves matching KB chunks from pgvector, and falls back to the static KB snapshot if DB/vector setup is unavailable.
- `src/lib/ai-evals.ts`: imports strict eval fixtures into Postgres and updates review fields for root cause, final resolution, KB consensus, and source-of-truth promotion.
- `src/lib/triage.ts`: deterministic triage classifier, manual lane setters, evidence request gates, evidence claim/complete/fail workflows, and identifier requirements.
- `src/lib/evidence-instructions.ts`: per-lane instructions returned to the Codex evidence automation, including device-first SSH/sifter guidance and archived-ASR audio requirements.
- `src/lib/evidence-audio.ts`: extracts conversation replay turns and audio artifacts from evidence source JSON, redacts embedded payloads from visible source JSON, and builds issue-page playback URLs.
- `src/lib/prisma-repository.ts`: Prisma-backed repository implementation, including customer profile activity sorting.
- `src/lib/auth.ts`: signed session cookie auth and route guards.
- `src/lib/password.ts`: scrypt password hashing and verification.
- `src/lib/db.ts`: Prisma client singleton.
- `src/components/`: app shell, reusable selects, and status pills.

## Local setup

1. Install dependencies:

```bash
npm install
```

2. Create local env:

```bash
cp .env.example .env
```

3. Edit `.env` and set a long random `APP_SESSION_SECRET`. Keep the provided `DATABASE_URL` if using the included Docker Postgres.

4. Start local Postgres, or replace `DATABASE_URL` with a Neon/Supabase Postgres connection string:

```bash
docker compose up -d postgres
```

5. Apply schema and seed the first admin:

```bash
npm run db:migrate
npm run db:seed
```

6. Start the app:

```bash
npm run dev
```

Local URL: `http://localhost:3000`

If using the default non-production seed credentials, login is `admin@example.com` / `dev-password`.

## Verification commands

```bash
npm test
npm run typecheck
npm run lint
npm run build
```

Current verified result: all four commands pass in this workspace.

## Vercel deployment

1. Create a managed Postgres database with Neon, Supabase, or another current Postgres provider.
2. Create a Vercel project from this repo.
3. Set these Vercel environment variables:
   - `DATABASE_URL`
   - `APP_SESSION_SECRET`
   - `APP_ADMIN_EMAIL`
   - `APP_ADMIN_PASSWORD`
   - `APP_ADMIN_NAME`
   - `ISSUE_AI_AUTOMATION_TOKEN`
   - `OPENAI_API_KEY`
   - `KB_EMBEDDING_PROVIDER` (optional, set `local` to postpone `OPENAI_API_KEY`; set `openai` for neural embeddings)
   - `KB_EMBEDDING_MODEL` (optional, defaults to `text-embedding-3-small`)
   - `KB_RETRIEVAL_LIMIT` (optional, defaults to `6`)
   - `KB_RETRIEVAL_MIN_SIMILARITY` (optional, defaults to `0.18`)
4. From a trusted local shell, point `DATABASE_URL` at production and apply the migration:

```bash
npm run db:deploy
npm run db:seed
```

5. Deploy on Vercel. The default build command is:

```bash
npm run build
```

6. After deploy, log in with the seeded admin account, create a test issue from a Discord URL, add a note, promote it to a task, and confirm the planning board shows it.

## Notes and limits

- v1 intentionally does not scrape Discord. Dashboard issue intake now starts from the Notion Bug Tracker preview, with manual issue creation kept as a secondary fallback.
- The Notion import uses Notion's public internal `queryCollection` response shape; parser coverage lives in `tests/workflows/notion-import-workflow.test.ts` so it can be adjusted with static fixtures if Notion changes the live response.
- AI suggestions are not generated locally in the app. The automation claims the remote dashboard ticket, receives `kbFoundation`, generates the suggestion with its model, then posts the final text to `/api/automation/ai-suggestions/complete`.
- Triage classifier and evidence lookup are separate automations. The classifier is cheap/default; evidence lanes are queued only after support/classifier requests them and heavy SSH triage stays blocked until user ID, device ID, and a tight log window are present.
- `Given Device Status` is the backup server-log lane for weak/missing strict windows. It requires a device ID and uses `reportedAt - 48h` through `reportedAt` to discover relevant device sessions before selecting a small replay set.
- Conversation-quality evidence uses the durable server archive line `已归档ASR音频文件` under `/opt/xiaozhi-esp32-server/data/asr_archive/YYYY-MM-DD/<session_id>/...` for user ASR clips. Do not rely only on temporary `tmp/asr_base_*.wav` paths.
- Assistant/Fish TTS audio is not automatically playable yet unless the server logs or persists a stable TTS audio path or URL. Current evidence can show Fish/TTS transcript/log context, but audio attachment needs server-side TTS archive/path logging first.
- The KB foundation now prefers imported pgvector chunks. If the KB tables or embeddings are unavailable, it falls back to the static `(New)` KB snapshot in `src/lib/kb-source.ts`. With `KB_EMBEDDING_PROVIDER=local`, the vector search uses deterministic keyword-hash embeddings; switch to `openai` plus `OPENAI_API_KEY` and reimport for neural embeddings.
- The `/evals` dashboard is for human-reviewed sample cases. Imported samples are eval seeds until a reviewer enters root cause/resolution, marks KB consensus, and promotes the case as a source of truth.
- Tag assignment UI is not wired yet; tags are seeded and the schema supports issue tags.
- Product areas are fixed in code for v1.
- The included Docker setup is optional; production should use managed Postgres.
