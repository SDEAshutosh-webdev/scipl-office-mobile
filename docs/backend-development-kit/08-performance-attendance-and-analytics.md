# Section 08 — Performance (`PDR-06`), Attendance & Analytics

**Classification:** `PDR-06` Approved (2026-12-02) · Exact Metric Formulas Subject to Approval

## 1. Backend-Authoritative Performance (`PDR-06`)
- Official performance calculations, KPIs, targets, and rankings are **backend-authoritative**.
- Endpoints return authoritative values, reporting periods, targets, `availability` (`available` | `restricted` | `unavailable` | `missing`), and permission states (`null` for restricted metrics rather than `0`).
- **Unresolved Subordinate Rules:** Exact metric weights, scoring formulas, and RAG thresholds remain subject to formal approval in Phase 6A/6B.

## 2. Attendance & Analytics Parity
- `GET /attendance/summary` and `GET /attendance/records` share identical scope, `from`/`to`/`timeZone`, and filter validation.
- `GET /analytics/compare` returns metric-level `null` when lacking task or attendance permissions.
- `GET /analytics/trends` rejects org-wide queries from division-scoped managers (`403 Forbidden`).
