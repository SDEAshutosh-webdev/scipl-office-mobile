# Section 09 — Executive Financial Insights (`PDR-10`) & ERP Integration Boundary

**Classification:** `PDR-10` Approved (2026-12-02) · `PDR-01` Payroll Processing Pending (Excluded)

## 1. Approved Scope (`PDR-10`)
Permission-restricted aggregate financial visibility is officially approved for:
- Aggregate salary expenditure (by organisation, division, team, project)
- Allocated budget & budget utilisation %
- Recovery summaries (%)
- Staff cost share (%)
- Authorised financial comparison (`GET /finance/compare`)
- Authorised historical financial trends (`GET /finance/trends`)

## 2. Hard Security & Privacy Boundaries
- **Independent Permissions:** Gate all financial endpoints exclusively behind `finance.view`, `finance.compare`, and `finance.trends`. Never grant financial access via `tasks.*`, `admin.*`, or `analytics.*`.
- **Scope Enforcement:** Ordinary employees receive zero financial access by default. MD, CTO, managers, and administrators receive financial data strictly within their authorised `organisation`, `division`, `team`, or `project` scope (`403 Forbidden` otherwise).
- **No Individual Salary Exposure:** Never return individual employee salary records, bank details, or payslips (`PDR-01` pending), even when aggregate salary expenditure is authorised.
- **Availability States:** Explicitly distinguish valid `0`, `restricted`, `unavailable`, and `missing` states.

## 3. Source System Integration & Reporting Boundary
- **Ownership Boundary:** This application does **NOT** own payroll processing (`PDR-01` pending) or primary accounting/general-ledger transactions.
- **Recommended Boundary:** Implement a read-only **Financial Aggregation & Reporting Boundary** (scheduled sync or read-only view/projection from SCIPL's authoritative HRMS/payroll/accounting ERP into `FinancialScopeAggregates`), avoiding duplication of payroll master records.
- **Unresolved Integration Requirements:** Exact upstream ERP/HRMS/accounting source tables/APIs, fiscal-year cutoff rules, currency conversion, and official recovery/budget/staff-cost-share calculation formulas remain unresolved until Phase 6A/6B backend discovery.
