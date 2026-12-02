# Section 03 — Identity, Authentication & Scoped RBAC

**Classification:** Approved Security Architecture · Provisional DTOs (`ADMINISTRATION-AND-RBAC-CONTRACT.md`)

## 1. Account Provisioning & Live Authority
- Employees with `accountStatus = 'None'` or `Deactivated` MUST be rejected at `POST /auth/otp/verify`, `GET /me`, and all protected endpoints (`401 Unauthorized`).
- Every protected request MUST resolve the authenticated employee's **live effective permissions** (excluding deactivated custom roles, merging active unrevoked/unexpired delegations, and incrementing `permissionGeneration` on changes).
- Never trust client-supplied `roleAssignments` or stale JWT permission claims as standalone authorization.

## 2. Scoped Administrative Grant Authority
Separate **operation authority** (`roles.manage`, `delegations.manage`, `employees.manage`, `memberships.manage`) from **capability possession** and **capability grant authority**:
- An actor with `tasks.view` at `organisation` scope and `roles.manage` at `division:1` scope MUST NOT manage roles at `organisation` scope or `division:2`.
- Role reactivation (`PATCH /admin/roles/:id/status`) MUST validate that the actor holds scoped grant authority for **all** affected existing role assignments.
- Essential system roles (`MD`) are protected from deactivation (`403`).

## 3. Delegation Lifecycle
- Store administrative enablement (`isEnabled` / `revokedAtUtc`) separately from calculated effective status (`startsAtUtc <= utcNow < validUntilUtc`, not revoked, delegator active and still holding underlying grant authority).
- Future delegations (`startsAtUtc > utcNow`) become effective automatically when `utcNow >= startsAtUtc`.

## 4. Independent Financial Permissions (`PDR-10`)
- Define `finance.view`, `finance.compare`, `finance.trends` strictly independent of `tasks.*`, `admin.*`, and `analytics.*`.
- Ordinary employees receive zero financial capabilities by default.

## 5. Unified Multi-Membership (`divisionIds`, `teamIds`, `projectIds`)
- Support multi-membership arrays on `Employee`, onboarding, membership updates, and `GET /me`.
