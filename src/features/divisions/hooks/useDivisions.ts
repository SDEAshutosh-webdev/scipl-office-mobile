import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/core/query/keys';
import { useSessionStore } from '@/engines/session/session.service';
import { divisionRepository } from '../repositories/division.repository';

export const useDivisionsQuery = () => {
  const organisationId = useSessionStore((s) => s.organisationId);
  return useQuery({
    queryKey: queryKeys.divisions(organisationId),
    queryFn: () => divisionRepository.getDivisions(),
  });
};

export const useDivisionOverviewQuery = (
  divisionId: string,
  period: 'today' | 'week' | 'month' | 'custom' = 'today'
) => {
  const organisationId = useSessionStore((s) => s.organisationId);
  return useQuery({
    queryKey: queryKeys.divisionDetail(organisationId, divisionId, period),
    queryFn: () => divisionRepository.getDivisionOverview(divisionId, period),
    enabled: !!divisionId,
  });
};
