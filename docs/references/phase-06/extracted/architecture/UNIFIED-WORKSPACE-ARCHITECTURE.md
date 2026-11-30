# Unified Workspace Architecture

**Date:** 2026-11-30 | **Status:** Proposed (Pending TL Review)

## 1. Core Architectural Shift
Replace client-side **workspace switching** with **one unified employee workspace** per authenticated organisation session:
- **One Authenticated Employee Identity:** `accountId` + `employeeId` + `organisationId`.
- **One Organisation Context:** No mandatory `WorkspaceSelectScreen` after login.
- **Multiple Simultaneous Memberships & Roles:** An employee can belong to multiple divisions, teams, and projects with distinct roles in each.
- **Contextual Filtering (Presentation Only):** Division, team, project, and period filters live in UI/query-param state (`useDashboardFilterStore`), never in Keychain, `sessionGeneration`, or `apiClient` headers.

## 2. Separation of Security from Presentation

| Layer | Responsibility | Changes on Filter Change? | Changes on Logout / Account Switch / Revocation? |
|---|---|---|---|
| **Account Identity** | `accountId`, `employeeId`, Keychain tokens | No | Yes (cleared/replaced) |
| **Organisation Isolation** | `organisationId`, SQLite partition, Keychain namespace | No | Yes |
| **Authorisation Scope** | Server-issued scoped capabilities & `permissionGeneration` | No | Yes (revalidated/revoked) |
| **Resource Ownership** | `divisionId`, `teamId`, `projectId`, `assigneeId` on entities | No | N/A |
| **Dashboard Filters** | Active UI filter chips (All, Division A, Project B, Period) | **Yes** | Reset to default |
| **Navigation Context** | Stack/tab params (`taskId`, `divisionId`, `projectId`) | Optional | Reset to Auth/Home |

## 3. Unified Dashboard Architecture
- **Capability-Driven Widgets:** Home renders widgets based on the union of *applicable* scoped capabilities (e.g., `dashboard.kpi.view`, `tasks.assign`, `attendance.team.view`, `admin.matrix.view`) without duplicating screens per role (MD, CTO, Division Manager, Project Manager, Team Lead, Developer, Tester, Surveyor, Admin, Super Admin).
- **Deduplication:** Server-side aggregation (`/dashboard/home`) deduplicates tasks, people, and KPI counts across overlapping memberships (e.g., a user who is both Division A Manager and Project B Member sees each task once in their unified feed).
- **No Screen Redesign Now:** Visual layout and flows remain frozen until the Claude design package is reviewed in Phase 6.
