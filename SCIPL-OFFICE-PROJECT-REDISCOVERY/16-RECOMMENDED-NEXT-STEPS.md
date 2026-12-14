# 16 — Recommended Next Steps

*(For Technical Lead & Product Owner decision — no implementation performed in this phase.)*

1. **Disposition Uncommitted Working-Tree Changes:**
   - Review the 9 modified files, 2 untracked files (`.env.example`, `scripts/load-env.js`), and the deleted `SCIPL-OFFICE-BACKEND-DEVELOPMENT-KIT.zip` in `evidence/git-diff-uncommitted.patch`, then either commit cleanly or restore the ZIP.
2. **Resolve `devMockLogin.dev.ts` & Decide Development Strategy:**
   - Either fix the singular capability mismatch in `src/features/auth/devMockLogin.dev.ts` (`tasks.view`, `divisions.view`, `employees.view`, etc.) or retire `devMockLogin.dev.ts` in favor of a local/staging ASP.NET Core dev server.
   - Formally ratify or remove the `web/` (`react-native-web` + Vite) target in `AGENTS.md` and ADRs.
3. **Lock Latest Design Requirements & Subordinate Rules:**
   - Finalize the unresolved rules in [15-OPEN-QUESTIONS-AND-BLOCKERS.md](./15-OPEN-QUESTIONS-AND-BLOCKERS.md) (selfie attendance >5 pending tasks policy, unutilised staff, extra employees, division survey/QC metrics, department workflows) and approve the updated design package before modifying `src/`.
4. **Restore Automated Regression Coverage:**
   - Rebuild Jest integration, contract, RBAC, task, admin, and PDR policy suites using `axios` / `apiClient` mocks (without reintroducing runtime mock transports in `src/`).
5. **Execute Phase 6A (Contract Freeze) -> Phase 6B (Backend Integration):**
   - Finalize OpenAPI 3.1 contracts (including new department, survey/QC, selfie-attendance, and `PDR-10` finance endpoints) jointly with the backend developer, add Zod response validation, and run end-to-end integration against a live staging server.
6. **Resolve Release Gates Before Phase 7:**
   - Plan controlled `zod@4.x` upgrade (`SEC-02`), run physical Android & macOS/iOS builds and hardware tests (biometrics, camera, voice, haptics), and fix `notification.service.ts` initial `unreadCount: 2`.
