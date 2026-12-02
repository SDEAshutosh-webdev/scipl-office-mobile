# SCIPL Office — Final Design and User-Flow Backlog (Deferred)

**Status:** RECONCILED WITH 2026-12-02 PRODUCT OWNER DECISION AMENDMENT (See [PRODUCT-DECISION-REGISTER.md](./PRODUCT-DECISION-REGISTER.md); UI layouts remain frozen except approved `PDR-10` permission-scoped aggregate financial cards)
**Target Execution Gate:** **Phase 6** — Claude design and user flows (after Engineering Hardening Phase 5, and before Phase 6A Final API contracts, Phase 6B Backend integration, and Phase 7 Production validation).

---

## 1. Freeze Policy

Per Technical Lead & Product Owner direction:
- **Do not** implement visual redesigns, layout changes, or new user-flow modifications during Phases 2A–5.
- Preserve all reusable UI architecture so final design updates can be applied cleanly without business-logic churn:
  - **Primitives:** `AppText`, `Box`, `Row`, `Stack`, `AppButton`, `AppIconButton`, `AppPressable`, `AppIcon`, `Badge`, `Divider`, `ProgressBar`
  - **Shared Components:** `KpiStrip`, `PeriodSelector`, `SearchBar`, `SectionHeader`, `HorizontalCardList`, `InfoGrid`, `StatusBadge`, `SegmentedTabs`, `AttachmentList`, `ConfirmationDialog`, `Skeleton`, `EmptyState`, `ErrorState`, `Avatar`, `Toast`
  - **Layouts & Forms:** `ScreenLayout`, `DashboardLayout`, `DetailLayout`, `ListLayout`, `FormLayout`, `SettingsLayout`, `AuthenticationLayout`, `BottomSheetLayout`, React Hook Form + Zod wrappers
  - **Tokens & Navigation:** Theme semantic tokens (`ThemeContext`), `RootNavigator`, `MainTabNavigator`, and capability-driven navigation registry

---

## 2. Deferred UX & User-Flow Change Intake

*(Items will be populated by the Product Owner. No unrequested features are assumed here.)*

| ID | Area / Screen | Proposed Change Summary | Contract / Business-Rule Impact? | Technical Lead Review Status |
| :--- | :--- | :--- | :---: | :--- |
| `UX-01` | *(Pending PO input)* | Reserved for Home / Executive KPI & widget layout refinements | TBD | Pending |
| `UX-02` | *(Pending PO input)* | Reserved for Task Assignment / Quick / Bulk / Recurring flow refinements | TBD | Pending |
| `UX-03` | *(Pending PO input)* | Reserved for Division / Team / Project / Employee drill-down & tab adjustments | TBD | Pending |
| `UX-04` | *(Pending PO input)* | Reserved for Notification inbox & deep-link flow refinements | TBD | Pending |

---

## 3. Early Technical-Lead Review Criteria (Contract & Business-Rule Impact)

Any proposed flow change in Section 2 **must** be flagged for early Technical Lead + Backend Developer review if it alters:
1. **OpenAPI Wire Contracts:** New fields, filter parameters, cursor pagination shapes, or endpoints beyond `openapi-draft.json` (and the 6 decisions in [API-CONTRACT-GAP-MATRIX.md](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/docs/audits/API-CONTRACT-GAP-MATRIX.md)).
2. **Task Workflow State Machine:** Changes to task statuses (`Assigned`, `InProgress`, `Hold`, `InReview`, `QA`, `Closed`, `Reopened`), `allowedActions`, or review/QA transitions.
3. **Authorization & Scope:** Changes to workspace `scopeKind`, `capabilities`, `dashboardWidgets`, or actor/assignee permissions.
4. **KPI & Attendance Definitions:** Changes to the six KPI definitions (`Total`, `Open`, `Closed`, `Hold`, `Reopen`, `Done %`) or attendance summary calculations (which remain server-authoritative).
5. **Security & Offline Rules:** Any flow touching authentication, OTP, biometrics, app-lock, attachment scanning, or offline queueable actions.
