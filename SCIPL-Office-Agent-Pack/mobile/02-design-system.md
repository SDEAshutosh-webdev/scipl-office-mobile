# Design System & Bilingual UI (`proapp`)

- **Theme & Primitives (`src/design-system/`):** Semantic light/dark themes, `AppText` (with Devanagari typography via `resolveTypographyStyle`), `AppButton`, `AppIconButton`, `AppPressable`, `AppIcon`, `Badge`, `Divider`, `Skeleton`, `EmptyState`, `ErrorState`, `ConfirmationDialog`, `BottomSheet`, `SearchBar`, `FilterChips`, `ListLayout`, `FormLayout`, `ScreenLayout`.
- **Master-Management Patterns (`src/features/masters/components/`):**
  - `MasterListShell`: Compact header with real API `totalCount` (never `0` when missing), debounced `SearchBar`, Active/Inactive/All `FilterChips`, responsive mobile cards vs wide web (`>= 900px`) tabular layout, pagination controls, and pull-to-refresh.
  - `MasterFormSheet`: Keyboard-aware `BottomSheet` with `FormError`, `FormFooter`, duplicate-submission lock, and unsaved-changes confirmation.
- **Localization:** Mandatory English (`en.json`) and Marathi (`mr.json`) parity via reactive `useTranslation()` and `useLanguageStore`. Backend-authored record names and business codes are preserved without auto-translation.
