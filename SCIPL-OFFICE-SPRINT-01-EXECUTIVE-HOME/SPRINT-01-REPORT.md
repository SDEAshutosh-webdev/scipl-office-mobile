# SCIPL Office — Sprint 1: Executive Home Report

**Date:** 2026-12-14  
**Status:** Complete — Stopped for Product Owner Design Feedback

## 1. Carry-Forward Corrections Completed

1. **Zero Production Bundle Leakage:** Moved preview fixtures to `src/shared/preview/devUiPreview.dev.ts` and loaded them strictly inside `if (__DEV__ && previewActive)` via conditional `require`. Verified `METRO_LEAK_COUNT=0` and `WEB_LEAK_COUNT=0` in release bundles.
2. **Dev-Session API Blocking:** `apiClient.setDevMockSessionActive(true)` rejects real HTTP requests with `AppError(503, kind: 'dev_mock_blocked')`, preserved by the response error interceptor; `useDashboardHomeQuery`, `useDashboardInsightsQuery`, and `useFinancialSummaryQuery` disable remote queries when `sessionSource === 'dev_mock'`.
3. **Synthetic Preview ID Guard:** `isPreviewEntityId()` prevents `preview-*` IDs from reaching real repositories; preview card taps open a presentation-only `BottomSheet`.
4. **Web Dev Detection:** Fixed `web/vite.config.mjs` to `const isDev = command === 'serve' && mode === 'development'`, ensuring staging/custom `vite build` modes always set `__DEV__ = false`.

## 2. Executive Home & Shared Components

- Added `DepartmentSummaryCard` (`src/features/dashboard/components/DepartmentSummaryCard.tsx`) for **Site, GIS, HR, and IT** department cards immediately below the 4 Division cards (`Pune`, `Nashik`, `Konkan`, `Amravati & CSN` in `devUiPreview.dev.ts`).
- Added 4-tile **Executive Workforce Overview** (`Projects`, `Total Staff`, `Extra`, `Unutilised` — displaying `'—'` when unavailable from backend, never fake zero).
- Extended `dashboardFilter.store.ts` with `departmentId` and wired unified Division, Department, and Project `FilterChips` in `HomeScreen.tsx`.
- Added `previewData` support to `ExecutiveFinancialSection` (`PDR-10` finance summary).

## 3. Verification & Evidence

- `npx tsc --noEmit`: **PASS** (`0`)
- `npm run lint`: **PASS** (`0`, 0 errors/warnings)
- `npx jest --no-coverage`: **PASS** (**20/20 suites, 109/109 tests**, `0`)
- `npm run web:build`: **PASS** (`0`)
- Metro Android release bundle: **PASS** (`0`)
- Bundle leak check: **PASS** (`METRO_LEAK_COUNT=0`, `WEB_LEAK_COUNT=0`)
- Android `assembleDebug assembleRelease`: **PASS** (`0`, `2m 9s`)
- Web screenshots (clearly labelled **web**, not native iPhone): `screenshots/web-login-402x874.png`, `screenshots/web-login-390x844.png`
- Physical Android device & iOS: **BLOCKED** (no device attached / Windows host)
