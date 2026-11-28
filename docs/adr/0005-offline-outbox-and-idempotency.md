# ADR 0005: Offline Mutation Outbox & Idempotency Engine

## Status
Accepted

## Context
Field operations often take place in poor connectivity zones (e.g. civil drainage sites, culvert cul-de-sacs). Users need to capture progress updates, task drafts, and comments without data loss. However, risky operations (approvals, QA sign-offs, closures, permission delegations) must require online server authority.

## Decision
1. **Offline Mutation Outbox** (`src/engines/sync/`): Transient mutations (progress updates, comments, drafts) are enqueued into an in-memory & persisted SQLite/secure storage queue.
2. **UUID Idempotency Keys**: Every queued mutation receives an `idempotencyKey` (`idemp_<timestamp>_<random>`) passed in HTTP headers (`x-idempotency-key`) to prevent duplicate execution upon network retry.
3. **Auto-Drain on Reconnection**: The `NetworkService` detects connection restoration (`isConnected && isInternetReachable`) and automatically triggers `syncService.drainQueue()`.
4. **Server Authority**: Approvals, closures, and bulk assignments require live online validation. Queued items are distinctly labeled with badge indicators so users are never misled with false success.

## Consequences
- **Positive**: Zero data loss for field updates; duplicate submissions are prevented at the API boundary.
- **Positive**: Clear visual distinction between optimistic/queued states and server-confirmed states.
- **Trade-off**: Requires the ASP.NET Core backend to enforce idempotency keys on mutation endpoints.
