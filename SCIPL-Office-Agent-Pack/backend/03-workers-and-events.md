# Background Workers & Events (`DirectorDashboard-BackEnd`, rev `de0121a`)

## Implemented (`TaskApp.Worker/Worker.cs`)

- `TaskApp.Worker` is a .NET `BackgroundService` that creates an `IServiceScopeFactory` scope every 30 seconds to safely resolve `IUnitOfWork` and log cycle health.

## Not Yet Implemented (Proposed / Future)

- **Durable SQL Outbox / Recurrence Scheduler / Push Dispatch:** There is currently no SQL outbox table (`OutboxMessages`) in `01_base_schema.sql` and no scheduled recurrence or SignalR/FCM dispatch job implemented in `TaskApp.Worker`.
- **Frontend Realtime & Notifications (`src/engines/realtime/`, `src/engines/notifications/`):** Typed provider interfaces (`IRealtimeTransportProvider`, `IPushRegistrationProvider`) exist on the frontend; live server integration remains **pending**.
