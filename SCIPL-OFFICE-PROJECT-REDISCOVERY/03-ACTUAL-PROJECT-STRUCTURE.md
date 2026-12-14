# 03 — Actual Project Structure

## 1. Root Layout

- `src/` — TypeScript React Native application source (178 files).
- `tests/` — Jest test suites (16 unit test files, 1 helper, 1 mock).
- `web/` — Vite + `react-native-web` web target (`index.html`, `index.web.tsx`, `vite.config.mjs`, `shims/react-native-keychain.web.ts`).
- `android/` — Bare RN Android project (Gradle, Kotlin native modules under `android/app/src/main/java/com/sciploffice/`).
- `ios/` — Bare RN iOS project (`SCIPLOffice.xcodeproj`, `Podfile`, Objective-C native modules under `ios/SCIPLOffice/`).
- `scripts/` — Build, doctor, clean, ADB, contract generation, env loader (`load-env.js`), and web runner (`run-web.js`).
- `docs/` — ADRs (`adr/`), continuity (`agent-workflow/`), audits (`audits/`), backend specs (`backend-handover/`, `backend-development-kit/`), contracts (`contracts/`), product docs (`product/`), and design references (`references/phase-06/`).
- `diagnostics/` — Historical logs and Metro release bundles from prior phases.

## 2. `src/` Directory Breakdown

```text
src/
├── app/
│   └── App.tsx                          # Root providers: SafeArea, Theme, QueryClient, Toast host
├── contracts/                           # Domain & wire DTOs + Zod profile schema
│   ├── admin.ts, finance.ts, index.ts, models.ts, unifiedProfile.ts
├── core/
│   ├── api/                             # client.ts (Axios), idempotency.ts, periodParams.ts
│   ├── auth/                            # authorization.ts (hasAnyCapability, canAccessResource)
│   ├── config/                          # index.ts (env-driven appConfig)
│   ├── errors/                          # AppError.ts
│   ├── query/                           # client.ts (QueryClient), keys.ts
│   └── storage/                         # secureStorage.ts (Keychain/Keystore wrapper)
├── design-system/                       # Tokens, ThemeContext, 12 primitives, 16 components, 12 form controls, 8 layouts, playground
├── engines/                             # 11 stateful client engines
│   ├── app-lock/                        # appLock.service.ts
│   ├── attachments/                     # attachment.service.ts, attachmentUpload.provider.ts, attachment.types.ts
│   ├── feedback/                        # feedback.service.ts
│   ├── network/                         # network.service.ts, network.types.ts
│   ├── notifications/                   # notification.service.ts, notification.types.ts
│   ├── offline/                         # offline.migrations.ts, offline.service.ts
│   ├── preferences/                     # preferences.service.ts, preferences.types.ts
│   ├── realtime/                        # realtime.service.ts
│   ├── session/                         # session.service.ts
│   ├── sync/                            # sync.service.ts, sync.types.ts
│   ├── telemetry/                       # telemetry.service.ts, telemetry.types.ts
│   └── voice/                           # voice.service.ts, useVoiceRecording.ts, voice.types.ts
├── features/                            # 12 feature modules (screens, hooks, repositories, components, types)
│   ├── administration/                  # 6 screens (AdminMatrix, AuditLog, Delegation, Employee, Org, Role)
│   ├── analytics/                       # 2 screens (Compare, Trends)
│   ├── attendance/                      # 1 screen (Attendance)
│   ├── auth/                            # 2 screens (Login, AppLock) + devMockLogin.dev.ts
│   ├── dashboard/                       # 1 screen (Home) + 5 components + aiInsights.provider.ts + filter store
│   ├── divisions/                       # 1 screen (DivisionDetail)
│   ├── employees/                       # 2 screens (EmployeeDirectory, EmployeeDetail) + ScopedEmployeeSearchPicker
│   ├── finance/                         # ExecutiveFinancialCard + useFinance + finance.repository (PDR-10)
│   ├── notifications/                   # 1 screen (NotificationInbox)
│   ├── profile/                         # 1 screen (ProfileSettings)
│   ├── projects/                        # 2 screens (ProjectList, ProjectDetail)
│   ├── tasks/                           # 5 screens (TaskList, TaskDetail, AssignTask, BulkAssign, RecurringAssign) + 6 components
│   └── teams/                           # 2 screens (TeamList, TeamDetail)
├── i18n/                                # en.json, mr.json, index.ts
├── native/
│   ├── adapters/                        # 8 native adapters + 3 .web.ts overrides
│   └── diagnostics/                     # secureStorageHarness.dev.ts
├── navigation/                          # RootNavigator, MainTabNavigator, AdaptiveDockBar, RouteGuard, 5 stack navigators, linking, registry
└── shared/
    ├── hooks/                           # useAppState.ts, useDebounce.ts, useNetworkStatus.ts
    ├── utilities/                       # date.ts, formatting.ts
    ├── validation/                      # index.ts (Zod helpers)
    └── workflow/                        # workflowEngine.ts, workflowTemplates.ts, legacyTaskMapper.ts, workflow.types.ts
```

## 3. Native Modules Inventory

- **Android (`android/app/src/main/java/com/sciploffice/`):**
  - `AttachmentPackage.kt` / `NativeAttachmentModule.kt`
  - `FeedbackPackage.kt` / `NativeFeedbackAudioModule.kt` / `NativeFeedbackHapticModule.kt`
  - `NotificationPackage.kt` / `NativeNotificationModule.kt`
  - `OfflineDbPackage.kt` / `NativeOfflineDbModule.kt`
  - `VoicePackage.kt` / `NativeVoiceModule.kt`
  - `MainActivity.kt` (`FLAG_SECURE` enabled), `MainApplication.kt`
- **iOS (`ios/SCIPLOffice/`):**
  - `NativeAttachment.h/.m`, `NativeFeedbackAudio.h/.m`, `NativeFeedbackHaptic.h/.m`, `NativeNotification.h/.m`, `NativeOfflineDb.h/.m`, `NativeVoice.h/.m`, `AppDelegate.h/.mm` (privacy shield).
