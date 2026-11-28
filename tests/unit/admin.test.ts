import { appConfig } from '@/core/config';
import { apiClient } from '@/core/api/client';
import { adminRepository } from '@/features/administration/repositories/admin.repository';
import { sessionService, useSessionStore } from '@/engines/session/session.service';

describe('Administration & Security Governance Tests', () => {
  const originalUseMock = appConfig.useMockApi;

  beforeAll(async () => {
    appConfig.useMockApi = true;
    const workspaces: any[] = await apiClient.get('/me/workspaces');
    await useSessionStore.getState().setUserSession(
      {
        userId: 'emp_1',
        name: 'Ashok Rao',
        phone: '+91 98220 12345',
        accessToken: 'mock_jwt_token_md',
        refreshToken: 'mock_refresh_token_md',
      },
      workspaces
    );
  });

  afterAll(async () => {
    await useSessionStore.getState().signOut();
    appConfig.useMockApi = originalUseMock;
  });

  it('retrieves security audit logs', async () => {
    const logs = await adminRepository.getAuditLogs();
    expect(logs.length).toBeGreaterThan(0);
    expect(logs[0]).toHaveProperty('action');
    expect(logs[0]).toHaveProperty('ipAddress');
    expect(logs[0]).toHaveProperty('status');
  });

  it('retrieves active role delegations', async () => {
    const delegations = await adminRepository.getRoleDelegations();
    expect(delegations.length).toBeGreaterThan(0);
    expect(delegations[0]).toHaveProperty('delegatorName');
    expect(delegations[0]).toHaveProperty('delegateeName');
    expect(delegations[0]).toHaveProperty('validUntilUtc');
  });

  it('computes capability matrix granting based on active workspace permissions', async () => {
    // Current workspace is MD (Global, all capabilities granted)
    const matrix = await adminRepository.getCapabilityMatrix();
    expect(matrix.length).toBeGreaterThan(0);

    const taskAssignCap = matrix.find((c) => c.key === 'tasks.assign');
    expect(taskAssignCap).toBeDefined();
    expect(taskAssignCap?.granted).toBe(true);

    // Switch to limited workspace
    await sessionService.switchWorkspace('2'); // TeamLead workspace
    const teamLeadMatrix = await adminRepository.getCapabilityMatrix();
    const adminDelegationsCap = teamLeadMatrix.find((c) => c.key === 'admins.manage_delegations');
    expect(adminDelegationsCap?.granted).toBe(false);

    // Switch back to MD
    await sessionService.switchWorkspace('1');
  });
});
