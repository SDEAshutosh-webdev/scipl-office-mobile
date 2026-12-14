# 02 — Current Git Baseline

## 1. Repository Identity & State

- **Remote (`origin`):** `https://github.com/SDEAshutosh-webdev/scipl-office-mobile.git`
- **Current Branch:** `main`
- **Latest Commit (`HEAD`):** `2778a3f2ec35b5984bf30a3385d51b7cc947a805` (`2778a3f`)
- **Application Version (`package.json` & `.env.example`):** `1.0.0` (`scipl-office-mobile`)
- **Working-Tree Status:** **DIRTY** (uncommitted changes present)

## 2. Uncommitted Working-Tree Changes

| Status | Path | Summary |
|---|---|---|
| `D` | `SCIPL-OFFICE-BACKEND-DEVELOPMENT-KIT.zip` | Deleted from working tree (still in commit `2778a3f`) |
| `M` | `babel.config.js` | Loads `.env` via `scripts/load-env.js`; expands `ALLOWED_ENV_KEYS` |
| `M` | `scripts/run-web.js` | Loads `.env`; removes hardcoded fallback URL; reads `WEB_HOST`/`WEB_PORT`/`ENABLE_DEV_MOCK_LOGIN` |
| `M` | `src/core/api/client.ts` | Rejects requests with `AppError(500)` if `appConfig.apiBaseUrl` is empty |
| `M` | `src/core/config/index.ts` | Removes `DEFAULT_API_BASE_URL`; adds `resolveTimeoutMs`, `resolveDevMockLoginEnabled`, `deepLinkScheme`, `webOrigin`, `enableDevMockLogin`, `devMockLoginPhone` |
| `M` | `src/features/auth/devMockLogin.dev.ts` | Reads `appConfig.devMockLoginPhone` and checks `appConfig.enableDevMockLogin` |
| `M` | `src/features/auth/screens/LoginScreen.tsx` | Gates dev mock login on `appConfig.enableDevMockLogin && phone.trim() === appConfig.devMockLoginPhone` |
| `M` | `src/navigation/linking.config.ts` | Uses `[appConfig.deepLinkScheme, appConfig.webOrigin].filter(Boolean)` |
| `M` | `web/vite.config.mjs` | Adds `inject-scipl-env` and `watch-root-env` Vite plugins |
| `??` | `.env.example` | Environment variable template |
| `??` | `scripts/load-env.js` | Custom `.env` / `.env.local` loader |

## 3. Last 20 Commits (`git log -n 20 --oneline`)

1. `2778a3f` `feat: remove mock data/transport, add web target, and package backend dev kit`
2. `285543a` `docs(continuity): record Product Design Freeze and pause implementation`
3. `101b7a8` `feat(phase6): apply 2026-12-02 PO decision amendment & freeze baseline`
4. `54c2f82` `chore(phase6): final frontend acceptance closure patch (gates A-H)` *(last reviewed commit)*
5. `c14098d` `feat(phase6-accept): complete Gates A-J frontend integration, RBAC closure & acceptance pack`
6. `54b1494` `feat(v58-admin): close Gates A-C data correctness and implement Gates D-M administration & RBAC`
7. `3f13b33` `feat(sprint3d): complete Gates D-I attendance, compare, trends & final closure`
8. `90499c1` `feat(closure): complete Gates A-C task integrity & organisation correctness`
9. `e679e13` `feat(sprint3c): complete V58 task closure & organisation experience (Gates A-J)`
10. `b8ac6b6` `feat(tasks): complete Gates A-F canonical workflow closure & review queue`
11. `01ab64a` `feat(sprint3b-complete): complete canonical workflow execution and V58 Home/Task alignment`
12. `b33809b` `feat(sprint3b-gate-cde): integrate canonical workflow state effects across tasks and mockTransport`
13. `d122fb5` `fix(sprint3b-gate-ab): enforce execution boundary checks and unresolved PDR policy gates`
14. `a3f6022` `feat(sprint3b): implement V58 canonical workflow foundation, versioned templates, and shared workflow components`
15. `e814976` `fix(sprint3b-gate-a): close route, query invalidation, notification, and session restore findings`
16. `759f645` `fix(sprint3a): complete unified navigation, adaptive dock, ownership, and mock security readiness patch`
17. `27ed519` `docs(sprint3a): complete gate 10 verification, continuity updates, and workflow-ready report`
18. `7e025da` `feat(sprint3a): complete gates 8-9 task summary scope guards and finalised workflow spec`
19. `2b24b99` `feat(sprint3a): implement gate 7 capability-driven adaptive dock navigation pill`
20. `bc22159` `chore(sprint3a): complete gate 6 unified workspace audit and verification`

## 4. Changes Since Last Reviewed Commit (`54c2f82..HEAD`)

- **`101b7a8`:** Applied 2026-12-02 PO decision amendment (`PDR-02`..`PDR-07`, `PDR-09`, `PDR-10` approved; `PDR-01`, `PDR-08` pending); added `src/contracts/finance.ts`, `src/features/finance/`, `src/core/api/mockFinanceData.ts` (later deleted in `2778a3f`), `docs/product/PRODUCT-DECISION-REGISTER.md`, and `docs/backend-development-kit/` (14 files).
- **`285543a`:** Recorded Product Design Freeze in `STATUS.md` and `TECHNICAL-LEAD-HANDOVER.md`.
- **`2778a3f`:**
  - **Deleted from `src/`:** `src/core/api/mockTransport.ts` (-5,788 lines), `src/core/api/mockFixtures.ts` (-855 lines), `src/core/auth/mockProfiles.dev.ts` (-276 lines), `src/core/api/mockFinanceData.ts`, `scripts/start-mock.js`.
  - **Deleted from `tests/`:** 37 test & fixture files (acceptance, contract, integration, and 29 unit suites).
  - **Added:** `src/features/auth/devMockLogin.dev.ts`, `web/` (`index.html`, `index.web.tsx`, `vite.config.mjs`, `shims/react-native-keychain.web.ts`), `scripts/run-web.js`, `src/native/adapters/{biometric,secureStorage,voice}.adapter.web.ts`.
  - **Modified:** `package.json` / `package-lock.json` (added `react-dom@19.3.0`, `react-native-web@0.21.4`, `vite@8.4.2`, `@vitejs/plugin-react@6.3.1`, `@types/react-dom@19.3.0`), `src/core/api/client.ts`, `src/core/config/index.ts`, `src/core/storage/secureStorage.ts`, `src/engines/session/session.service.ts`, `src/engines/attachments/attachmentUpload.provider.ts`, `src/engines/realtime/realtime.service.ts`, `src/features/dashboard/providers/aiInsights.provider.ts`.

## 5. Freeze & Backend Status Assessment

- **Was frontend development actually frozen?** **No.** After `285543a` (freeze), commit `2778a3f` and uncommitted edits removed mocks, deleted 37 test suites, added a Vite web target, added `devMockLogin.dev.ts`, and refactored env config.
- **Has any backend implementation started?** **No.** Only documentation (`docs/backend-handover/` and `docs/backend-development-kit/`) exists in this repository. No ASP.NET Core or SQL Server code exists here, and `API_BASE_URL` (`https://api.office.scipl.internal/api/v1`) is not backed by a live server.
