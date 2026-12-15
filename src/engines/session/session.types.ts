import { UnifiedUserProfile } from '@/contracts/unifiedProfile';
import {
  ScopeType,
  ScopedRoleAssignment,
  OrganisationalMemberships,
} from '@/core/auth/authorization';

export interface UserSession {
  userId: string;
  accountId: string;
  employeeId: string;
  organisationId: string;
  name: string;
  phone: string;
  accessToken: string;
  refreshToken: string;
}

export type SessionAuthSource = 'real';

export type StartupStatus =
  | 'initializing'
  | 'restoring'
  | 'authenticated'
  | 'unauthenticated'
  | 'recovery';

export type RestoreErrorKind =
  | 'network'
  | 'timeout'
  | 'server_unavailable'
  | 'storage'
  | null;

export type OnboardingStep =
  | 'access_summary'
  | 'device_permissions'
  | 'security_enrollment'
  | 'completed';

export interface SessionCredentials {
  accessToken: string;
  refreshToken: string;
  source?: SessionAuthSource;
}

export interface SessionState {
  isAuthenticated: boolean;
  sessionSource: SessionAuthSource | null;
  hasRestoredCredentials: boolean;
  isLocked: boolean;
  appLockEnabled: boolean;
  onboardingStep: OnboardingStep;
  lockInstanceId: number;
  isRestoring: boolean;
  startupStatus: StartupStatus;
  restoreErrorKind: RestoreErrorKind;
  restoreErrorMessage: string | null;
  accountId: string;
  employeeId: string;
  organisationId: string;
  permissionGeneration: number;
  roleAssignments: ScopedRoleAssignment[];
  memberships: OrganisationalMemberships | null;
  profile: UnifiedUserProfile | null;
  user: UserSession | null;
  capabilities: string[];
  lastSignOutPersistenceError: string | null;
  activateSession: (
    credentials: SessionCredentials,
    profile: UnifiedUserProfile,
    shouldCommit?: () => boolean
  ) => Promise<boolean>;
  restoreSession: () => Promise<boolean>;
  refreshAccessToken: () => Promise<string | null>;
  enableAppLockWithAuth: (promptMessage?: string) => Promise<{ success: boolean; error?: string }>;
  disableAppLock: () => Promise<{ success: boolean; error?: string }>;
  lockApp: () => void;
  signOut: () => Promise<void>;
  replaceProfile: (profile: UnifiedUserProfile) => Promise<void>;
  bumpPermissionGeneration: () => void;
  canSee: (capability: string) => boolean;
  canAccess: (
    capability: string,
    scopeType: ScopeType,
    scopeId?: string | null,
    targetOrganisationId?: string | null
  ) => boolean;
}
