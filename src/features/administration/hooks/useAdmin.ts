import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/core/query/keys';
import { useSessionStore } from '@/engines/session/session.service';
import { adminRepository } from '../repositories/admin.repository';

export const useAuditLogsQuery = () => {
  const activeWorkspaceId = useSessionStore((s) => s.activeWorkspaceId);
  return useQuery({
    queryKey: queryKeys.adminAuditLogs(activeWorkspaceId),
    queryFn: () => adminRepository.getAuditLogs(),
  });
};

export const useRoleDelegationsQuery = () => {
  const activeWorkspaceId = useSessionStore((s) => s.activeWorkspaceId);
  return useQuery({
    queryKey: queryKeys.adminDelegations(activeWorkspaceId),
    queryFn: () => adminRepository.getRoleDelegations(),
  });
};

export const useCapabilityMatrixQuery = () => {
  const activeWorkspaceId = useSessionStore((s) => s.activeWorkspaceId);
  return useQuery({
    queryKey: queryKeys.adminCapabilityMatrix(activeWorkspaceId),
    queryFn: () => adminRepository.getCapabilityMatrix(),
  });
};
