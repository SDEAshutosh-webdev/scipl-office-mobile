---
trigger: always_on
description: Real JWT authentication, Super Admin authorization, secure storage and cache isolation
---
# Security and release safety

- **Real JWT Authentication:** Integrate actual backend routes (`POST /api/Auth/send-otp`, `POST /api/Auth/verify-otp`, `POST /api/Auth/refresh-token`, `POST /api/Auth/revoke-token`, `GET /api/Auth/me`, `GET /api/Auth/permissions`). Store tokens only in vetted Keychain/Keystore (`secureStorage`) on native and in-memory-only on web.
- **Server-Issued Identity & Authorization:** Backend is authoritative for user identity, `SUPER_ADMIN` role, and `ScreenPermissionDto` capabilities (`canView`, `canCreate`, `canEdit`, `canDelete`, `canExport`). Never fabricate administrative permissions or trust synthetic identities.
- **Super Admin Guards:** Protect Masters routes, screen entry, deep links, and create/edit/delete actions behind `SUPER_ADMIN` / effective permissions. Reject unauthorized deep links. Remove administrative access immediately upon permission revocation or logout.
- **Backend Security Dependency:** While backend `[Authorize(Roles = "SUPER_ADMIN")]` hardening is pending on Master endpoints, frontend screens may be built, but live privileged operations must remain unavailable if backend authorization is not enforced or backend is unreachable.
- **Development-Login Restrictions:** `ENABLE_DEV_MOCK_LOGIN` is off by default, unconditionally false in release (`!__DEV__`), parsed explicitly (`'true'` / `'1'`), and strictly blocked from calling real authenticated APIs or authorizing real master writes.
- **Token Lifecycle & Cache Isolation:** Short-lived access tokens, single-flight refresh rotation, safe `401`/`403` handling without retry storms, and full query-cache/session/outbox/notification purge on logout, account switch, or permission revocation.
- **Safe Master Mutations:** Require explicit confirmation for destructive actions (showing record name and actual effect), disable repeat submissions, wait for server confirmation before updating/removing UI state, handle dependency conflicts honestly, and never perform frontend-only soft deletion.
- **Private Files & Secrets:** Validate untrusted filenames/types/paths, store sensitive files in private app storage, never log tokens/OTP/PII, and enforce HTTPS in release builds.
