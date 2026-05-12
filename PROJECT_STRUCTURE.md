# Discord Issue Tracker Project Structure

## Completed in this v1

- Next.js App Router app with TypeScript, Tailwind CSS, server actions, and Prisma.
- Internal login with signed HTTP-only session cookie and database-backed team members.
- Manual Discord issue capture from a permanent Discord URL plus optional raw pasted Discord text.
- Notion Bug Tracker import preview for rows where Platform includes `Server` or `Plushie`, with per-row buttons that create normal issues.
- AI suggestions are generated remotely by the Codex automation: the app claims a production ticket plus KB context, and the automation writes the generated suggestion back.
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
- `package.json`: Next.js, Prisma, lint, typecheck, test, and database scripts.
- `.env.example`: required local and production environment variables.
- `docker-compose.yml`: optional local Postgres for development.
- `prisma/schema.prisma`: application data model.
- `prisma/migrations/00000000000000_init/migration.sql`: initial Postgres migration.
- `prisma/migrations/20260509120000_customer_service_history/migration.sql`: customer profile and service history migration.
- `prisma/seed.mjs`: creates the first admin user, default tags, and non-production sample data.
- `tests/`: contract-style smoke/unit tests for core workflows.

## App structure

- `src/app/layout.tsx`: root layout and authenticated app shell.
- `src/app/actions.ts`: server actions for login, logout, issue updates, customer history, note creation, note promotion, task updates, and member creation.
- `src/app/page.tsx`: dashboard counters, attention queues, and primary Notion import CTA.
- `src/app/login/page.tsx`: internal login.
- `src/app/issues/page.tsx`: issue inbox with filters and quick updates.
- `src/app/issues/new/page.tsx`: manual Discord issue capture.
- `src/app/issues/import/notion/page.tsx`: Notion Bug Tracker preview/import page.
- `src/app/issues/[id]/page.tsx`: issue detail, source facts, internal triage, notes, tasks, and activity.
- `src/app/api/automation/ai-suggestions/process/route.ts`: token-protected endpoint that claims one queued production AI suggestion request and returns issue facts plus KB foundation.
- `src/app/api/automation/ai-suggestions/complete/route.ts`: token-protected endpoint that stores the remotely generated suggestion, or marks the request failed.
- `src/app/history/page.tsx`: customer profile directory and profile creation form.
- `src/app/history/[id]/page.tsx`: one customer profile's repair, return, and replacement timeline.
- `src/app/notes/page.tsx`: notes/thoughts capture and note-to-task promotion.
- `src/app/planning/page.tsx`: grouped planning board and task updates.
- `src/app/settings/page.tsx`: team members, tags, and product areas.
- `src/app/globals.css`: shared utility classes and layout styling.

## Shared code

- `src/lib/domain.ts`: statuses, priorities, task buckets, customer history types, labels, and record types.
- `src/lib/validation.ts`: form parsing, validation, normalization, and user-facing validation errors.
- `src/lib/repository.ts`: repository contract used by workflows and tests.
- `src/lib/services.ts`: core workflows for issue creation, issue updates, customer profile/history creation, note creation, note promotion, task updates, search, and inbox sorting.
- `src/lib/notion-import.ts`: fetches and parses public Notion Bug Tracker rows by schema property names, filters Server/Plushie rows, and maps previews into normal issue creation input.
- `src/lib/kb-source.ts`: first-priority KB snapshot from the Notion post-sales support database, especially `(New)` pages, returned to the automation as suggestion grounding.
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
- The KB foundation currently uses a static snapshot of the first Notion KB source because the deployed app does not have a Notion connector/token; refresh `src/lib/kb-source.ts` when KB pages change or add a Notion API token path later.
- Tag assignment UI is not wired yet; tags are seeded and the schema supports issue tags.
- Product areas are fixed in code for v1.
- The included Docker setup is optional; production should use managed Postgres.
