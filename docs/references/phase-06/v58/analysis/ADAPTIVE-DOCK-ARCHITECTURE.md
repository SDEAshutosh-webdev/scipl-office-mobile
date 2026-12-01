# Gate 7 — Adaptive Dock Navigation Pill Architecture

**Date:** 2026-12-01  
**Status:** IMPLEMENTED & VERIFIED (15/15 mounted acceptance scenarios passing)

---

## 1. Overview

The Adaptive Dock Navigation Pill replaces static tab-bar configuration with a central, capability-driven navigation registry (`src/navigation/navigationRegistry.ts`) and a reusable floating pill component (`src/navigation/AdaptiveDockBar.tsx`) integrated into `src/navigation/MainTabNavigator.tsx`.

---

## 2. Architecture & Design

- **Central Navigation Registry & Route Guards (`src/navigation/navigationRegistry.ts`, `src/navigation/RouteGuard.tsx`):**
  - Defines typed `DockDestinationDefinition` entries (`HomeTab`, `TasksTab`, `AttendanceTab`, `PeopleTab`, `AlertsTab`, `CompareTab`, `TrendsTab`, `ProfileTab`) and `ROUTE_CAPABILITY_MATRIX`.
  - Baseline authenticated destinations: `HomeTab` and `ProfileTab`. Protected destinations (`TasksTab`, `AttendanceTab`, `PeopleTab`, `AlertsTab`) require explicit capabilities — never inferred from `dashboard.view` or `divisions.view`.
  - Removed `hideWhenExecutiveOrgScope`; multi-role employees receive the deduplicated union of all authorised destinations. Unimplemented `CompareTab`/`TrendsTab` remain excluded (`availableInCurrentBuild: false`).
  - Independent `<RouteGuard routeName="..." />` wraps protected tabs, nested stack routes (`HomeNavigator`, `TaskNavigator`, `PeopleNavigator`, `ProfileNavigator`), and deep links so dock visibility is never relied upon as authorisation.
  - Enforces a maximum of **5 dock slots** (`MAX_PRIMARY_DOCK_SLOTS = 5`) with `More` overflow sheet for `>5` authorised destinations.

- **Floating Adaptive Pill & Layout Clearance (`src/navigation/AdaptiveDockBar.tsx`, `src/design-system/tokens/motion.ts`):**
  - **Animated Transitions:** `DockItemButton` drives `backgroundColor`, `paddingHorizontal`, and `transform: [{ scale }]` from `Animated.Value` (`Animated.timing` 180ms, instant when `AccessibilityInfo.isReduceMotionEnabled()` is true).
  - **Responsive & Accessible:** Adapts to `useWindowDimensions().width` (`< 360px` compact mode), `PixelRatio.getFontScale()`, `maxFontSizeMultiplier={1.3}` for readable Marathi/English labels, and `useSafeAreaInsets().bottom`.
  - **Keyboard & Form-Route Hiding:** Automatically hides when the software keyboard opens (`Keyboard.addListener`) or when full-screen form routes (`AssignTask`, `BulkAssign`, `RecurringAssign`) are active; Android back closes the overflow `Modal` via `onRequestClose`.
  - **Shared Dock Clearance:** `DOCK_CLEARANCE_HEIGHT` (`getDockClearance`) applied across `ScreenLayout`, `DashboardLayout`, `DetailLayout`, and `FormLayout` so content, list items, and submit controls are never obscured.
