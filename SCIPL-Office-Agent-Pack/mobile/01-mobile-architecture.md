# Bare React Native application architecture

## Repository structure
```text
scipl-office-mobile/
  android/  ios/  App.tsx  index.js
  metro.config.js  babel.config.js  tsconfig.json  eslint.config.js  package.json
  src/
    app/ App.tsx bootstrap.ts providers/{App,Session,Query,Theme,Feedback}Provider.tsx
    navigation/ RootNavigator.tsx AuthNavigator.tsx MainTabNavigator.tsx
                TaskNavigator.tsx AdminNavigator.tsx navigation.types.ts
                navigation.registry.ts linking.config.ts
    core/ api/ auth/ query/ storage/ database/ security/ network/ lifecycle/
          config/ errors/ telemetry/
    design-system/ tokens/ themes/ primitives/ components/ layouts/ forms/
                   feedback/ patterns/ icons/
    engines/ feedback/ permissions/ notifications/ realtime/ sync/ attachments/ voice/ app-lock/
    native/ adapters/ specs/
    features/ auth/ dashboard/ divisions/ teams/ projects/ employees/ organisation/
              tasks/ attendance/ notifications/ search/ administration/ profile/
    shared/ hooks/ utilities/ validation/ types/
    contracts/generated/ i18n/{en,mr}.json
  assets/ sounds/ fonts/ mascots/ illustrations/ animations/
  tests/ unit/ integration/ architecture/ e2e/
  docs/ architecture/ adr/
```
`App.tsx` root forwards to composition root; only root registers RN AppRegistry. Build native dependencies via autolinking; no Metro hacks, no copied Expo routing, no WebView. Native architecture Fabric, TurboModules, JSI, Codegen, Yoga, Hermes are RN internals, not app business layers. Use existing maintained libraries; custom TurboModule only for missing capability with native tests. Platform-specific files `.ios.ts`/`.android.ts` live under native adapters, not copied screens.

## Feature structure (tasks example)
```text
features/tasks/
  screens/ TaskListScreen.tsx TaskDetailScreen.tsx AssignTaskScreen.tsx
  components/ TaskCard.tsx TaskKpiStrip.tsx TaskSummaryCard.tsx TaskActionBar.tsx
              TaskTimeline.tsx TaskComments.tsx TaskAttachments.tsx TaskScheduleFields.tsx
  hooks/ useTasks.ts useTaskDetails.ts useAssignTask.ts useTaskActions.ts useTaskFilters.ts
  data/ task.repository.ts task.mapper.ts task.query-keys.ts
  domain/ task.types.ts task.presentation-rules.ts
  forms/ assign-task.schema.ts assign-task.defaults.ts
  tests/ index.ts
```
Use case hook is ViewModel: consumes repository query/mutation, exposes typed state, permissions, action callbacks; screen composes presentational components. Pure formatters/domain helpers testable without RN. Do not replicate server state machine locally. `index.ts` is narrow public interface; no private cross-feature imports. Small features omit unnecessary directories. Route params only IDs and typed filters, never entire record/token. Error boundaries around feature routes; skeleton/empty/error/retry shared.

## Dependency shortlist (validate exact versions before install)
| Concern | Candidate |
|---|---|
| Navigation | @react-navigation/native, native-stack, bottom-tabs, react-native-screens, safe-area-context |
| Server state | @tanstack/react-query, Axios, generated OpenAPI TS types |
| Local state / forms | zustand, react-hook-form, zod |
| Motion / gestures | react-native-reanimated, react-native-gesture-handler, @gorhom/bottom-sheet |
| Lists / icons | @shopify/flash-list, react-native-svg, lucide-react-native |
| Mascot | lottie-react-native or approved static/vector fallback |
| Audio / voice | react-native-nitro-sound (candidate; verify recording and short playback performance) |
| Haptics | react-native-haptic-feedback or small native adapter |
| Secure storage / biometrics | react-native-keychain + platform local authentication adapter |
| Preferences / DB | react-native-mmkv; @op-engineering/op-sqlite for offline drafts |
| Network / permissions | @react-native-community/netinfo, react-native-permissions |
| Camera / picker | react-native-vision-camera, @react-native-documents/picker |
| Push / local notifications | React Native Firebase Messaging, Notifee |
| Real-time | @microsoft/signalr |
| Localization | i18next, react-i18next |
| Tests | Jest, RN Testing Library, Maestro (or Detox), component playground/Storybook |

Package names are candidate choices, not a verified compatibility matrix. Confirm New Architecture, RN/React peer versions, Android min/target SDK, Kotlin/Gradle/AGP/JDK, iOS minimum/Xcode/CocoaPods, license, maintenance and native release builds. Lock exact versions and commit lockfiles; introduce per slice. Use Community CLI with explicit RN version after compatibility review. `npx @react-native-community/cli@latest init SCIPLOffice` is only illustrative bootstrap; pin CLI in CI. Android via Gradle and Metro in dev; iOS on Mac via Bundler/CocoaPods/Xcode. No Expo dependency required.

## Navigation / lifecycle
Root state: boot -> unauthenticated -> OTP -> authenticated but locked -> workspace selected -> active. Conditional auth/root stack; do not navigate manually into protected route before session + scope validated. Register known route identifiers and capability predicates. Use native stacks and bottom tabs; nested task/admin stacks only where useful. Workspace switch cancels requests, isolates old cache, resets unauthorized navigation state, and reconnects SignalR. Deep link notification ID is untrusted, validate target via API. Preserve local context across ordinary back. AppState foreground triggers session check, query focus refresh, notifications recovery and feedback resources; background locks after approved interval, closes/suspends resources appropriately.

## State ownership and networking
TanStack Query owns remote data and query/mutation lifecycle; Zustand holds preferences/UI configuration only. Form state in RHF. Secure storage for refresh/session secrets, access token in memory where practical. Query key: ['account', accountId, 'workspace', workspaceId, permissionVersion, 'tasks', 'list', normalizedFilters]. Stable filter serialization, AbortSignal cancellation, request epoch guard. Never globally persist raw remote data by default. Refetch on focus/online via AppState and NetInfo; use scoped invalidation after commits, not optimistic closure/approval. Central Axios client handles base URL, access token, correlation, ProblemDetails; single-flight refresh on 401, no infinite retry; no automatic mutation retry without stable idempotency key. 403 revalidates capabilities, 409/412 refreshes stale resource, 429 respects Retry-After. Typed errors map to forms and shared toast. No token in query keys or logs.

## Offline policy
Store drafts and minimal authorized cache with scope+TTL and encryption/retention decisions. SQLite outbox records local mutation ID/idempotency key, workspace, payload, expected version, attempts, next retry, status; no credentials. Revalidate session+scope on replay, do not replay under different workspace. Retain recoverable conflict for user review, backoff on transient failure; don't endlessly retry forbidden/invalid. Bulk, recurrence submit, permission changes, QA/close online only. Draft/queued state is not success. Background transfer only within OS capabilities; worker on server handles actual recurrence/notification. Clear sensitive cache and stop queues on logout/revocation.
