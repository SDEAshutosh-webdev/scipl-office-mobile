import { useSessionStore } from '@/engines/session/session.service';
import { secureStorage } from '@/core/storage/secureStorage';
import { queryClient } from '@/core/query/client';

describe('Session Engine (ID-01 & ACL-01)', () => {
  beforeEach(async () => {
    await useSessionStore.getState().signOut();
  });

  it('sets user session and persists tokens to secure storage', async () => {
    const mockSession = {
      userId: 'emp_101',
      name: 'Mahesh Gaikwad',
      phone: '+91 98220 99999',
      accessToken: 'jwt_test_token_101',
      refreshToken: 'rt_test_token_101',
    };

    const mockWorkspaces = [
      {
        workspaceId: '1',
        roleCode: 'Engineer',
        roleLabel: 'Assistant Engineer',
        scopeKind: 'Division' as const,
        permissionVersion: '1',
        capabilities: ['tasks.read', 'tasks.update_progress'],
        dashboardWidgets: ['taskKpis'],
      },
    ];

    await useSessionStore.getState().setUserSession(mockSession, mockWorkspaces);

    expect(useSessionStore.getState().isAuthenticated).toBe(true);
    expect(useSessionStore.getState().user?.name).toBe('Mahesh Gaikwad');

    const storedAccess = await secureStorage.getAccessToken();
    expect(storedAccess).toBe('jwt_test_token_101');
  });

  it('purges query cache and switches workspace on selectWorkspace', async () => {
    const clearSpy = jest.spyOn(queryClient, 'clear');

    const mockSession = {
      userId: 'emp_1',
      name: 'Ashok Rao',
      phone: '+91 98220 12345',
      accessToken: 'jwt_md',
      refreshToken: 'rt_md',
    };

    const mockWorkspaces = [
      {
        workspaceId: '1',
        roleCode: 'MD',
        roleLabel: 'Managing Director',
        scopeKind: 'Global' as const,
        permissionVersion: '1',
        capabilities: ['dashboard.read', 'tasks.assign'],
        dashboardWidgets: ['taskKpis'],
      },
      {
        workspaceId: '2',
        roleCode: 'TeamLead',
        roleLabel: 'Team Lead',
        scopeKind: 'Team' as const,
        permissionVersion: '1',
        capabilities: ['tasks.read'],
        dashboardWidgets: ['taskKpis'],
      },
    ];

    await useSessionStore.getState().setUserSession(mockSession, mockWorkspaces);
    expect(useSessionStore.getState().activeWorkspaceId).toBe('1');

    await useSessionStore.getState().selectWorkspace('2');

    expect(clearSpy).toHaveBeenCalled();
    expect(useSessionStore.getState().activeWorkspaceId).toBe('2');
    expect(useSessionStore.getState().capabilities).toEqual(['tasks.read']);
  });

  it('purges secure storage and unauthenticates user on signOut', async () => {
    await useSessionStore.getState().signOut();

    expect(useSessionStore.getState().isAuthenticated).toBe(false);
    expect(useSessionStore.getState().user).toBeNull();

    const storedAccess = await secureStorage.getAccessToken();
    expect(storedAccess).toBeNull();
  });
});
