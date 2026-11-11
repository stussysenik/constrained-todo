# ADR 0004 — Local-first persistence behind a repository port

**Status:** accepted

## Context

The reference product collects no data and works offline. Recreating it with a
server would change the product's promise and add auth, sync and conflict rules
that are not in scope. At the same time, "no backend" must not mean "no data
layer": the five-slot rule has to survive races, and history must be queryable.

## Decision

Define `TaskRepository` as the port and provide three adapters:

- **SQLite** (native + tests): capacity and slot order are enforced by SQL, so a
  race between two taps cannot breach the limit. Migrations are append-only and
  transactional. The same adapter runs in tests against `node:sqlite`, so the SQL
  is executed, not just reviewed.
- **Persistent KV** (web): a JSON snapshot of the reference in-memory adapter,
  written through a serialised queue.
- **Memory** (tests): the reference semantics.

A shared contract test runs against all three. Import is validated in full before
a transactional `replaceAll`.

No TanStack Query: with no network, the repository is the single source of truth
and a caching layer would only duplicate it. The seam for future sync is explicit:
client-generated ids and an `updated_at` column already exist.

## Consequences

- Every platform behaves the same, and the rule is proven by the same tests.
- Web pays for a JSON snapshot instead of relational queries. At five active
  tasks and a few thousand historical rows, this is not measurable.
- Adding a remote adapter later requires an outbox and conflict policy. The
  repository interface, the export schema and `updated_at` are the starting
  points.
- The app has no accounts, no analytics and no network permission requirement,
  which is both a privacy stance and a product constraint.
