# Discord Collector Test Suite

This suite is a contract-style smoke/unit test lane for the first Next.js App
Router implementation. The default adapter uses the app workflow services with
an in-memory repository, so the core behavior can be checked without a live
Postgres database.

The adapter is at `tests/adapters/app-workflow-adapter.ts`. To test another
adapter implementation, use one of these options:

1. Add a default export at `tests/adapters/app-workflow-adapter.ts`.
2. Or run with `DISCORD_COLLECTOR_TEST_ADAPTER=/absolute/path/to/adapter.ts`.

Set `REQUIRE_DISCORD_COLLECTOR_APP=1` in CI so a missing adapter fails loudly
instead of skipping.

The adapter should expose the operations in
`tests/helpers/workflow-contract.ts`. Keep implementation-specific imports in
the adapter, not in the tests.

Current workflow coverage includes issue capture/search, Notion import, notes,
task planning, note promotion, customer repair/return/replacement history,
KB import/retrieval smoke paths, triage automation state transitions, evidence
instruction contracts including strict-window and 48-hour device-history modes,
and evidence audio artifact playback/redaction helpers.

Run locally:

```bash
npm test
```

Run as a required implementation gate:

```bash
REQUIRE_DISCORD_COLLECTOR_APP=1 npm test
```
