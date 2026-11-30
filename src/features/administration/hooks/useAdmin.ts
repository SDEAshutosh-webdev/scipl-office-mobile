import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/core/query/keys';
import { useSessionStore } from '@/engines/session/session.service';
import { adminRepository } from '../repositories/admin.repository';

export const useAuditLogsQuery = () => {
  const organisationId = useSessionStore((s) => s.organisationId);
  return useQuery({
    queryKey: queryKeys.adminAuditLogs(organisationId),
    queryFn: () => adminRepository.getAuditLogs(),
  });
};

export const useRoleDelegationsQuery = () => {
  const organisationId = useSessionStore((s) => s.organisationId);
  return useQuery({
    queryKey: queryKeys.adminDelegations(organisationId),
    queryFn: () => adminRepository.getRoleDelegations(),
  });
};

export const useCapabilityMatrixQuery = () => {
  const organisationId = useSessionStore((s) => s.organisationId);
  return useQuery({
    queryKey: queryKeys.adminCapabilityMatrix(organisationId),
    queryFn: () => adminRepository.getCapabilityMatrix(),
  });
};
