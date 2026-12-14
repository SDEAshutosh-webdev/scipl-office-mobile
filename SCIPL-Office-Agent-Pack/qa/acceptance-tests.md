# Acceptance Criteria & Verification Gates (M0 / M1)

## Automated & Build Gates (PASS on M0/M1 Submission)

- `npm run typecheck` (`tsc --noEmit`): exit `0`
- `npm run lint`: exit `0`
- `npm test -- --no-coverage`: **24/24 suites, 135/135 tests** (exit `0`), including `tests/unit/m0-m1-auth-and-masters.test.tsx`
- `npm run web:build`: exit `0`
- Metro Android release bundle: exit `0`
- Android Debug & Release Gradle builds: exit `0` (`BUILD SUCCESSFUL in 1m 13s`)

## Open Functional & Platform Gates (BLOCKED / Pending)

- **Live Backend E2E (`M1-F03`):** Real `SUPER_ADMIN` OTP login, unauthorized `EMPLOYEE` rejection (`403`), Division/Department/MunicipalCorporation CRUD, duplicate rejection, dependency-aware deletion, and `401` token refresh against a secured running `DirectorDashboard-BackEnd` instance.
- **Authorization & Identity Confirmation (`M1-F01`, `M1-F02`):** Confirm backend-authoritative capability mapping and `organisationId` model.
- **Physical Platform Gates (`M1-F04`):** Physical Android device runtime/screenshots (biometrics, haptics, voice) and iOS Xcode build/device checks.
