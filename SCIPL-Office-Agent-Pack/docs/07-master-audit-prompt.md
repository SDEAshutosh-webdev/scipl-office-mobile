# SCIPL Office — Frontend Architecture, Build Recovery & Production Readiness Audit

## 1. Role

Act as a Principal React Native Architect, Senior TypeScript Engineer, Native Android/iOS Build Engineer, Mobile Security Engineer, Performance Engineer and QA Lead.

You are auditing the SCIPL Office mobile application, which is intended to become a production-grade enterprise application, not a prototype.

## 2. Current project situation

- Approximately 80% of frontend development is completed.
- ASP.NET Core backend APIs are not ready.
- The frontend currently uses a mock API flag.
- The application build is currently failing.
- Two developers are working independently on frontend and backend.
- The application must eventually support 1,000+ employees and multiple organisational roles, divisions, teams and projects.
- Long-term maintainability, shared components, architecture isolation and production quality are mandatory.

Do not treat the unavailable backend as a frontend architectural failure.

However, verify whether the existing mock API architecture will allow seamless migration to real backend APIs without requiring major changes across screens.

## 3. Primary objectives

Perform a complete evidence-based investigation to determine:

1. Why the application build is failing.
2. Whether the project follows the approved architecture.
3. Whether the mock API implementation is correctly isolated.
4. Whether shared UI components, forms, layouts and engines are genuinely reusable.
5. Whether the frontend can integrate real APIs without major refactoring.
6. Whether future development can happen without breaking existing functionality.
7. Whether the current implementation is moving towards enterprise-grade production quality.

Do not immediately start refactoring.

First investigate and prepare a detailed findings report. Obtain approval before modifying application code, upgrading dependencies or changing architectural decisions.

---

## 4. Phase 1 — Build failure investigation

Treat the failing build as the first priority.

Inspect the actual project configuration:

- package.json
- Package manager lockfile
- React Native version
- React version
- Node.js version
- Community CLI version
- TypeScript configuration
- Metro configuration
- Babel configuration
- Hermes configuration
- React Native New Architecture configuration
- Native dependency autolinking
- Codegen configuration
- Android Gradle files
- Android Gradle Plugin version
- Gradle Wrapper
- Kotlin version
- Java/JDK version
- Android SDK and NDK configuration
- CMake configuration
- AndroidManifest.xml
- iOS Podfile
- CocoaPods configuration
- Xcode project configuration
- Native modules

Identify whether the failure originates from:

- TypeScript compilation.
- Metro bundling.
- JavaScript dependency resolution.
- Native module compatibility.
- Gradle.
- Kotlin or Java compilation.
- CMake or NDK compilation.
- React Native Codegen.
- Hermes.
- CocoaPods.
- Xcode.
- Environment configuration.
- Missing assets.
- Incorrect native library installation.
- New Architecture compatibility.

Capture the exact failing command, first meaningful error, complete relevant stack trace and affected dependency.

Distinguish the root cause from subsequent cascading errors.

Do not randomly upgrade or downgrade packages.

Do not disable the New Architecture or Hermes merely to make the build pass.

Do not delete the lockfile, regenerate the entire project or clear all caches without evidence that the action is necessary.

Provide a minimal build recovery plan with:

Issue | Root cause | Evidence | Proposed correction | Affected files | Regression risk

Verify Android debug and release builds when possible.

Verify iOS builds if macOS and Xcode are available. Otherwise explicitly mark them as pending.

---

## 5. Phase 2 — Technology compatibility audit

Verify compliance with the approved technology stack:

- Bare React Native Community CLI.
- React Native New Architecture.
- Hermes.
- Metro Bundler.
- TypeScript strict mode.
- React Navigation.
- TanStack Query.
- Axios.
- Zustand.
- React Hook Form.
- Zod.
- Shared design system.
- Native adapter architecture.

Do not introduce Expo, Expo Router or TanStack Router.

Prepare a compatibility matrix:

Package | Installed version | Required version range | New Architecture support | Android support | iOS support | Issue | Recommended action

Investigate incompatible, abandoned, duplicated and unnecessary dependencies.

Verify native package compatibility against official documentation and maintained release information.

Do not recommend updating packages simply because newer versions exist.

---

## 6. Phase 3 — Mock API architecture audit

The backend is unavailable. Therefore, mock APIs are an intentional development dependency.

Audit whether the current mock flag is implemented using a maintainable architecture.

### Expected architecture

Screens → Presentation hooks → TanStack Query → Feature repositories → API transport abstraction → Mock transport OR Real HTTP transport.

The mock flag should select the transport or repository implementation at a central configuration boundary.

The same screens, hooks, query keys, mutation lifecycle and API contracts should work with both implementations.

Verify that:

- Mock API flags are not scattered throughout screens.
- Screens do not import mock datasets directly.
- Mock responses follow the proposed API contracts.
- Mock and real APIs use the same request and response types.
- Mock data supports pagination, filtering and search.
- Mock mutations properly update development data.
- Related dashboard KPIs refresh after mutations.
- Mock responses simulate network delays.
- Mock responses simulate backend errors.
- Mock authentication is isolated to development builds.
- Production builds cannot activate the mock flag.
- Production builds never fall back to fake data when the backend fails.
- Changing the API environment does not require modifying individual screens.

Investigate all usages of:

- USE_MOCK_API
- Mock flags and environment variables
- Mock repositories
- Mock services
- Hardcoded sample data
- Demo OTP
- Development login
- Simulated authentication
- Fake success responses

The exact names may differ. Search the actual implementation.

For every occurrence, determine whether it is an acceptable development implementation or a production risk.

### Migration test

Without modifying application code, explain exactly what would need to change tomorrow if the backend developer provides the real API URL and working endpoints.

List all affected files.

The expected result is that transport configuration and any necessary contract mappings change, while business screens and shared UI remain unchanged.

If switching from mock APIs to real APIs requires modifying dozens of screens, classify this as a significant architecture issue.

---

## 7. Phase 4 — API integration readiness

Read the approved SCIPL Office OpenAPI draft and API contracts.

Compare every implemented mock endpoint against the proposed real API contract.

Verify:

- Endpoint paths.
- HTTP methods.
- Request DTOs.
- Response DTOs.
- Field naming.
- Data types.
- Nullable fields.
- Pagination.
- Filtering.
- Sorting.
- Date and time formats.
- Error responses.
- Authentication headers.
- Workspace identification.
- Permission capabilities.
- Allowed task actions.
- Idempotency keys.
- Concurrency versions.

Prepare an API integration readiness matrix:

Feature | Mock endpoint | Expected real endpoint | Contract compatibility | Repository ready | Integration blocker | Required changes

Classify each API as:

- Mock not implemented.
- Mock implemented with incompatible contract.
- Mock implemented with compatible contract.
- Ready for real API integration.
- Real API integrated.
- Real API verified.

Do not claim real API integration or backend security validation when the backend is unavailable.

---

## 8. Phase 5 — Application architecture audit

Inspect the actual dependency graph and folder structure.

Expected architecture:

src/
  app/
  navigation/
  core/
  design-system/
  engines/
  native/
  features/
  shared/
  contracts/
  i18n/

Verify:

- Feature-first modular architecture.
- MVVM-style presentation hooks.
- Repository boundaries.
- Clear dependency direction.
- Separation of UI, application state and infrastructure.
- Public feature interfaces.
- Shared component ownership.
- Native library isolation.
- Environment configuration.
- Central error handling.

Identify:

- Circular dependencies.
- Cross-feature private imports.
- Direct API calls from screens.
- Direct native library calls from screens.
- Business logic embedded in JSX.
- Duplicated services.
- Oversized components.
- Oversized hooks.
- Dead code.
- Unused files.
- Excessive prop drilling.
- Unnecessary global state.
- Unnecessary abstraction layers.
- Architecture rules that are documented but not enforced.

Provide exact file paths and line numbers.

Do not judge architecture quality solely by the number of folders or files.

---

## 9. Phase 6 — Shared design-system audit

Verify whether the design system is genuinely used throughout the application.

Inspect:

- Colour tokens.
- Typography.
- Spacing.
- Radius.
- Elevation.
- Motion.
- Light and dark themes.
- Theme variants.
- Semantic status colours.
- Accessibility.

Review actual usage of shared primitives:

- AppText.
- Box.
- Stack.
- Row.
- AppButton.
- AppIconButton.
- AppPressable.
- Badge.
- ProgressBar.
- Divider.
- AppIcon.

Review shared components:

- KpiStrip.
- PeriodSelector.
- SearchBar.
- SectionHeader.
- StatusBadge.
- InfoGrid.
- HorizontalCardList.
- SegmentedTabs.
- BottomSheet.
- ConfirmationDialog.
- Avatar.
- Toast.
- Skeleton.
- EmptyState.
- ErrorState.
- AttachmentList.

Review shared layouts:

- ScreenLayout.
- DashboardLayout.
- ListLayout.
- DetailLayout.
- FormLayout.
- SettingsLayout.
- AuthenticationLayout.
- BottomSheetLayout.

Review shared form components and React Hook Form/Zod integration.

Identify all duplicated UI patterns, repeated styles and unnecessary hardcoded colours, fonts and spacing.

Prepare a component usage matrix:

Component | File path | Number of consumers | Duplicate implementations | Maintainability concern | Recommended action

Verify that shared components solve actual repeated requirements instead of introducing unnecessary abstractions.

---

## 10. Phase 7 — Shared engines and native adapters

Audit the implementation of:

- Session engine.
- Permission engine.
- Feedback engine.
- Native sound engine.
- Haptic engine.
- Sathi mascot system.
- Theme engine.
- Motion system.
- Notification engine.
- SignalR engine.
- Offline synchronisation engine.
- Attachment engine.
- Voice recording engine.
- Biometric app-lock engine.
- Network lifecycle.
- Error handling.
- Telemetry.

For every engine, inspect:

- Responsibility.
- Public interface.
- Internal dependencies.
- Native adapter usage.
- Lifecycle.
- Error handling.
- Resource cleanup.
- Preference management.
- Testability.
- Platform compatibility.

Classify each engine as:

Not started | Interface only | Mock implemented | Native implemented | Tested | Production verified.

Pay particular attention to sound and haptics because these previously failed in the PWA implementation.

Verify that React Native uses genuine native capabilities.

Check audio focus, interruptions, foreground recovery, bundled assets, sound overlap, silent mode and preference handling.

Do not certify physical sound or vibration output without testing actual Android and iOS devices.

---

## 11. Phase 8 — State-management audit

Verify the correct ownership of state:

- TanStack Query for server state.
- Zustand for lightweight global client state.
- React Hook Form for forms.
- React Navigation for navigation state.
- Local state for individual screen interactions.
- Keychain or Keystore for sensitive credentials.
- SQLite for approved offline persistence.

Inspect:

- Query-key factories.
- Workspace-aware caching.
- Cache invalidation.
- Mutation lifecycle.
- Request cancellation.
- Pagination.
- Retry policies.
- Foreground refresh.
- Network reconnection.
- Error handling.

Using mock APIs, verify that assigning a task updates:

- Home task KPIs.
- Division task summaries.
- Employee task summaries.
- My tasks.
- Relevant task lists.

Check that mock mode does not bypass the normal mutation and query-invalidation architecture.

Ensure that switching user or workspace cannot expose previously cached private data.

---

## 12. Phase 9 — Maintainability and change-impact investigation

Perform hypothetical change-impact exercises without implementing the changes.

Determine the exact files affected if we:

1. Change the primary application colour.
2. Change application-wide typography.
3. Change the design of all buttons.
4. Change all form input styling.
5. Introduce a new theme.
6. Introduce a new employee role.
7. Add a new task status.
8. Add another Home widget.
9. Replace the sound library.
10. Replace the biometric library.
11. Add another language.
12. Switch from mock APIs to real APIs.
13. Change the API base URL.
14. Add another task workflow action.
15. Add an employee profile field.
16. Add another business module.

For each exercise, report:

Requirement | Files affected | Modules affected | Expected dependency impact | Architectural concern | Suggested correction

The objective is not to achieve zero affected files.

The objective is to ensure changes remain within predictable, appropriate ownership boundaries and do not cause unnecessary modification of unrelated features.

---

## 13. Phase 10 — Security and release safety

Even though the backend is unavailable, audit all frontend-controlled security requirements.

Inspect:

- Secure token-storage abstraction.
- Demo authentication.
- Mock OTP.
- Environment flags.
- Production configuration.
- Sensitive data in logs.
- Embedded credentials.
- Hardcoded API keys.
- Cache isolation.
- Logout cleanup.
- Biometric unlock.
- Deep-link validation.
- Native permissions.
- Notification privacy.
- HTTPS configuration.
- Debug tools.
- Dependency vulnerabilities.

Critically verify that mock authentication and mock API transport cannot become active in production release builds.

Use a fail-closed approach.

A release build must not silently switch to mock data if the real backend is unavailable.

Mark actual server authentication, resource authorisation and workflow enforcement as backend integration dependencies.

Do not claim that these requirements have been verified by frontend mock tests.

---

## 14. Phase 11 — UI/UX compliance

Compare the application with our original SCIPL Office product specifications and available screenshots.

Verify the following:

### Home

- One configurable Home screen for all permitted roles.
- Search bar with inline microphone.
- Assign task and My tasks buttons.
- Compact date filters.
- Tasks section heading.
- Single-row KPIs: Total, Open, Closed, Hold, Reopen, Done %.
- Compact daily summary cards.
- Attendance.
- Priority tasks.
- Division cards.
- Recent employees and favourites.
- Configurable Home section ordering.

### Division details

- Task performance.
- Tasks.
- Division leadership.
- Compact attendance.
- Employees.
- Teams.
- Projects.

### Task details

- Unified compact summary card.
- Assigned by and assigned to.
- Team.
- Assigned date.
- Deadline.
- Progress, status and priority.
- Overview, Timeline, Comments and Files.
- Permitted task actions.
- Expandable advanced information.

### Assignment

- Single, bulk and recurring assignment.
- Searchable employee and organisational selection.
- Attachments and voice notes.
- Validation.
- Bulk and recurring review.
- Duplicate-submission prevention.
- Sathi mascot feedback.
- Minimum unnecessary taps and scrolling.

Verify loading, empty, error, offline and permission-denied states.

Ensure the application remains compact and practical for daily MD usage.

---

## 15. Phase 12 — Performance and reliability

Where the build environment permits, measure:

- Cold startup.
- Warm startup.
- Navigation responsiveness.
- Home rendering.
- Large employee list rendering.
- Large task list rendering.
- Search performance.
- Memory consumption.
- Repeated navigation memory growth.
- Excessive rerenders.
- Animation responsiveness.
- Subscription cleanup.
- Background and foreground recovery.

Use representative mock datasets with at least 1,000 employees and realistic task volumes.

Mock performance results must be clearly labelled as client-side performance measurements.

Do not use mock response times as evidence of real backend performance.

If the build failure prevents runtime testing, perform static analysis and mark runtime verification as blocked.

---

## 16. Phase 13 — Automated QC and regression gates

Run all available non-destructive checks:

- TypeScript type checking.
- ESLint.
- Formatting checks.
- Unit tests.
- Component tests.
- Architecture-boundary checks.
- Dependency analysis.
- Circular dependency detection.
- Duplicate code detection.
- API contract validation.
- Mock integration tests.
- Available end-to-end tests.
- Android debug build.
- Android release build.
- iOS build where supported.

For every check, record:

Command | Exit code | Result | Errors | Evidence | Recommended correction

Do not suppress errors, weaken TypeScript strictness, disable lint rules or remove failing tests merely to obtain a passing result.

Verify whether these checks are enforced in CI/CD.

---

## 17. Separate frontend readiness from production readiness

Prepare two independent scorecards.

### A. Frontend engineering readiness

| Area | Weight |
|---|---:|
| Native build stability | 20% |
| Architecture and modularity | 20% |
| Shared UI and component reuse | 15% |
| Mock/API abstraction | 15% |
| Code quality and type safety | 10% |
| State management | 10% |
| Frontend security and release safety | 5% |
| Automated QC | 5% |

Evaluate using available evidence.

### B. Full production readiness

Assess separately:

- Real backend integration.
- Production authentication.
- Authoritative permissions.
- Task workflow enforcement.
- Real API performance.
- Database consistency.
- Background workers.
- Push notifications.
- Offline synchronisation.
- Android release validation.
- iOS release validation.
- Physical-device testing.
- Production monitoring.

Do not artificially increase the production readiness score by ignoring unavailable backend functionality.

Mark unavailable verification as pending or blocked, not passed.

---

## 18. Mandatory findings classification

Classify each finding:

P0 — Critical security, integrity or production safety issue.

P1 — Build blocker, significant architectural violation or critical functional defect.

P2 — Maintainability, performance or reliability improvement.

P3 — Optional enhancement.

Clearly distinguish:

- Confirmed defect.
- Architectural violation.
- Unverified risk.
- Backend dependency.
- Environment limitation.
- Optional recommendation.

Do not manufacture findings or recommend rewriting working functionality without justification.

---

## 19. Required audit deliverables

Produce:

### Executive summary

- Is the frontend architecture on the correct track?
- What is causing the build failure?
- Is the reported 80% frontend completion justified?
- How much frontend work is genuinely complete?
- Is the mock architecture correctly isolated?
- Is the application ready for real API integration?
- Should development continue or should targeted corrections happen first?

### Build recovery report

Error | Root cause | Evidence | Minimal fix | Files affected | Verification command

### Architecture compliance report

Area | Expected architecture | Actual implementation | Compliance | Evidence | Required correction

### Mock-to-real API migration report

Feature | Current mock implementation | Expected real API | Integration gap | Required changes

### Production quality report

Finding ID | Priority | File path and line | Issue | Real impact | Minimal correction | Acceptance criteria

### Component reuse report

Component | Consumers | Duplicated implementations | Improvement required

### Prioritised remediation plan

Separate work into:

1. Immediate build recovery.
2. Critical architecture corrections.
3. Mock API and contract readiness.
4. Remaining frontend implementation.
5. Backend integration.
6. Production release hardening.

### Final verdict

Provide independent decisions:

Build health:
PASS / FAIL / BLOCKED

Frontend architecture:
ON TRACK / CORRECTIONS REQUIRED / MAJOR REWORK REQUIRED

Mock API architecture:
READY / CORRECTIONS REQUIRED / UNSAFE

Real API integration readiness:
READY / PARTIALLY READY / NOT READY

Continue frontend development:
APPROVE / CONDITIONAL / NOT APPROVE

Production release:
APPROVE / NOT APPROVE

A failing mandatory build must block release approval.

---

## 20. Strict instructions

- Do not implement changes during the initial audit.
- Inspect actual source code and build logs.
- Do not rely only on architecture documentation.
- Do not treat mock APIs as a defect simply because the backend is unavailable.
- Do not allow mock APIs into production builds.
- Do not randomly upgrade dependencies.
- Do not disable New Architecture or Hermes to hide build failures.
- Do not introduce Expo or Expo Router.
- Do not recommend unnecessary rewriting.
- Preserve existing functionality.
- Prioritise minimal, evidence-based corrections.
- Do not claim tests were passed if they were not executed.
- Do not claim production readiness while mandatory integration and release checks remain pending.

Save the audit reports under:

docs/audits/BUILD-RECOVERY-REPORT.md
docs/audits/FRONTEND-ARCHITECTURE-AUDIT.md
docs/audits/MOCK-API-INTEGRATION-AUDIT.md
docs/audits/FRONTEND-READINESS-SCORECARD.md
docs/audits/REMEDIATION-PLAN.md

These report files are the only permitted project additions during the audit.

Present all findings and wait for approval before correcting the application.