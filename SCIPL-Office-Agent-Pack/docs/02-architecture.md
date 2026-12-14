# Full-Stack Architecture (`proapp` + `DirectorDashboard-BackEnd` + `DirectorDashboard-Database`)

## Repositories & Ownership

| Repository | Stack | Owner | Revision |
|---|---|---|---|
| `proapp` | Bare React Native `0.88.1`, React `19.3.0`, strict TS, New Architecture, Hermes, Metro, `react-native-web` (`web/`) | Frontend Developer | `b17cc7e` (+ M0/M1) |
| `DirectorDashboard-BackEnd` | ASP.NET Core .NET 10 Clean Architecture (`TaskApp.Api`, `Application`, `Core`, `Infrastructure`, `Worker`) | Backend Developer | `de0121a` |
| `DirectorDashboard-Database` | SQL Server **Database-First** (`TaskAppDb`, `[dbo]` schema) + federated SCPL/SSPL read-only DBs | Database / Authorized Backend Developer | `fabd638` |

## Frontend Dependency Direction (Implemented)

- `src/app` & `src/navigation` -> `src/features/*` -> `hooks` (TanStack Query) -> `repositories` -> `src/core/api/client.ts` + `backendEnvelope.ts`
- `src/engines/*` -> `src/native/adapters/*` (`.ts` native, `.web.ts` web)
- `src/shared`, `src/core`, `src/design-system` must not import business features (enforced by `tests/unit/architecture-boundaries.test.ts`).
- **Removed / Superseded:** Runtime mock business transport (`USE_MOCK_API`, `mockTransport.ts`) was removed. `ENABLE_DEV_MOCK_LOGIN` is `__DEV__`-only and blocked from calling authenticated backend APIs.
