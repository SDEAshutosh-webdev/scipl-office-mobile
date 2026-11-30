import { activateTestSession } from '../helpers/sessionTestHelper';
import { appConfig } from '@/core/config';
import { apiClient } from '@/core/api/client';
import { adminRepository } from '@/features/administration/repositories/admin.repository';
import { sessionService, useSessionStore } from '@/engines/session/session.service';

describe('Administration & Security Governance Tests', () => {
  const originalUseMock = appConfig.useMockApi;

  beforeAll(async () => {
    appConfig.useMockApi = true;
    await activateTestSession();});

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

    // Switch to limited employee profile
    const { MOCK_PROFILES } = require('@/core/auth/mockProfiles.dev');
    await activateTestSession(MOCK_PROFILES['acc-emp-01']);
    const teamLeadMatrix = await adminRepository.getCapabilityMatrix();
    const adminDelegationsCap = teamLeadMatrix.find((c) => c.key === 'admins.manage_delegations');
    expect(adminDelegationsCap?.granted).toBe(false);

    // Switch back to MD
    await activateTestSession();
  });
});

