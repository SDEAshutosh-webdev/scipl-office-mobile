# Section 01 — Executive Summary & Canonical Product Decision Register

**Document Set:** `SCIPL-OFFICE-BACKEND-DEVELOPMENT-KIT` (Sections 01–13)  
**Effective Date:** 2026-12-02  
**Status:** Reconciled with Product Owner Official Decision Amendment (2 December 2026)

## 1. Purpose
This kit provides the ASP.NET Core (`.NET 10 LTS`) and SQL Server engineering blueprint for the SCIPL Office backend, aligned with the frozen React Native frontend baseline (`SCIPL-OFFICE-FRONTEND-BASELINE-FROZEN.zip`) and the canonical [PRODUCT-DECISION-REGISTER.md](../product/PRODUCT-DECISION-REGISTER.md).

## 2. Official Product Decision Status
| ID | Policy Area | Status | Boundary Classification |
|---|---|---|---|
| **PDR-01** | Payroll processing scope | **PENDING** | Excluded — do not implement payroll processing, disbursement, or payslips |
| **PDR-02** | Workflow selection | **APPROVED (2026-12-02)** | Approved policy; per-org task-type mapping table configurable |
| **PDR-03** | Task priority | **APPROVED (2026-12-02)** | Approved policy; numerical thresholds configurable (prototype rules not immutable) |
| **PDR-04** | Self-approval & SoD | **APPROVED (2026-12-02)** | Approved policy; explicit exception config rules remain organisation-configurable |
| **PDR-05** | Recurring tasks & calendars | **APPROVED (2026-12-02)** | Approved policy; calendar scope & holiday conflict resolution remain unresolved details |
| **PDR-06** | Performance calculation | **APPROVED (2026-12-02)** | Approved architecture (backend-authoritative); exact metric formulas remain subject to approval |
| **PDR-07** | Hold & extension requests | **APPROVED (2026-12-02)** | Approved policy; escalation timeout remains configurable |
| **PDR-08** | Checklist / dependency / subtask gate | **PENDING** | Unresolved — do not enforce unapproved hard-blocking rules |
| **PDR-09** | Multiple assignees & batches | **APPROVED (2026-12-02)** | Approved policy; independent tasks linked by `assignmentBatchId` |
| **PDR-10** | Executive financial insights | **APPROVED (2026-12-02)** | Approved policy; source ERP/accounting integration & metric formulas remain unresolved |

## 3. Authority Separation
- **Approved Architecture:** Modular monolith, Vertical Slice use cases, Clean Architecture, EF Core + Dapper, SignalR, `.NET Worker Service`, transactional outbox, scoped RBAC.
- **Provisional Wire Contracts:** `docs/contracts/openapi.yaml` and `docs/backend-handover/*.md` remain provisional until Phase 6A joint contract freeze.
- **Unresolved Business Policy:** `PDR-01`, `PDR-08`, and subordinate calculation/calendar/ERP integration rules documented in each section.
