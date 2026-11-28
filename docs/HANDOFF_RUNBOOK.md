# SCIPL Office — Mobile Engineering Handoff & Runbook

## 1. Executive Summary
The SCIPL Office mobile application is developed with bare **React Native Community CLI 0.78**, **React 19**, **TypeScript strict mode**, **Hermes**, and the **React Native New Architecture** (Fabric & TurboModules).

The application features:
- Unified role-agnostic Home screen driven by server-authorized capability evaluation.
- Strictly ordered single-row KPI sequence: **Total | Open | Closed | Hold | Reopen | Done %**.
- Fast, accessible navigation with React Navigation v7 Native Stack and Bottom Tabs.
- Central HTTP client (`apiClient`) with transparent mock transport and live ASP.NET Core API cutover flags.
- Hardware-backed secure storage via Keyring/Keystore adapters with single-flight mutex token refresh.
- Biometric app lock (Face ID / Fingerprint / PIN fallback) with inactivity timeout.
- Sathi native feedback engine coordinating bundled audio (`sound_assign.aac`, `sound_complete.aac`, etc.), haptics, and non-blocking action toasts.
- Offline transactional mutation outbox with automatic replay and conflict handling.

---

## 2. Quick Start for Developers

### Prerequisites
- Node.js >= 20.x (tested on v24.13.0)
- npm >= 10.x
- JDK 17 (`JAVA_HOME` pointing to JDK 17)
- Android SDK 35 (`compileSdkVersion 35`, `targetSdkVersion 35`, `minSdkVersion 24`)
- macOS with Xcode 16+ and CocoaPods for iOS builds

### Running Locally on Android Device / Emulator
```bash
# 1. Check local environment health
npm run doctor

# 2. Start Metro bundler
npm start

# 3. In a separate terminal, forward device ports (important for physical devices)
npm run adb:reverse
# (maps adb reverse tcp:8081 tcp:8081 and tcp:5000 tcp:5000 for backend API)

# 4. Build and deploy debug APK to connected device
npm run android
```

### Running on iOS (macOS host)
```bash
# 1. Install CocoaPods dependencies
cd ios && pod install && cd ..

# 2. Run on iOS Simulator or connected iPhone
npx react-native run-ios
```

---

## 3. Testing & Quality Assurance Suite

All verification tests run in pure CI without requiring a running Metro server:

```bash
# 1. Strict TypeScript typecheck (zero errors)
npm run typecheck

# 2. ESLint flat config validation
npm run lint

# 3. Complete unit and integration test suite
npm test

# 4. Test suite with code coverage
npm run test:coverage
```

### Test Suite Inventory:
- `tokens.test.ts`: Semantic colors, spacing, radius, and typography tokens.
- `navigation.test.ts`: Deep linking schemes (`sciploffice://`) and route configuration.
- `feedback.test.ts`: Sathi audio chimes, haptics, and toast event dispatching.
- `dashboard.test.ts`: KPI calculations, daily summaries, and Home section reordering.
- `divisions.test.ts`: Division hierarchy, leadership information, and attendance counts.
- `tasks.test.ts`: Single, bulk, and recurring task workflows and state transitions.
- `notifications.test.ts`: Actionable notifications and unread badge synchronization.
- `session.test.ts`: Secure storage, token rotation, workspace isolation cache purge, and logout.
- `appLock.test.ts`: Inactivity lock timeout and biometric unlock integration.
- `realtime.test.ts`: SignalR event invalidation for tasks, KPIs, and notifications.
- `sync.test.ts`: Offline mutation outbox queuing, idempotency headers, and auto-drainage.
- `api.test.ts`: RFC 7807 ProblemDetails parsing and Axios interceptor error handling.

---

## 4. Production Release Build Commands

### Android Release APK & AAB
```bash
cd android

# Clean previous build artifacts
.\gradlew.bat clean

# Assemble release APK
.\gradlew.bat assembleRelease

# Output APK path:
# android/app/build/outputs/apk/release/app-release.apk

# Generate Android App Bundle for Google Play / Internal App Sharing:
.\gradlew.bat bundleRelease

# Output AAB path:
# android/app/build/outputs/bundle/release/app-release.aab
```

### iOS Release Archive
```bash
cd ios
bundle exec pod install
xcodebuild -workspace SCIPLOffice.xcworkspace -scheme SCIPLOffice -configuration Release archive -archivePath build/SCIPLOffice.xcarchive
```

---

## 5. Backend Developer Integration Contract

To connect the mobile client to the live ASP.NET Core backend:

1. In `src/core/config/index.ts`, set:
   ```typescript
   export const appConfig = {
     apiBaseUrl: 'https://api.office.scipl.com/api/v1',
     useMockApi: false, // Switch from development fixtures to live API
     timeoutMs: 15000,
   };
   ```
2. The backend must supply:
   - `x-correlation-id` echo in response headers.
   - RFC 7807 `ProblemDetails` on 4xx/5xx responses.
   - Standard JWT Bearer token with expiration and rotation via `POST /auth/refresh`.
   - SignalR hub at `/hubs/scipl-events` emitting `TaskUpdated`, `KpiChanged`, and `NotificationReceived`.
