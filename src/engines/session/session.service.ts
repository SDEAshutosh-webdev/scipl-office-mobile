import { create } from 'zustand';
import { Workspace } from '@/contracts/models';
import { apiClient } from '@/core/api/client';
import { queryClient } from '@/core/query/client';

export interface UserSession {
  userId: string;
  name: string;
  phone: string;
  accessToken: string;
  refreshToken: string;
}

interface SessionState {
  isAuthenticated: boolean;
  isLocked: boolean;
  activeWorkspaceId: string;
  user: UserSession | null;
  workspaces: Workspace[];
  capabilities: string[];
  setUserSession: (session: UserSession, workspaces: Workspace[]) => void;
  selectWorkspace: (workspaceId: string) => void;
  lockApp: () => void;
  unlockApp: () => void;
  signOut: () => void;
  can: (capability: string) => boolean;
}

export const useSessionStore = create<SessionState>((set, get) => ({
  isAuthenticated: true, // Default active session with mock data for instant dev preview
  isLocked: false,
  activeWorkspaceId: '1',
  user: {
    userId: 'emp_1',
    name: 'Ashok Rao',
    phone: '+91 98220 12345',
    accessToken: 'mock_jwt_token_md',
    refreshToken: 'mock_refresh_token_md',
  },
  workspaces: [
    {
      workspaceId: '1',
      roleCode: 'MD',
      roleLabel: 'Managing Director',
      scopeKind: 'Global',
      permissionVersion: '1',
      capabilities: [
        'dashboard.read',
        'tasks.read',
        'tasks.assign',
        'tasks.assign_bulk',
        'tasks.review',
        'tasks.hold',
        'tasks.close',
        'tasks.reopen',
        'attendance.read_scope',
        'divisions.read',
        'teams.read',
        'projects.read',
        'employees.read',
        'admins.manage_delegations',
        'roles.read',
      ],
      dashboardWidgets: [
        'quickAssignment',
        'taskKpis',
        'dailySummary',
        'attendanceOverview',
        'needsAttention',
        'divisionsCatalogue',
        'teamsList',
        'peopleRail',
      ],
    },
    {
      workspaceId: '2',
      roleCode: 'TeamLead',
      roleLabel: 'Team Lead - Ward Operations',
      scopeKind: 'Team',
      scopeId: '15',
      permissionVersion: '1',
      capabilities: [
        'dashboard.read',
        'tasks.read',
        'tasks.assign',
        'tasks.review',
        'attendance.read_scope',
        'teams.read',
        'employees.read',
      ],
      dashboardWidgets: [
        'quickAssignment',
        'taskKpis',
        'dailySummary',
        'attendanceOverview',
        'peopleRail',
      ],
    },
  ],
  capabilities: [
    'dashboard.read',
    'tasks.read',
    'tasks.assign',
    'tasks.assign_bulk',
    'tasks.review',
    'tasks.hold',
    'tasks.close',
    'tasks.reopen',
    'attendance.read_scope',
    'divisions.read',
    'teams.read',
    'projects.read',
    'employees.read',
    'admins.manage_delegations',
    'roles.read',
  ],

  setUserSession: (session, workspaces) => {
    apiClient.setToken(session.accessToken);
    const activeWs = workspaces[0];
    if (activeWs) {
      apiClient.setWorkspace(activeWs.workspaceId);
    }
    set({
      isAuthenticated: true,
      isLocked: false,
      user: session,
      workspaces,
      activeWorkspaceId: activeWs ? activeWs.workspaceId : '1',
      capabilities: activeWs ? activeWs.capabilities : [],
    });
  },

  selectWorkspace: (workspaceId: string) => {
    const ws = get().workspaces.find((w) => w.workspaceId === workspaceId);
    if (!ws) return;

    // Isolate & purge cache on workspace switch as required
    queryClient.clear();
    apiClient.setWorkspace(workspaceId);

    set({
      activeWorkspaceId: workspaceId,
      capabilities: ws.capabilities,
    });
  },

  lockApp: () => set({ isLocked: true }),
  unlockApp: () => set({ isLocked: false }),

  signOut: () => {
    queryClient.clear();
    apiClient.setToken(null);
    set({
      isAuthenticated: false,
      isLocked: false,
      user: null,
      workspaces: [],
      capabilities: [],
    });
  },

  can: (capability: string) => {
    return get().capabilities.includes(capability);
  },
}));
