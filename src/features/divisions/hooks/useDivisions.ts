import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/core/query/keys';
import type { PeriodPreset } from '@/core/api/periodParams';
import { useSessionStore } from '@/engines/session/session.service';
import { mastersRepository } from '@/features/masters/repositories/masters.repository';
import { divisionRepository } from '../repositories/division.repository';

export const useDivisionsQuery = () => {
  const organisationId = useSessionStore((s) => s.organisationId);
  const accountId = useSessionStore((s) => s.accountId || 'anon');
  return useQuery({
    queryKey: [...queryKeys.divisions(organisationId), 'options', accountId],
    queryFn: async () => {
      const page = await mastersRepository.listDivisions({ pageNumber: 1, pageSize: 100 });
      return page.items.map((d) => ({ id: String(d.id), name: d.name, code: d.code }));
    },
    enabled: Boolean(organisationId),
  });
};

export const useDivisionOverviewQuery = (divisionId: string, period: PeriodPreset = 'today') => {
  const organisationId = useSessionStore((s) => s.organisationId);
  const accountId = useSessionStore((s) => s.accountId || 'anon');
  const permissionGeneration = useSessionStore((s) => s.permissionGeneration);
  return useQuery({
    queryKey: [
      ...queryKeys.divisionDetail(organisationId, divisionId, period),
      accountId,
      `perm:${permissionGeneration}`,
    ],
    queryFn: () => divisionRepository.getDivisionOverview(divisionId, period),
    enabled: Boolean(organisationId && divisionId),
  });
};
