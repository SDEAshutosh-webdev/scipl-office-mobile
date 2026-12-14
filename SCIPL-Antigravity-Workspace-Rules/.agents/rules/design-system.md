---
trigger: always_on
description: Shared UI, responsive master-management layouts, Marathi typography and accessibility
---
# Design system rules

- **Visual Design Authority:** Preserve the approved compact native experience and semantic theme tokens in `src/design-system/`. No unsolicited redesigns, generic AI-generated dashboards, oversized decorative cards, or database-record-style layouts.
- **Shared Primitives & Components:** Reuse `AppText`, `Box`, `Row`, `Stack`, `AppButton`, `AppIconButton`, `AppPressable`, `AppIcon` (backed by `lucide-react-native` + `react-native-svg`), `Badge`, `Divider`, `KpiStrip`, `PeriodSelector`, `SearchBar`, `SectionHeader`, `FilterChips`, `SegmentedTabs`, `StatusBadge`, `ConfirmationDialog`, `BottomSheet`, `Skeleton`, `EmptyState`, `ErrorState`, `Avatar`, `Toast`. Never use placeholder empty `View` icon wrappers, hardcoded Profile fallback identities, or production debug routes.
- **Shared Layouts & Forms:** Reuse `ScreenLayout`, `DashboardLayout`, `DetailLayout`, `ListLayout`, `FormLayout`, `AuthenticationLayout`, `BottomSheetLayout`, and `src/design-system/forms/` (`FormTextInput`, `FormSelect`, `FormSearchSelect`, `FormSwitch`, `FormTextArea`, `FormError`, `FormFooter`) with React Hook Form + Zod.
- **Responsive Master-Management Layouts:**
  - On mobile, render compact list rows or purposeful cards with clear status badges and concise metadata—never force horizontal scrolling through desktop data grids.
  - On wider web layouts, adapt cleanly (e.g., multi-column or structured tabular rows) where it improves administrator productivity.
  - Include compact title, real API record count (never represent missing counts as zero), search, Active/Inactive/All filter chips, supported sort controls, pagination/incremental loading, primary create action, and authorized edit/lifecycle actions.
- **Reusable CRUD & Form Patterns:** Use consistent create/edit forms/sheets with required-field indicators, inline validation, keyboard-aware layout, searchable parent selectors, preserved values on API error, duplicate-submission prevention, unsaved-change protection where needed, and server-confirmed success feedback.
- **Honest States:** Loading, empty, error, restricted (unauthorized), and unavailable (backend offline / dev-mock blocked) states must be clearly distinguishable.
- **Accessibility & Localization:** Support EN/MR localization, Marathi Devanagari typography (`resolveTypographyStyle` / `AppText`), screen-reader labels, contrast, 44pt iOS / 48dp Android touch targets, safe areas, and keyboard behavior.
