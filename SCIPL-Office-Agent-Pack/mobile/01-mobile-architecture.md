# Mobile & Web Frontend Architecture (`proapp`, rev `b17cc7e` + M0/M1)

- **Stack:** Bare React Native Community CLI `0.88.1`, React `19.3.0`, strict TypeScript, New Architecture, Hermes, Metro, React Navigation, TanStack Query, Zustand, React Hook Form + Zod, Vite + `react-native-web` (`web/`).
- **Module Layout:** `src/{app,navigation,core,design-system,engines,native,features,shared,contracts,i18n}`.
- **API Transport:** Centralized Axios `apiClient` (`src/core/api/client.ts`) + `backendEnvelope.ts` (`ApiResponse<T>`, `PagedResult<T>`, `BaseQueryParameters`). No runtime mock business data; `ENABLE_DEV_MOCK_LOGIN` is `__DEV__`-only and blocked from calling authenticated backend APIs.
- **Native Engines (`src/engines/` & `src/native/adapters/`):** Operation-ownership & generation-fenced adapters for Secure Storage (`react-native-keychain` on native, in-memory-only on web), Biometrics, Audio/Haptics feedback, Voice recording, Attachments, Offline SQLite, Sync outbox, and Notifications.
- **Authorization & Navigation:** Single capability-driven `navigationRegistry.ts` + `RouteGuard.tsx` inside the unified app (no separate Super Admin app).
