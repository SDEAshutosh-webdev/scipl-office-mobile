---
trigger: always_on
description: Strict TypeScript, typed API contracts, reusable components and evidence-based verification
---
# Coding and verification rules

- **Strict TypeScript:** Preserve `strict: true`; typed props, DTOs, route params, query keys, and errors. No arbitrary `any` types without documented justification, no unsafe assertions, no ignored promises, no silent catches. No new lint/type suppressions or skipped tests to obtain green checks.
- **Typed API & Runtime Validation:** Type all backend request/response DTOs against actual `DirectorDashboard-BackEnd` contracts. Unwrap `ApiResponse<T>` consistently, validate critical boundaries (e.g., auth/profile, form inputs) with Zod, and distinguish valid empty results, missing data, authorization failures, and invalid responses.
- **Cohesive Modules & Reuse:** Keep components, hooks, and services small and single-purpose (default <= 300 physical lines per handwritten TS/TSX file, verified via `npm run check:size` with documented exceptions). Reuse shared forms, list layouts, and query key factories (`src/core/query/keys.ts`). Do not duplicate CRUD engines, business logic, or speculative abstractions. Clean up timers, listeners, subscriptions, and native resources. Refactor security-critical modules in small behaviour-preserving steps with tests after each extraction.
- **Consistent Error Handling:** Surface `AppError` / `getLocalizedErrorMessage` cleanly. Never expose raw server exceptions or raw i18n keys in production UI.
- **Localization:** Every new feature and shared component must support both English (`en.json`) and Marathi (`mr.json`) with key parity.
- **No Fake Business Data:** Never hardcode master records, operational metrics, or synthetic fallback responses in production code. Use isolated synthetic fixtures only in `tests/`.
- **Build & Tooling Integrity:** Preserve Babel/Metro/TS/Jest `@/` alias config and plugin ordering. Do not blindly clear caches, delete lockfiles, or mass-upgrade packages. Keep Hermes, New Architecture, and React Native Web working.
- **Testing & Verification:** Test behavior, negative/error paths, pagination, active/inactive filtering, duplicate rejection, confirmation/deletion flows, permission guards, and EN/MR parity. Minimum checks for code changes: `npm run typecheck`, `npm run lint`, `npm test -- --no-coverage`, `npm run web:build`, Metro release bundle, and Android Debug/Release builds. Capture exact command, exit code, and output; mark unavailable live backend or hardware checks as `BLOCKED`.
