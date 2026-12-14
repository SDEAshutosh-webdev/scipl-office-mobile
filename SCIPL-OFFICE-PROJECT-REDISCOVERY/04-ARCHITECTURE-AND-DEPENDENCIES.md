# 04 — Architecture and Dependencies

## 1. Core Stack (Verified from `package.json` & `android/gradle.properties`)

| Layer | Technology / Version | Configuration Evidence |
|---|---|---|
| Framework | Bare React Native Community CLI `0.88.1` (`@react-native-community/cli@20.2.0`) | `package.json` |
| React / DOM | `react@19.3.0`, `react-dom@19.3.0`, `react-native-web@0.21.4` | `package.json` (web target added in `2778a3f`) |
| TypeScript | `typescript@^5.6.3` (strict mode enabled in `tsconfig.json`) | `package.json`, `tsconfig.json` |
| Native Architecture | New Architecture (`newArchEnabled=true`), Hermes (`hermesEnabled=true`) | `android/gradle.properties:3-4` |
| Navigation | `@react-navigation/native@^7.0.14`, `@react-navigation/native-stack@^7.0.14`, `@react-navigation/bottom-tabs@^7.0.14`, `react-native-screens@4.30.1` | `package.json`, `src/navigation/` |
| Server State | `@tanstack/react-query@^5.62.7` | `package.json`, `src/core/query/client.ts`, `keys.ts` |
| Client State | `zustand@^5.0.2` (session, dashboard filters, notifications, sync, preferences, feedback) | `package.json`, `src/engines/`, `src/features/dashboard/stores/` |
| Forms & Validation | `react-hook-form@^7.54.1`, `zod@^3.24.1` | `package.json`, `src/shared/validation/`, `src/contracts/unifiedProfile.ts` |
| HTTP Client | `axios@^1.7.9` wrapped by `ApiClient` | `src/core/api/client.ts` |
| Secure Storage | `react-native-keychain@11.0.0` (Android Keystore / iOS Keychain; in-memory `Map` on web) | `src/native/adapters/secureStorage.adapter.ts`, `.web.ts` |
| Icons / Vector | `lucide-react-native@1.83.0`, `react-native-svg@15.15.5` | `package.json` |

## 2. Actual Architecture Dependency Diagram

```mermaid
flowchart TD
  App["src/app/App.tsx"] --> Nav["src/navigation/* (Root, MainTab, Stacks, RouteGuard, AdaptiveDockBar)"]
  Nav --> Screens["src/features/*/screens/*"]
  Screens --> Hooks["src/features/*/hooks/* (TanStack Query)"]
  Screens --> DS["src/design-system/*"]
  Screens --> Engines["src/engines/* (session, sync, offline, voice, attachments, feedback, notifications, realtime, app-lock)"]
  Hooks --> Repos["src/features/*/repositories/*.repository.ts"]
  Repos --> ApiClient["src/core/api/client.ts (Axios + AbortController + Refresh)"]
  ApiClient --> Config["src/core/config/index.ts (.env)"]
  Engines --> Adapters["src/native/adapters/*.adapter.ts (.web.ts for Web)"]
  Adapters --> Native["Android Kotlin / iOS Obj-C Modules & react-native-keychain"]
  Screens --> Workflow["src/shared/workflow/*"]
  Engines --> AuthZ["src/core/auth/authorization.ts"]
```

## 3. Architectural Patterns & Deviations from Approved Baseline

1. **Feature-First & Layer Boundaries (`tests/unit/architecture-boundaries.test.ts`):**
   - Preserved and passing: `core/`, `design-system/`, and `shared/` do not import `features/`. `NativeModules` is isolated to `src/native/adapters/`.
2. **Deviation #1 — Web Target Added (`2778a3f`):**
   - `web/` (Vite 8.4.2 + `react-native-web@0.21.4`) was added without updating `AGENTS.md` / ADRs. Native capabilities (biometrics, voice) fail closed on web (`biometric.adapter.web.ts`, `voice.adapter.web.ts`); `secureStorage.adapter.web.ts` uses an in-memory `Map` (sessions do not survive page reload).
3. **Deviation #2 — `LoginScreen.tsx` Direct Dev-Mock Import (`2778a3f`):**
   - `LoginScreen.tsx:62` dynamically imports `../devMockLogin.dev` when `__DEV__ && appConfig.enableDevMockLogin` is true, bypassing `auth.repository.ts` and `apiClient` for OTP login.
4. **Deviation #3 — `notification.service.ts` Direct `apiClient` Calls:**
   - `notification.service.ts:46,55,63` calls `apiClient` directly instead of going through `notification.repository.ts`, duplicating endpoint calls.
5. **Deviation #4 — `attachment.service.ts` Upload Provider:**
   - Uses `MultipartAttachmentUploadProvider` (`src/engines/attachments/attachmentUpload.provider.ts`) calling `apiClient.post('/attachments/upload')` directly, while `task.repository.ts:125` also defines `uploadAttachment` posting JSON metadata to `/attachments/upload`.
