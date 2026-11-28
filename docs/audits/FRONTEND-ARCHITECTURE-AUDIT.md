# SCIPL Office — Frontend Architecture, Component Reuse & Technology Audit

## 1. Executive Architectural Verdict

- **Architecture Compliance:** **CORRECTIONS REQUIRED**
- **Approved Architectural Foundation:** Follows the approved folder taxonomy (`src/app/`, `src/navigation/`, `src/core/`, `src/design-system/`, `src/engines/`, `src/native/`, `src/features/`, `src/shared/`, `src/contracts/`, `src/i18n/`).
- **Core Violations Identified:**
  1. **Repository Boundary Fracture:** Feature repositories (`employee.repository.ts`, `team.repository.ts`, `project.repository.ts`, `admin.repository.ts`) bypass the `apiClient` abstraction and import `mockTransport` directly.
  2. **Missing Repositories in Core Features:** The `tasks`, `dashboard`, and `attendance` features have no repository classes or dedicated presentation hooks; screens execute `apiClient.get/post` queries directly inside React components.
  3. **Direct Screen Coupling to Mock Datasets:** Three business screens (`DivisionDetailScreen.tsx`, `AssignTaskScreen.tsx`, `BulkAssignScreen.tsx`) import `mockFixtures` directly to populate selection pickers and details.
  4. **Native Adapters are In-Memory Diagnostic Stubs:** Audio, haptic, biometric, and secure storage adapters currently log to console or store in a volatile in-memory `Map`. No production native modules are linked.

---

## 2. Technology Stack Compatibility Matrix

The project strictly follows Bare React Native Community CLI with New Architecture enabled. No Expo, Expo Router, or TanStack Router are present.

| Package | Installed Version | Required Range | New Architecture Support | Android Support | iOS Support | Status / Finding | Recommended Action |
|---|---|---|---|---|---|---|---|
| `react-native` | `0.78.0` | `^0.78.0` | Native (Bridgeless default) | Yes (SDK 35, NDK 27) | Yes (iOS 15.1+) | Compliant | Maintain version |
| `react` | `19.0.0` | `19.0.0` | Native | Yes | Yes | Compliant | Maintain version |
| `@react-navigation/native` | `^7.0.14` | `^7.0.0` | Yes | Yes | Yes | Compliant | Maintain version |
| `@react-navigation/bottom-tabs`| `^7.0.14` | `^7.0.0` | Yes | Yes | Yes | Compliant | Maintain version |
| `@react-navigation/native-stack`| `^7.0.14` | `^7.0.0` | Yes | Yes | Yes | Compliant | Maintain version |
| `@tanstack/react-query` | `^5.62.7` | `^5.0.0` | Platform agnostic (JS) | Yes | Yes | Compliant | Maintain version |
| `axios` | `^1.7.9` | `^1.7.0` | Platform agnostic (JS) | Yes | Yes | Compliant | Maintain version |
| `zustand` | `^5.0.2` | `^5.0.0` | Platform agnostic (JS) | Yes | Yes | Compliant | Maintain version |
| `react-hook-form` | `^7.54.1` | `^7.0.0` | Platform agnostic (JS) | Yes | Yes | Compliant | Maintain version |
| `zod` | `^3.24.1` | `^3.24.0` | Platform agnostic (JS) | Yes | Yes | Compliant | Maintain version |
| `react-native-safe-area-context`| `^5.1.0` | `^5.0.0` | TurboModule / Fabric | Yes | Yes | Compliant | Maintain version |
| `react-native-screens` | `^3.35.0` | `^3.35.0` | TurboModule / Fabric | Yes | Yes | Compliant | Maintain version |
| `react-native-svg` | `15.15.5` | `^15.0.0` | TurboModule / Fabric | Yes | Yes | Compliant | Maintain version |
| `lucide-react-native` | `^0.469.0` | `^0.469.0` | Platform agnostic (SVG) | Yes | Yes | Compliant | Maintain version |
| `i18next` / `react-i18next` | `^24.2.0` / `^15.4.0`| Current | Platform agnostic (JS) | Yes | Yes | Compliant | Maintain version |
| `babel-plugin-module-resolver`| Missing | `^5.0.2` | N/A (Build Tool) | Yes | Yes | **MISSING** | Install to fix `@/` Metro resolution |
| Native Secure Storage | Missing | (e.g. `react-native-keychain`) | N/A | N/A | N/A | **STUBBED** | Install native keychain before release |
| Native Biometrics | Missing | (e.g. `react-native-biometrics`) | N/A | N/A | N/A | **STUBBED** | Link native biometrics before release |
| Native Sound / Audio | Missing | (e.g. `react-native-sound`) | N/A | N/A | N/A | **STUBBED** | Link native audio before release |
| Native Haptics | Missing | (e.g. `react-native-haptic-feedback`)| N/A | N/A | N/A | **STUBBED** | Link native haptics before release |

---

## 3. Structural & Boundary Audit

### A. Folder Architecture (`src/`)

```
src/
├── app/               # App entrypoint, Root Provider, FeedbackHost
├── contracts/         # Strongly-typed data models, DTOs, Enums
├── core/
│   ├── api/          # apiClient, mockTransport, mockFixtures
│   ├── config/       # appConfig, base URLs, timeouts, feature flags
│   ├── errors/       # AppError standard error wrapper
│   ├── query/        # TanStack queryClient and workspace queryKeys
│   └── storage/      # SecureStorage service wrapper
├── design-system/
│   ├── components/   # 16 composite UI components (KpiStrip, Avatar, etc.)
│   ├── forms/        # 12 React Hook Form & controlled form inputs
│   ├── layouts/      # 8 screen & container layouts
│   ├── playground/   # UI component playground screen
│   ├── primitives/   # 11 core UI primitives (AppText, Box, Row, etc.)
│   ├── themes/       # ThemeContext, light/dark palettes
│   └── tokens/       # Colors, spacing, radius, typography, motion
├── engines/           # 11 cross-cutting enterprise domain engines
├── features/          # 11 modular business feature domains
├── i18n/              # Localization configuration and dictionaries
├── native/
│   └── adapters/     # Audio, Haptic, Biometric, SecureStorage adapters
├── navigation/        # RootNavigator, HomeNavigator, AuthNavigator, Tabs
└── shared/            # Utilities, custom hooks, common validation schemas
```

### B. Identified Architectural Violations & File References

1. **Repository Bypass of Transport Layer:**
   - [employee.repository.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/features/employees/repositories/employee.repository.ts#L1-L6):
     ```typescript
     import { mockTransport } from '@/core/api/mockTransport';
     // Calls mockTransport.listEmployees() directly instead of apiClient.get('/employees')
     ```
   - [team.repository.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/features/teams/repositories/team.repository.ts#L1-L6): Calls `mockTransport.listTeams()` directly.
   - [project.repository.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/features/projects/repositories/project.repository.ts#L1-L6): Calls `mockTransport.listProjects()` directly.
   - [admin.repository.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/features/administration/repositories/admin.repository.ts#L1-L30): Calls `mockTransport.listAuditLogs()` directly.
2. **Missing Repository and Hook Abstraction in Tasks:**
   - `src/features/tasks/` has only `components/` and `screens/`.
   - [TaskListScreen.tsx](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/features/tasks/screens/TaskListScreen.tsx#L49-L62): Calls `apiClient.get<TaskItem[]>('/tasks', ...)` directly inside the screen.
   - [TaskDetailScreen.tsx](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/features/tasks/screens/TaskDetailScreen.tsx#L76-L85): Calls `apiClient.get<TaskItem>(`/tasks/${taskId}`)` directly inside the screen.
   - [AssignTaskScreen.tsx](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/features/tasks/screens/AssignTaskScreen.tsx#L63-L77): Invokes `apiClient.post<TaskItem>('/tasks', ...)` directly inside the screen.
3. **Direct Screen Import of Mock Fixtures:**
   - [DivisionDetailScreen.tsx](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/features/divisions/screens/DivisionDetailScreen.tsx#L13-L50): Imports `mockDivisions`, `mockEmployees`, `mockTeams`, `mockProjects` to render hierarchy and metrics.
   - [AssignTaskScreen.tsx](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/features/tasks/screens/AssignTaskScreen.tsx#L20): Imports `mockEmployees` to construct recipient selector options.
   - [BulkAssignScreen.tsx](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/features/tasks/screens/BulkAssignScreen.tsx#L17): Imports `mockEmployees` directly.
4. **Hardcoded User IDs in Business Logic:**
   - [TaskListScreen.tsx](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/features/tasks/screens/TaskListScreen.tsx#L64-L70):
     ```typescript
     if (activeTab === 'assignedByMe') return t.assignedBy.id === 'emp_1';
     if (activeTab === 'assignedToMe') return t.assignedTo.id === 'emp_101';
     ```
     Should dynamically filter using `user.userId` from `useSessionStore()`.
   - [LoginScreen.tsx](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/features/auth/screens/LoginScreen.tsx#L55-L64):
     Hardcodes `userId: 'emp_1'`, `name: 'Ashok Rao'` on OTP verification rather than parsing the returned authentication identity.

---

## 4. Shared Design System & Component Adoption Audit

Every component in `src/design-system/` was audited for real consumption across `src/features/`.

### A. Component Consumer Matrix

| Category | Component Name | File Path | Feature Consumers | Duplication / Concern | Recommended Action |
|---|---|---|---:|---|---|
| **Primitive** | `AppText` | `src/design-system/primitives/AppText.tsx` | 28 screens | None; standard typography used everywhere | Maintain as core primitive |
| **Primitive** | `Row` | `src/design-system/primitives/Row.tsx` | 26 screens | None; standard flex-row layout | Maintain as core primitive |
| **Primitive** | `Badge` | `src/design-system/primitives/Badge.tsx` | 17 screens | None; clean semantic status badging | Maintain as core primitive |
| **Primitive** | `AppButton` | `src/design-system/primitives/AppButton.tsx` | 12 screens | None; accessible button with loading state | Maintain as core primitive |
| **Primitive** | `EmptyState` | `src/design-system/components/EmptyState.tsx` | 9 screens | None; standardized empty placeholders | Maintain as core component |
| **Primitive** | `AppIcon` | `src/design-system/primitives/AppIcon.tsx` | 7 screens | Direct Lucide icons occasionally used directly | Standardize icon wrapper |
| **Primitive** | `Avatar` | `src/design-system/components/Avatar.tsx` | 5 screens | None; initials and image fallbacks | Maintain |
| **Primitive** | `SearchBar` | `src/design-system/components/SearchBar.tsx` | 5 screens | Inline mic button hooked to voice recorder | Maintain |
| **Primitive** | `Box` | `src/design-system/primitives/Box.tsx` | 4 screens | `View` with inline styles occasionally used | Encourage Box over raw View |
| **Primitive** | `ProgressBar`| `src/design-system/primitives/ProgressBar.tsx` | 3 screens | Used in Task and Division progress | Maintain |
| **Component** | `KpiStrip` | `src/design-system/components/KpiStrip.tsx` | 3 screens | Exact 6-item single-row metric strip | Maintain |
| **Component** | `PeriodSelector`| `src/design-system/components/PeriodSelector.tsx` | 3 screens | Standard date presets (Today, Week, Month) | Maintain |
| **Component** | `SegmentedTabs` | `src/design-system/components/SegmentedTabs.tsx` | 3 screens | Tab switching in Tasks and Directory | Maintain |
| **Component** | `ConfirmationDialog`| `src/design-system/components/ConfirmationDialog.tsx`| 3 screens | Destructive / hold action confirmation | Maintain |
| **Component** | `HorizontalCardList`| `src/design-system/components/HorizontalCardList.tsx`| 2 screens | Used for divisions & people rails | Maintain |
| **Component** | `AttachmentList`| `src/design-system/components/AttachmentList.tsx` | 2 screens | Task files and upload previews | Maintain |
| **Component** | `SectionHeader` | `src/design-system/components/SectionHeader.tsx` | 2 screens | Title, badge count, and action link | Maintain |
| **Component** | `StatusBadge` | `src/design-system/components/StatusBadge.tsx` | 2 screens | Specialized task lifecycle badges | Maintain |
| **Component** | `Skeleton` | `src/design-system/components/Skeleton.tsx` | 1 screen | Inline loading text used in HomeScreen | Standardize skeleton loaders |
| **Component** | `Divider` | `src/design-system/primitives/Divider.tsx` | 1 screen | Border lines often placed via CSS borders | Low adoption; acceptable |
| **Layout** | `FormLayout` | `src/design-system/layouts/FormLayout.tsx` | 3 screens | Keyboard-avoiding scrollable container | Maintain |
| **Layout** | `ListLayout` | `src/design-system/layouts/ListLayout.tsx` | 2 screens | FlatList header container | Maintain |
| **Layout** | `DetailLayout`| `src/design-system/layouts/DetailLayout.tsx` | 2 screens | Collapsible detail view container | Maintain |
| **Layout** | `AuthenticationLayout`| `src/design-system/layouts/AuthenticationLayout.tsx`| 2 screens | Centered card container for Auth | Maintain |
| **Layout** | `ScreenLayout`| `src/design-system/layouts/ScreenLayout.tsx` | 1 screen | Base screen container | Maintain |
| **Layout** | `DashboardLayout`| `src/design-system/layouts/DashboardLayout.tsx` | 1 screen | Pull-to-refresh executive dashboard | Maintain |
| **Layout** | `SettingsLayout`| `src/design-system/layouts/SettingsLayout.tsx` | 1 screen | Grouped list settings container | Maintain |
| **Unused** | `Stack` | `src/design-system/primitives/Stack.tsx` | 0 screens | Consumers use `<View style={{ gap }}>` | Keep as utility or deprecate |
| **Unused** | `AppIconButton` | `src/design-system/primitives/AppIconButton.tsx` | 0 screens | Consumers use `<Pressable>` with icon | Integrate into headers |
| **Unused** | `AppPressable` | `src/design-system/primitives/AppPressable.tsx` | 0 screens | Consumers use `Pressable` with theme | Standardize press feedback |
| **Unused** | `InfoGrid` | `src/design-system/components/InfoGrid.tsx` | 0 screens | Screens construct custom 2-column views | Adopt in Detail screens |
| **Unused** | `BottomSheetLayout`| `src/design-system/layouts/BottomSheetLayout.tsx` | 0 screens | Bottom sheets handled via sub-views | Adopt or remove |

---

## 5. Shared Engines & Native Adapters Status

| Engine / Adapter | Responsibility | Current Implementation | Classification | Platform Gap / Risk |
|---|---|---|---|---|
| **Session Engine** (`session.service.ts`) | Auth state, multi-tenant workspace switching, capability RBAC | Zustand store, single-flight refresh mutex, cache purge on tenant switch | **Mock Implemented** | Dependent on real `/auth/refresh` endpoint and persistent secure storage |
| **Permission Engine** (`sessionService.can`) | Checks active workspace capabilities (`tasks.assign`, etc.) | Set-based lookup on `activeWorkspace.capabilities` | **Mock Implemented** | Server does not yet validate capabilities; frontend-only check |
| **Feedback Engine** (`feedback.service.ts`) | Audio, haptic and toast orchestration on semantic domain events | Zustand store with subscriber hooks and toast queuing | **Mock Implemented** | Relies on stubbed native audio and haptic adapters |
| **Native Audio Adapter** (`audio.adapter.ts`) | Native playback of bundled `.aac` assets | Console logging stub: `Playing bundled asset: sound_${name}.aac` | **Interface Only (Stub)** | No native audio player linked; silent in runtime builds |
| **Native Haptic Adapter** (`haptic.adapter.ts`)| Native impact/notification haptics | Console logging stub: `Haptic feedback triggered: ${type}` | **Interface Only (Stub)** | No native haptic library linked; no physical vibration |
| **Native Biometric Adapter** (`biometric.adapter.ts`)| Fingerprint / FaceID unlock | Instant mock verification returning `{ success: true }` | **Interface Only (Stub)** | BiometricPrompt / LocalAuthentication not linked |
| **Native Secure Storage** (`secureStorage.adapter.ts`)| Hardware-backed keystore/keychain storage | In-memory `Map<string, string>` | **Interface Only (Stub)** | Sensitive tokens lost on app restart; vulnerable to memory dump |
| **Theme Engine** (`ThemeContext.tsx`) | Light/Dark theme switching, semantic color tokens, elevation | React Context with dynamic StyleSheet tokens | **Production Verified** | Zero native dependencies; high performance |
| **Notification Engine** (`notification.service.ts`)| Unread badge count, notification inbox, deep link dispatch | Zustand store with real-time update listeners | **Mock Implemented** | Needs APNs / FCM push token registration adapter |
| **SignalR / Realtime Engine** (`realtime.service.ts`)| Live updates, server cache invalidations | Simulates WebSocket reconnection and dispatches query invalidations | **Mock Implemented** | Real `@microsoft/signalr` client connection not yet wired |
| **Offline Sync Engine** (`sync.service.ts`) | Outbox mutation queue, idempotency keys, background drain | Zustand store with array outbox and retry logic | **Mock Implemented** | Outbox is held in volatile memory; requires SQLite persistence |
| **Attachment Engine** (`attachment.service.ts`)| File size validation, MIME filtering, 1MB chunking session | Pure TypeScript validation and upload session state | **Tested** | Ready for `/files/upload-sessions` multipart upload |
| **Voice Engine** (`voice.service.ts`) | Audio note recording simulation, metering dB, playback timer | Simulated 2-minute timer with random speech dB fluctuation | **Mock Implemented** | Requires native audio recording module before production |
| **App Lock Engine** (`appLock.service.ts`) | Biometric prompt on background timeout | Timer-based lock triggering BiometricAdapter | **Mock Implemented** | Dependent on native biometric adapter |
| **Sathi Mascot System** | Interactive mascot animations and task guidance | Static badge `🌟 Sathi` inside Toast | **Interface Only** | Mascot artwork/Lottie animations not present |

---

## 6. State Management Architecture Audit

- **Server State:** Managed strictly by `@tanstack/react-query`.
  - Cache Isolation: `queryKeys` are prefixed by `['workspace', activeWorkspaceId, ...]`.
  - Tenant Purging: On workspace switch (`selectWorkspace`), `queryClient.cancelQueries()` and `queryClient.clear()` are executed synchronously. Confirmed: no cross-tenant cache bleeding.
- **Client State:** Managed by `zustand` across focused domains (`useSessionStore`, `useFeedbackStore`, `usePreferencesStore`, `useNotificationStore`, `useSyncStore`). Global stores are lightweight and do not duplicate server data.
- **Forms:** Managed by `react-hook-form` and validated by `zod` in `src/design-system/forms/`.
- **Navigation:** Handled by `@react-navigation/native-stack` and `@react-navigation/bottom-tabs`.

---

## 7. Hypothetical Change-Impact Investigation (16 Scenarios)

| Requirement | Files Affected | Modules Affected | Expected Dependency Impact | Architectural Risk / Concern | Suggested Correction |
|---|---|---|---|---|---|
| 1. Change primary application color | 1 (`src/design-system/tokens/colors.ts`) | Design System | None | Low. Tokens centralized. | Verified clean design system encapsulation. |
| 2. Change application-wide typography | 1 (`src/design-system/tokens/typography.ts`) | Design System | None | Low. Font families & sizes centralized. | Verified. |
| 3. Change design of all buttons | 1 (`src/design-system/primitives/AppButton.tsx`) | Design System | None | Low. 12 consumers inherit changes automatically. | Verified. |
| 4. Change all form input styling | 2 (`FormTextInput.tsx`, `FormTextArea.tsx`) | Design System Forms | None | Low. Standardized wrappers. | Verified. |
| 5. Introduce a new theme (e.g. OLED Dark) | 2 (`colors.ts`, `ThemeContext.tsx`) | Design System | None | Low. ThemeContext designed for N-palettes. | Verified. |
| 6. Introduce a new employee role | 2 (`models.ts`, `session.service.ts`) | Contracts, Core | None | Low. Role labels and default capabilities in session. | Move role capabilities to backend contract. |
| 7. Add a new task status (e.g. 'Archived') | 4 (`models.ts`, `StatusBadge.tsx`, `mockTransport.ts`, `TaskListScreen.tsx`) | Contracts, Design System, Tasks | Low | Medium. `TaskListScreen` has hardcoded filter buttons. | Derive task status filter list dynamically from contracts. |
| 8. Add another Home widget | 2 (`HomeScreen.tsx`, `preferences.types.ts`) | Dashboard, Engines | None | Low. `homeSectionOrder` switch-case handles widgets cleanly. | Verified. |
| 9. Replace the sound library | 1 (`src/native/adapters/audio.adapter.ts`) | Native Adapters | 1 new native dependency | Low. Native adapter architecture isolates sound callers. | Verified. |
| 10. Replace the biometric library | 1 (`src/native/adapters/biometric.adapter.ts`)| Native Adapters | 1 new native dependency | Low. Adapter isolates screen and session from native SDK. | Verified. |
| 11. Add another language (e.g. Marathi) | 2 (`src/i18n/index.ts`, new `mr.json`) | i18n | None | Low. i18next already configured. | Verified. |
| 12. Switch from mock APIs to real APIs | **8 files** (`appConfig`, 4 repositories, 3 screens) | Core, Features (Divisions, Tasks, Employees, Admin) | High | **HIGH.** Currently broken due to hardcoded mock imports in 4 repositories and 3 screens. | Refactor repositories to use `apiClient` and remove mock imports. |
| 13. Change the API base URL | 1 (`src/core/config/index.ts`) | Core Config | None | Low. Single configuration constant. | Move to runtime environment variable. |
| 14. Add another task workflow action | 3 (`models.ts`, `task-workflow.json`, `TaskDetailScreen.tsx`) | Contracts, Tasks | Low | Low. `allowedActions` array drives UI action buttons. | Verified. |
| 15. Add an employee profile field | 3 (`models.ts`, `employee.types.ts`, `EmployeeDetailScreen.tsx`) | Contracts, Employees | Low | Low. Predictable boundary. | Verified. |
| 16. Add another business module (e.g. Inventory) | ~6 files (New feature folder + Navigation) | Features, Navigation | None | Low. Modular feature architecture allows clean addition. | Verified. |
