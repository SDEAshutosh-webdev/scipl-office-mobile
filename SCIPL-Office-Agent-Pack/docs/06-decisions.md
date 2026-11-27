# Architecture decision register and open business decisions

| ID | Status | Decision |
|---|---|---|
| ADR-001 | User selected | Bare React Native CLI, New Architecture, Hermes, Metro, React Navigation; no Expo Router or Expo requirement. |
| ADR-002 | Recommended / accepted direction | TanStack Query server state, Zustand preferences, React Hook Form + Zod, feature-first MVVM hooks; no TanStack Router. |
| ADR-003 | Proposed | .NET 10 modular monolith + worker, SQL Server; no Kafka/microservices initially. |
| ADR-004 | Proposed | Shared design system + typed widget registry; no role-specific screen forks. |
| ADR-005 | Proposed | RBAC + resource scopes, explicit active workspace, server policy authority. |
| ADR-006 | Proposed | One task per recipient, batch association, immutable assignment history, rowversion/idempotency/outbox. |
| ADR-007 | Proposed | Private files, quarantine and scan, selective offline storage. |
| ADR-008 | User requirement | Native sounds, haptics, Sathi feedback; compact UI, low clicks, V51 UX parity. |
| ADR-009 | Proposed | Current assignment-period cohort KPI; explicit Hold state, overdue derived. |
| ADR-010 | Proposed | Separate account/HR employee identity and attendance adapter; no finance/salary. |

## Blocking decisions before production
- Existing repositories and authoritative database/employee identifiers; whether standalone new DB or integrate current SCIPL services; approved SQL migration convention and SQL version.
- Actual organisation hierarchy, project-team links, multi-division memberships, historical reporting requirements, manager authority and delegation rules.
- OTP provider, existing identity/SSO, employee phone source, device/session policies, admin bootstrap and recovery; iOS distribution, build infrastructure and supported OS versions.
- Hold semantics vs existing flagged/overdue; reopened current vs historical; My tasks label default; required review/QA workflows and reviewer separation; who can close/reopen; progress/closure requirements; recurrence missed-run policy, occurrence deadline and duration.
- Attendance source, business day cutoff, holidays/shifts, late rule, missing records, visibility of attendance details, historical scope membership and reconciliation.
- File provider, max sizes/types, virus scanning, retention, encryption, offline cache policy, notification privacy and SMS/push provider.
- Exact design variants/assets, Sathi mascot artwork rights, fonts/licensing, EN/MR translations, app icon and brand approval; V51 original reference files unavailable in this archive.
- Load assumptions, availability/SLOs, RPO/RTO, retention, monitoring and support owner. Candidate libraries must be checked for current New Architecture compatibility; no tested dependency versions supplied.

Each ADR records context, alternatives, decision, consequences, owner, date and tests. Human approval for security/business decisions before implementation. Do not silently overwrite earlier decisions.
