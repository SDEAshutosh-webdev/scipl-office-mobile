# SCIPL Office — Phase 6 Visual Implementation Sprint 1 Report

**Date:** 2026-12-01  
**Branch:** `main`  
**Scope:** Checkpoint A (Bounded Engineering Containment), Checkpoint B (Claude Reference Analysis), Checkpoint C (Shared Native Design System), Checkpoint D (Executive Home Dashboard).

---

## 1. Implementation Summary

### Checkpoint A — Bounded Engineering Containment
1. **Draft Ownership & Legacy Isolation (`src/engines/offline/offline.service.ts`):**
   - `saveDraft` now requires explicit `organisationId` for all ordinary drafts; `is_legacy = 1` is permitted only when `isLegacy: true` is explicitly passed.
   - Legacy `listDrafts(accountId, workspaceId)` now filters `organisation_id IS NOT NULL AND is_legacy = 0` so unmapped/legacy rows are never exposed through runtime flows.
2. **Offline Replay Permission & Quarantine (`src/engines/sync/sync.service.ts`, `src/engines/sync/sync.types.ts`, `src/engines/offline/offline.service.ts`):**
   - Added `'Quarantined'` to `OutboxStatus` / `OfflineOutboxStatus`.
   - `drainOutbox` validates endpoint eligibility and verified resource permissions (`canAccessResource` / `hasAnyCapability`) before replay; unsupported operations (`/tasks/bulk`, `/tasks/recurring`, elevated actions, unknown endpoints) and unauthorized operations are transitioned to `'Quarantined'` in SQLite and Zustand without losing data.
   - Unapproved production replay remains disabled (`!appConfig.useMockApi && !backendReplayApproved`).
3. **Scoped Role & Membership Revocation (`src/engines/session/session.service.ts`):**
   - `replaceProfile` now detects any revoked `roleAssignments` (by `roleCode`, `scopeType`, `scopeId`, or assignment capabilities) or revoked `memberships` (`divisionIds`, `teamIds`, `projectIds`) and calls `queryClient.removeQueries()` even when `effectiveCapabilities` names remain unchanged.
4. **Deleted Attachment Persistence Guard (`src/engines/attachments/attachment.service.ts`, `src/engines/offline/offline.service.ts`):**
   - `attachmentService` tracks deleted URIs (`deletedUris`) and exposes `isFileDeletedOrPendingDeletion(uri)`.
   - `saveDraft` and `persistOutboxItem` reject any `attachmentUris` containing deleted or pending-deletion files inside `withFileLifecycleLock` before executing SQLite transactions.
5. **Cold-Start Mock Token Expiry (`src/core/api/client.ts`, `src/engines/session/session.service.ts`):**
   - Mock `/auth/otp/verify` embeds `_exp_<expiresAtMs>_` in issued mock tokens.
   - Mock `GET /me` validates embedded `_exp_` timestamps even when the in-memory `mockIssuedTokens` registry is empty (cold-start / registry-loss).
   - `restoreSession()` in mock mode now validates the stored token via `GET /me` and fails closed on expiry or identity mismatch.

### Checkpoint B — Claude Reference Analysis
- Inspected `docs/references/phase-06/latest-design-team/` (`Director Performance App-project.zip`, `Director Performance App (1).html`, and `Director Performance App · design description.md`), including extracted artboards `Main.dc.html`, `Standard.dc.html`, `Compare.dc.html`, and `Employee.dc.html`, plus `docs/references/phase-06/architecture/UNIFIED-WORKSPACE-ARCHITECTURE-REVIEW.zip`.
- The earlier incomplete package is archived under `docs/references/phase-06/previous-design/` and marked `SUPERSEDED.md`.

### Checkpoint C — Shared Native Design System
- Extended `src/design-system/tokens/colors.ts` (`claudePalette`, `accent`, `accentDark`, `accentLight`, `accentBorder`, `navy`, `onNavy`, `badgeSuccess`, `surfaceMuted`, `surfaceSubtle`) while preserving V51 token compatibility.
- Added `src/design-system/tokens/elevation.ts` (`card`, `hero`, `floating`, `sheet`) and wired it into `ThemeContext.tsx`.
- Updated `src/design-system/tokens/typography.ts` (`Plus Jakarta Sans` + Marathi Devanagari system fallbacks, `tabularNums`) and `src/design-system/tokens/radius.ts` (`card: 18`, `hero: 22`, `sheet: 24`).
- Added `src/design-system/components/FilterChips.tsx` and enhanced `KpiStrip.tsx` (`variant="grid"`), `SearchBar.tsx` (`variant="hero"`, `isRecording`), and `SectionHeader.tsx` (`badgeCount`, `subtitle`, `rightElement`).

### Checkpoint D — Executive Home Dashboard
- Implemented `src/features/dashboard/screens/HomeScreen.tsx` and components (`QuickActionCard.tsx`, `DivisionCard.tsx`, `OperationalOverviewSection.tsx`, `AIInsightsCard.tsx`), `aiInsights.provider.ts`, `dashboard.repository.ts`, `useDashboard.ts`, `HomeNavigator.tsx`, and EN/MR translations (`src/i18n/en.json`, `src/i18n/mr.json`).
- Excluded all financial, salary, budget, and cost sections.

---

## 2. Claude Reference Comparison

| Prototype Section (`Main.dc.html`) | Native React Native Implementation | Notes |
|---|---|---|
| Top header + `"Director's View"` + Date + Bell | `HomeScreen.tsx` Executive Header | Role-based (`Director's View` vs `My Workspace`), live date, unread badge, profile avatar |
| Quick-assign hero card (`#C7CBFF` border, `#F5F6FF` input, mic, `My tasks` green pill) | `QuickActionCard.tsx` + `SearchBar` (`hero`) | Employee search by name/initials, native `useVoiceRecording` with manual fallback, `Assign`/`Tasks` buttons |
| Period tabs + 6-KPI snapshot | `PeriodSelector` + `KpiStrip` (`grid`) | Preserves exact 6-KPI order: `Total`, `Open`, `Closed`, `Hold`, `Reopen`, `Done %` |
| 2-column Division cards with scenic top band | `DivisionCard.tsx` in 2-col responsive grid | Responsive percentage grid (no hardcoded `402px`), leadership, workload, progress bar, attention pill |
| Attendance, Attention items, Projects, Teams, Comparison preview | `HomeScreen.tsx` + `OperationalOverviewSection.tsx` | Compact cards, no unofficial scoring formulas, no finance/salary |
| AI Insights | `AIInsightsCard.tsx` + `IAIInsightsProvider` | Dev-only mock provider explicitly badged `"Development Mock Data · Simulated Insights"` |

---

## 3. Containment & Outstanding-Risk Matrix

| Item | Status | Notes / Release Gate |
|---|---|---|
| Checkpoint A Findings 1–5 | **CONTAINED & TESTED** | Verified in `tests/unit/phase6-checkpoint-a-containment.test.ts` |
| `Director Performance App.html` | **MISSING** | Supplementary reference absent from `docs/references/phase-06/` |
| Physical Android device screenshots / runtime | **BLOCKED** | No Android device attached via `adb devices` at verification time |
| iOS build & device verification | **BLOCKED** | Windows host (requires macOS/Xcode) |
| Real backend integration & Phase 6A contracts | **DEFERRED** | Frontend-first policy; documented in `docs/backend-handover/HOME-DASHBOARD-CONTRACT.md` |
