# SCIPL Office — Phase 3 API Contract Alignment Report

**Authoritative Draft Spec:** `SCIPL-Office-Agent-Pack/contracts/openapi-draft.json` (OpenAPI 3.1.0, v0.1.0)  
**Execution Date:** November 28, 2026  
**Status:** COMPLETE (Paused for Technical Lead & Backend Developer Review before Phase 4)

---

## 1. Executive Summary

Phase 3 audited all frontend contracts ([models.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/contracts/models.ts)), central transport ([client.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/core/api/client.ts)), mock transport ([mockTransport.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/core/api/mockTransport.ts)), and feature repositories against `openapi-draft.json`.

- **Already-Approved Wire Corrections Implemented:** Aligned `PATCH /notifications/{id}/read`, added `patch`/`put`/`delete` to `ApiClient`, standardized canonical `Idempotency-Key` and `If-Match` headers on write operations, and aligned `pageSize` cursor pagination.
- **Unresolved Decisions Documented (Not Prematurely Implemented):** Documented all 6 unresolved contract decisions and 7 architectural recommendations in [BACKEND-FRONTEND-DECISIONS.md](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/docs/contracts/BACKEND-FRONTEND-DECISIONS.md) and [API-CONTRACT-GAP-MATRIX.md](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/docs/audits/API-CONTRACT-GAP-MATRIX.md).
- **UI & Flows Preserved:** Zero visual redesign, layout changes, or navigation flow changes.

---

## 2. Approved Contract Corrections Implemented

| File | Change | OpenAPI Basis |
| :--- | :--- | :--- |
| [src/core/api/client.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/core/api/client.ts) | Added `patch`, `put`, `delete` methods; added `handleMockPatch` for `PATCH /notifications/{id}/read`; added `pageSize ?? limit` pagination param support across `/tasks`, `/tasks/{id}/timeline`, `/tasks/{id}/comments`, `/teams`, `/projects`, `/employees`, `/attendance/records`. | `PATCH /notifications/{id}/read` (`204`), `pageSize` query param |
| [src/engines/notifications/notification.service.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/engines/notifications/notification.service.ts) | Updated `markAsRead` from `apiClient.post` to `apiClient.patch`. | `PATCH /notifications/{id}/read` |
| [src/features/notifications/repositories/notification.repository.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/features/notifications/repositories/notification.repository.ts) | Added `markAsRead(id)` using `apiClient.patch`. | `PATCH /notifications/{id}/read` |
| [src/engines/sync/sync.service.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/engines/sync/sync.service.ts) | Updated offline outbox header from `'x-idempotency-key'` to canonical `'Idempotency-Key'`. | `Idempotency-Key` header |
| [src/features/tasks/repositories/task.repository.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/features/tasks/repositories/task.repository.ts) | Added `Idempotency-Key` header on `createTask`, `bulkCreateTasks`, `createRecurringTasks`, `executeTaskAction`, `addTaskComment`; added optional `If-Match` (`rowVersion`) on `executeTaskAction`. | `Idempotency-Key` & `If-Match` headers |

---

## 3. Multi-Page Cursor Pagination & Missing Integration Scenarios

### Multi-Page Cursor Pagination Verified
- Verified in [phase3-contract-validation.test.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/tests/integration/phase3-contract-validation.test.ts):
  - `GET /tasks?pageSize=2` iterates across **3+ consecutive pages** (`cursor` -> `nextCursor` -> `null`) with non-overlapping IDs and valid `asOfUtc`.
  - `employeeRepository`, `teamRepository`, `taskRepository.getTaskTimelinePage`, and `attendanceRepository` paginate cleanly across pages.

### Missing Integration Scenarios Recorded for Phase 6 (Real Backend)
1. **Challenge-Based OTP Flow:** `POST /auth/otp/request` (`202 OtpChallenge`) -> `POST /auth/otp/verify` (`OtpVerify` with `challengeId`, `code`, `installationKey`) pending Decision #2.
2. **Authoritative Profile & Identity Separation:** `GET /me/profile` (`userAccountId` vs `employeeId`) pending Decision #1.
3. **Live `If-Match` Concurrency Conflict (`409`/`412`):** Verifying SQL Server `rowVersion` conflict handling and UI refresh/retry against staging API.
4. **File Upload Session Lifecycle:** `POST /files/upload-sessions` -> signed PUT -> `POST /files/upload-sessions/{id}/complete` -> AV scan status polling (`PendingScan` -> `Ready`/`Rejected`).
5. **Paginated Admin Audit & Delegations:** `GET /admin/audit-logs` & `GET /admin/delegations` (`CursorPage`) pending Decision #5.
6. **Generated OpenAPI Client Types:** Running `scripts/generate-contracts.js` once Decisions #1–#6 are finalized in `openapi-draft.json`.

---

## 4. Automated Verification Results

| Check / Command | Exit Code | Actual Result |
| :--- | :---: | :--- |
| `npm run typecheck` (`tsc --noEmit`) | **0** | 0 errors |
| `npm run lint` (`eslint "src/**/*.{ts,tsx}" "tests/**/*.{ts,tsx}"`) | **0** | 0 errors, 0 warnings |
| `npm test` (`jest`) | **0** | **23 passed, 23 total** suites; **113 passed, 113 total** tests |
| Real Backend Integration | **BLOCKED** | Backend APIs unavailable (verified via local HTTP spy server in `phase3-contract-validation.test.ts` and `phase2-contracts-and-isolation.test.ts`) |
