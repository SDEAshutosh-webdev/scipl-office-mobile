# Product & Architecture Decision Ledger

## Active Decisions & Open Findings

| ID | Topic | Status | Notes |
|---|---|---|---|
| **M1-F01** | Frontend-derived `SUPER_ADMIN` capabilities | **OPEN** | Confirm server policy for `masters.*` capability derivation in `backendAuth.ts` |
| **M1-F02** | `organisationId` mapping (`activeCompanies[0]` / `sourceSystem`) | **OPEN** | Confirm canonical account/company/organisation model with backend |
| **M1-F03** | Backend `[Authorize(Roles = "SUPER_ADMIN")]` on Masters | **BLOCKED** | Required before live privileged M1 operations |
| **M1-F04** | Physical Android & iOS platform verification | **BLOCKED** | Hardware/OS release gate |

## Historical Product Decisions (`docs/product/PRODUCT-DECISION-REGISTER.md`)

> Preserved with their 2026-12-02 Product Owner approval history. Reconfirm against `DirectorDashboard-BackEnd` and `DirectorDashboard-Database` before implementing M3–M7.

- `PDR-02`–`PDR-07`, `PDR-09`, `PDR-10`: **Approved (2026-12-02)** (workflow mapping, priority override, SoD, calendars, hold/extension, batch monitoring, executive financial insights).
- `PDR-01` (Payroll Processing Scope) & `PDR-08` (Checklist/Subtask Submission Gate): **Pending**.
