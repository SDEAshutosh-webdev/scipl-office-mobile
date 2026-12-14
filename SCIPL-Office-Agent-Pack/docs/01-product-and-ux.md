# Product & UX Direction (`SCIPL Office`)

- **Target Scale:** 1,000+ employees across SCPL and SSPL, with unified executive and employee workflows on Android, iOS, and Web (`web/`).
- **Languages:** English (`en-IN`) and Marathi (`mr-IN`) are mandatory for every user-facing feature (`src/i18n/en.json`, `src/i18n/mr.json`, Devanagari typography via `resolveTypographyStyle`).

## Implementation Status by Area

| Area | Status | Notes |
|---|---|---|
| **Auth & App Lock** | **Implemented (Frontend)** | Mobile + OTP login (`LoginScreen.tsx`), biometric lock (`AppLockScreen.tsx`); live backend OTP E2E pending |
| **Masters Hub & Organisation Masters (M1)** | **Implemented (Frontend)** | `MastersHubScreen`, `DivisionMasterScreen`, `DepartmentMasterScreen`, `MunicipalCorporationMasterScreen` (`MasterListShell` + `MasterFormSheet`); live backend & `[Authorize(Roles = "SUPER_ADMIN")]` pending (`M1-F03`) |
| **Executive Home & Navigation** | **Implemented (Frontend)** | Unified app navigation (`AdaptiveDockBar`, `ProfileNavigator`); no separate Super Admin app and no mandatory workspace-switching screen |
| **Tasks, Teams, Projects, Attendance, Compare/Trends** | **Implemented UI / Pending Backend Alignment** | Planned for M3–M6 backend alignment |
| **Visual Authority** | **Current Design System** | `src/design-system/` (`claudePalette` + semantic tokens) is active; historical V51/HTML screenshots in `../ux-reference/screenshots/` are preserved as historical reference only, not mandatory pixel authority |
