# Unified Profile & Scoped Authorization Handover (Frontend-First)

**Status:** Provisional Frontend Contract (for Phase 6A joint approval and Phase 6B backend implementation)
**Endpoint:** `GET /me`

## 1. UnifiedUserProfile Contract

```json
{
  "accountId": "acc-dm-01",
  "employeeId": "emp-dm-01",
  "organisationId": "org-scipl",
  "displayName": "Anita Deshmukh",
  "phone": "+919820000002",
  "designation": "Division Manager",
  "roleAssignments": [
    {
      "roleId": "role-dm-div-a",
      "roleCode": "DIVISION_MANAGER",
      "roleName": "Division Manager",
      "scopeType": "division",
      "scopeId": "div-a",
      "capabilities": ["dashboard.view", "tasks.view", "tasks.assign", "divisions.manage"]
    },
    {
      "roleId": "role-member-proj-b",
      "roleCode": "PROJECT_MEMBER",
      "roleName": "Project Member",
      "scopeType": "project",
      "scopeId": "proj-b",
      "capabilities": ["tasks.view", "projects.view"]
    }
  ],
  "memberships": {
    "organisationId": "org-scipl",
    "divisionIds": ["div-a"],
    "teamIds": ["team-1"],
    "projectIds": ["proj-b"]
  },
  "effectiveCapabilities": [
    "dashboard.view",
    "tasks.view",
    "tasks.assign",
    "divisions.manage",
    "projects.view"
  ],
  "permissionVersion": "v1-dm"
}
```

## 2. Authentication & Session Restoration Flow

1. `POST /auth/otp/request` -> `POST /auth/otp/verify` returns `accessToken` + `refreshToken`.
2. Client calls `GET /me` with Bearer token; validates response with `validateUnifiedUserProfile`.
3. Client persists versioned (`version: 2`) session metadata in Keychain/Keystore (never storing tokens in profile JSON).
4. On app restart in real mode, client restores tokens, calls `GET /me`, and fails closed if `GET /me` fails or returns an invalid profile.
5. No mandatory workspace selection; client navigates directly to `Home`.

## 3. Authorization & Error Handling

- `hasAnyCapability(assignments, capability, organisationId)` controls UI feature visibility only.
- `canAccessResource(assignments, capability, { activeOrganisationId, organisationId, scopeType, scopeId })` guards protected actions.
- Backend remains authoritative and must return `401 Unauthorized` on expired/revoked tokens and `403 Forbidden` on insufficient scope/capability.

## 4. Scope Headers & Offline Ownership

- `organisationId` (`x-organisation-id`) is the authoritative tenant/organisation scope across API requests, offline SQLite drafts, and outbox replay.
- Legacy `workspace_id` is retained in local SQLite schema (`is_legacy = 1`) solely as historical metadata; legacy workspace-scoped records are quarantined and never replayed.
- `x-workspace-id` is no longer persisted in offline outbox headers or sent during outbox replay.
