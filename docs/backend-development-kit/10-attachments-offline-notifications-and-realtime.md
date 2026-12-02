# Section 10 — Attachments, Offline Outbox, Notifications & Realtime

**Classification:** Approved Architecture · Provisional Contracts

## 1. Binary Attachments (`POST /attachments/upload`)
- Accepts `multipart/form-data` (`file`, `localId`, `sizeBytes`, optional `sha256`).
- Server issues authoritative `id` and `scanStatus` (`Pending` -> `Clean` / `Infected`).
- Task association enforces uploader ownership or explicit sharing (`403` cross-account/foreign-org, `409` duplicate).

## 2. Offline & Idempotency
- Mutating endpoints honour `Idempotency-Key` headers (rejecting payload mismatch with `409`) and `If-Match` `rowVersion` concurrency tokens (`409` / `412`).
- Bulk, approvals, closure, and configuration require online validation.

## 3. Notifications & SignalR
- Server validates deep-link target scope and permissions before emitting SignalR events (`TaskCreated`, `TaskUpdated`, `AttendanceRecorded`, `NotificationReceived`) to authenticated scope groups.
