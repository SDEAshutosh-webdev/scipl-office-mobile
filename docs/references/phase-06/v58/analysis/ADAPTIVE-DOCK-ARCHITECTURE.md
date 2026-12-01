# Gate 7 — Adaptive Dock Navigation Pill Architecture

**Date:** 2026-12-01  
**Status:** IMPLEMENTED & VERIFIED (15/15 mounted acceptance scenarios passing)

---

## 1. Overview

The Adaptive Dock Navigation Pill replaces static tab-bar configuration with a central, capability-driven navigation registry (`src/navigation/navigationRegistry.ts`) and a reusable floating pill component (`src/navigation/AdaptiveDockBar.tsx`) integrated into `src/navigation/MainTabNavigator.tsx`.

---

## 2. Architecture & Design

- **Central Navigation Registry (`src/navigation/navigationRegistry.ts`):**
  - Defines typed `DockDestinationDefinition` entries (`HomeTab`, `TasksTab`, `CompareTab`, `TrendsTab`, `AlertsTab`, `PeopleTab`, `AttendanceTab`, `ProfileTab`).
  - Evaluates `resolveDockNavigation(auth, unreadAlertsCount)` using unified session capabilities (`canSee`, `canAccess`) across any combination of roles (`MD`, `CTO`, `Division Manager`, `Project Manager`, `Team Lead`, `Developer`, `Tester`, `Surveyor`, `Admin`, `Super Admin`, or custom scoped roles) without duplicate destinations.
  - Enforces a maximum of **5 dock slots** (`MAX_PRIMARY_DOCK_SLOTS = 5`): when more than 5 authorised destinations exist, slots 1–4 display the highest-priority items and slot 5 renders a `More` overflow trigger opening an accessible overflow sheet.
  - Marks future V58 analytics tabs (`CompareTab`, `TrendsTab`) with `availableInCurrentBuild: false` (rendering honest `UnavailableModuleScreen` placeholders when opened).

- **Floating Adaptive Pill (`src/navigation/AdaptiveDockBar.tsx`):**
  - **Active vs. Inactive Items:** Active destination expands into a highlighted pill (`theme.accentSoft` background + icon + localized label); inactive destinations render compact icon-only touch targets (`>= 48x48dp`).
  - **Motion & Accessibility:** Uses `Animated.timing` for smooth transitions and respects OS `AccessibilityInfo.isReduceMotionEnabled()` (instant snap and `animationType="none"` on overflow `Modal`).
  - **Theming & Safe Area:** Uses `useAppTheme()` light/dark semantic tokens and `useSafeAreaInsets()` (`bottom = Math.max(insets.bottom, 8) + 6`).
  - **Badges & Feedback:** Renders unread alerts badge strictly for authorised `AlertsTab` (capped at `99+`) and triggers subtle selection haptic feedback (`hapticAdapter.trigger('selection')`) when `hapticEnabled` is on.
  - **Permission Revocation Fallback:** If the active route is no longer in `allAuthorised` after a permission change, `useEffect` safely redirects to `safeFallbackRoute` (`HomeTab`).
