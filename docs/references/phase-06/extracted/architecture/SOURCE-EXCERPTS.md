# Relevant Actual Source Excerpts

**Baseline Commit:** `9035296`

## 1. `src/core/api/client.ts` (Lines 41–102)
Demonstrates `workspaceId` header injection and per-workspace `AbortController` cancellation:
```ts
  public setWorkspace(workspaceId: string) {
    if (this.workspaceId !== workspaceId) {
      this.cancelWorkspaceRequests(this.workspaceId);
    }
    this.workspaceId = workspaceId;
  }
...
      config.headers['x-workspace-id'] = this.workspaceId;
```

## 2. `src/engines/session/session.service.ts` (Lines 341–384) — P5-F02 Evidence
Demonstrates the development mock restoration branch returning `true` at line 366 before offline/sync recovery:
```ts
            if (appConfig.useMockApi) {
              if (gen !== sessionGeneration) {
                return false;
              }
              apiClient.setToken(accessToken);
              apiClient.setActiveUserId(data.user.userId);
              apiClient.setWorkspace(data.activeWorkspaceId);
              ...
              return true;
            }
```

## 3. `src/engines/attachments/attachment.service.ts` (Lines 513–519) — P5-F01 Evidence
Demonstrates `cleanupAbandonedFiles()` calling `offlineService.getAllDurableProtectedUris()` without a fail-closed guard if SQLite is unavailable:
```ts
  public async cleanupAbandonedFiles(): Promise<void> {
    await this.retryPendingDeletions();
    const { offlineService } = require('@/engines/offline/offline.service');
    const durableUris: string[] = await offlineService.getAllDurableProtectedUris();
    const protectedSet = new Set<string>([...this.getProtectedUris(), ...durableUris]);
    await attachmentAdapter.cleanupAbandonedFiles(Array.from(protectedSet));
  }
```

## 4. `src/engines/sync/sync.service.ts` (Lines 114–117, 218–224) — P5-F03 Evidence
Demonstrates `pendingCount` counting only `Pending` (excluding eligible `Failed` items), whereas `drainOutbox` filters `(i.status === 'Pending' || i.status === 'Failed')`:
```ts
    set({
      outbox: items,
      pendingCount: items.filter((i) => i.status === 'Pending').length,
    });
```
```ts
    const pending = outbox.filter(
      (i) =>
        (i.status === 'Pending' || i.status === 'Failed') &&
        i.accountId === scope.accountId &&
        i.workspaceId === scope.workspaceId &&
        (options?.ignoreBackoff || (i.nextRetryAtMs ?? 0) <= nowMs)
    );
```
