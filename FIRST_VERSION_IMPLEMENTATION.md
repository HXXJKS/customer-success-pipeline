# Discord Issue Tracker - First Version Implementation Plan

## Goal

Build a small internal web app for fewer than 10 team members to track customer issues reported in Discord and turn internal notes or thoughts into next-week/future tasks.

The first version should prioritize reliability and speed over automation. Discord capture should be manual at first: a teammate pastes a Discord message/thread link and writes a short summary. Automated Discord ingestion can come later after the workflow is proven.

## Recommended Scope

### Build in v1

- Internal login for team members.
- Issue inbox for Discord-reported customer problems.
- Manual issue creation from Discord link/text.
- Issue detail page with notes, status, owner, priority, tags, and next action.
- Notes/thoughts capture area.
- Ability to convert a note into a future or next-week task.
- Planning view for `This Week`, `Next Week`, and `Future`.
- Basic filtering and search.

### Do not build in v1

- Full automatic Discord channel scraping.
- Browser MCP or in-browser Discord scraping as production ingestion.
- Complex permissions or multi-org support.
- SLA engine, analytics dashboard, or heavy workflow customization.
- AI summarization, duplicate detection, or auto-classification.
- Public customer-facing portal.

## Stack

Recommended default:

- Framework: Next.js App Router
- Hosting: Vercel
- Database: Postgres through Neon, Supabase, or another managed provider
- ORM: Drizzle or Prisma
- Auth: Clerk, Supabase Auth, or Auth.js
- Styling: Tailwind CSS or the app's existing design system

Suggested simplest path:

- Use Supabase if you want database and auth under one vendor.
- Use Neon + Clerk if you want a polished auth experience and a dedicated Postgres provider.

Avoid relying on legacy Vercel Postgres for new projects. Use a current managed Postgres integration instead.

## Core Product Model

### Issue

Represents one customer-reported problem from Discord.

Fields:

- `id`
- `title`
- `summary`
- `discord_url`
- `discord_channel_name`
- `discord_author_name`
- `customer_name`
- `reported_at`
- `status`
- `priority`
- `owner_id`
- `product_area`
- `next_action`
- `customer_waiting`
- `created_by`
- `created_at`
- `updated_at`

Suggested statuses:

- `new`
- `triaging`
- `waiting`
- `planned`
- `resolved`
- `closed`

Suggested priorities:

- `low`
- `medium`
- `high`
- `urgent`

### Note

Represents an internal thought, investigation note, product observation, or planning note.

Fields:

- `id`
- `body`
- `issue_id` nullable
- `created_by`
- `created_at`
- `updated_at`
- `promoted_task_id` nullable

Notes can be attached to an issue or stand alone in the notes/thoughts area.

### Task

Represents something the team may do this week, next week, or later.

Fields:

- `id`
- `title`
- `description`
- `issue_id` nullable
- `source_note_id` nullable
- `owner_id` nullable
- `bucket`
- `status`
- `target_week` nullable
- `created_by`
- `created_at`
- `updated_at`

Suggested task buckets:

- `this_week`
- `next_week`
- `future`
- `watching`

Suggested task statuses:

- `todo`
- `in_progress`
- `done`
- `deferred`

### User

Represents an internal team member.

Fields:

- `id`
- `name`
- `email`
- `role`
- `created_at`

For v1, roles can be simple:

- `admin`
- `member`

### Tag

Optional in v1, but useful.

Fields:

- `id`
- `name`
- `color`

Examples:

- `bug`
- `support`
- `feature-request`
- `device`
- `billing`
- `firmware`
- `discord`

## Main Screens

### 1. Issue Inbox

Purpose: show what needs attention.

Must include:

- Table/list of issues.
- Filters for status, owner, priority, product area, and customer waiting.
- Search by title, summary, customer, or Discord author.
- Quick actions for status, owner, priority, and customer waiting.
- Button to create a new issue from Discord.

Default sort:

1. urgent/high priority
2. customer waiting
3. newest first

### 2. New Issue From Discord

Purpose: capture a Discord-reported issue manually.

Fields:

- Discord message or thread URL
- Customer/reporter name
- Short title
- Summary
- Product area
- Priority
- Owner
- Customer waiting checkbox
- Next action

Behavior:

- Validate that the Discord URL is present.
- Allow the user to paste raw Discord text if needed.
- Save the original source link permanently.
- After save, open the issue detail page.

### 3. Issue Detail

Purpose: keep all context and decisions in one place.

Must include:

- Issue title, status, priority, owner, product area.
- Discord source URL.
- Customer/reporter metadata.
- Summary.
- Next action.
- Customer waiting flag.
- Internal notes timeline.
- Linked tasks.
- Basic activity timeline for important changes.

Important design rule:

- Keep customer-provided facts separate from internal interpretation.
- The app should make it clear what came from Discord and what the team inferred.

### 4. Notes / Thoughts

Purpose: quick capture for ideas that should not be lost.

Must include:

- Fast note entry.
- List of recent notes.
- Optional link to an issue.
- Button to promote note into a task.
- Filter for standalone notes vs issue-linked notes.

Behavior:

- A note can stay as a note forever.
- A note can become a task in `next_week` or `future`.
- Promotion should preserve the original note and create a linked task.

### 5. Planning Board

Purpose: convert issues and notes into actual work.

Columns:

- `This Week`
- `Next Week`
- `Future`
- `Watching`

Each task card should show:

- title
- owner
- linked issue if any
- status
- target week

Nice-to-have for v1:

- Drag/drop between buckets if simple.
- Otherwise use a bucket dropdown.

### 6. Dashboard

Purpose: answer what needs attention today.

Show simple counters:

- New issues
- Unowned issues
- Customer waiting
- High/urgent priority
- Next-week tasks
- Stale issues with no update for several days

This can be lightweight. Do not build a full analytics system in v1.

## User Workflows

### Capture a Discord issue

1. Team member sees a customer issue in Discord.
2. They copy the Discord message/thread URL.
3. They open the web app and click `New Issue`.
4. They paste the URL, add a title, summary, priority, and next action.
5. The issue appears in the inbox as `new` or `triaging`.

### Triage an issue

1. Team member opens the inbox.
2. They review new/unowned issues.
3. They set owner, priority, status, product area, and next action.
4. If customer is waiting, they mark the flag.
5. If the issue should become work, they create or link a task.

### Record a thought

1. Team member opens Notes/Thoughts.
2. They write a quick note.
3. They optionally link it to an issue.
4. Later, they promote it into a task for next week or future.

### Weekly planning

1. Team opens Planning Board.
2. They review:
   - unresolved high-priority issues
   - customer-waiting issues
   - notes promoted to tasks
   - future backlog
3. They move selected work into `Next Week`.
4. Completed/deferred tasks are marked accordingly.

## Routes

Suggested Next.js routes:

- `/`
  - Dashboard
- `/issues`
  - Issue inbox
- `/issues/new`
  - Manual Discord issue capture
- `/issues/[id]`
  - Issue detail
- `/notes`
  - Notes/thoughts capture
- `/planning`
  - Weekly planning board
- `/settings`
  - Team members, tags, product areas

API routes or server actions:

- create issue
- update issue
- list issues
- add note
- update note
- promote note to task
- create task
- update task
- list planning tasks

## Database Tables

Minimum tables:

- `users`
- `issues`
- `notes`
- `tasks`
- `tags`
- `issue_tags`

Optional but useful:

- `activity_events`

Use `activity_events` only for important changes:

- issue created
- status changed
- owner changed
- priority changed
- task created
- note promoted to task

## First Version Acceptance Criteria

The first version is done when:

- A team member can log in.
- A team member can create an issue from a Discord URL.
- The issue appears in the inbox.
- The team can set status, priority, owner, product area, and next action.
- The team can add notes to an issue.
- The team can create standalone notes.
- A note can be promoted into a task.
- Tasks can be placed in `This Week`, `Next Week`, or `Future`.
- The planning board shows tasks grouped by bucket.
- Basic search/filtering works for issues.
- Data persists in Postgres.
- The app is deployed on Vercel with production environment variables configured.

## Implementation Order

### Phase 1: Project setup

- Create Next.js app.
- Configure TypeScript.
- Configure styling.
- Configure linting/formatting.
- Set up Vercel project.
- Set up managed Postgres.
- Add ORM and initial schema.
- Add auth.

### Phase 2: Core data model

- Create database tables.
- Add migrations.
- Add server-side data access helpers.
- Seed local development data.

### Phase 3: Issue workflow

- Build issue inbox.
- Build new issue form.
- Build issue detail page.
- Add issue status/priority/owner updates.
- Add issue notes.

### Phase 4: Notes and tasks

- Build notes/thoughts page.
- Add standalone note creation.
- Add issue-linked note creation.
- Add promote-note-to-task flow.
- Build task model and task updates.

### Phase 5: Planning view

- Build planning board.
- Group tasks by bucket.
- Add task status and owner updates.
- Link tasks back to source note or issue.

### Phase 6: Polish and deploy

- Add basic dashboard counters.
- Add loading and empty states.
- Add access checks on server-side mutations.
- Add basic tests for core create/update flows.
- Deploy to Vercel.
- Validate production database writes.

## Testing Checklist

Manual test cases:

- Create issue with only required fields.
- Create issue with full fields.
- Change issue status and owner.
- Add note to issue.
- Create standalone note.
- Promote standalone note to future task.
- Promote issue-linked note to next-week task.
- Move task between buckets.
- Mark task done.
- Search for issue by title/customer/reporter.
- Filter issues by status/owner/priority.
- Confirm unauthorized users cannot access app.

Automated tests to add if time allows:

- Issue creation validation.
- Note creation validation.
- Promote note to task.
- Update issue status/owner/priority.
- Task bucket updates.

## Future Discord Automation

Do not build this in the first version unless manual capture is clearly too slow.

Recommended next automation:

1. Discord message context command: `Track issue`
2. Slash command: `/track_issue`
3. Emoji/reaction capture
4. Selected-channel bot ingestion

Avoid production browser scraping of Discord. It is brittle, hard to deploy cleanly, and can cross into unsafe account automation patterns. Official Discord app/bot flows are the better long-term path.

## Product Principle

The first version should answer five questions quickly:

1. What customer issues came in?
2. Who owns each issue?
3. Which customers are waiting?
4. What is the next action?
5. What should become next-week or future work?

If a feature does not help answer one of those questions, leave it out of v1.
