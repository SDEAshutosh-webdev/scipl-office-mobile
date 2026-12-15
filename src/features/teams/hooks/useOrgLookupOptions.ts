import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/core/query/keys';
import type { PagedResult } from '@/core/api/backendEnvelope';
import { useSessionStore } from '@/engines/session/session.service';
import { isAuthorizedMasterAdmin } from '@/contracts/backendAuth';
import { mastersRepository } from '@/features/masters/repositories/masters.repository';
import { useTranslation } from '@/i18n';

async function fetchAllLookupPages<T>(
  fetchPage: (pageNumber: number) => Promise<PagedResult<T>>
): Promise<T[]> {
  const all: T[] = [];
  let page = 1;
  while (page <= 10) {
    const res = await fetchPage(page);
    all.push(...res.items);
    if (!res.hasNextPage) break;
    page += 1;
  }
  return all;
}

export function useOrgLookupOptions(divisionId?: number) {
  const { t } = useTranslation();
  const isAuthenticated = useSessionStore((s) => s.isAuthenticated);
  const sessionSource = useSessionStore((s) => s.sessionSource);
  const organisationId = useSessionStore((s) => s.organisationId);
  const accountId = useSessionStore((s) => s.accountId);
  const permissionGeneration = useSessionStore((s) => s.permissionGeneration);
  const roleAssignments = useSessionStore((s) => s.roleAssignments);

  const authorized =
    Boolean(organisationId) &&
    isAuthorizedMasterAdmin({ isAuthenticated, sessionSource, roleAssignments });

  const divisionsQuery = useQuery({
    queryKey: queryKeys.mastersLookup(
      organisationId || 'none',
      accountId || 'anon',
      permissionGeneration,
      'divisions',
      { all: true }
    ),
    queryFn: ({ signal }) =>
      fetchAllLookupPages((pageNumber) =>
        mastersRepository.listDivisions({ pageNumber, pageSize: 50, isActive: true }, signal)
      ),
    enabled: authorized,
  });

  const departmentsQuery = useQuery({
    queryKey: queryKeys.mastersLookup(
      organisationId || 'none',
      accountId || 'anon',
      permissionGeneration,
      'departments',
      { all: true }
    ),
    queryFn: ({ signal }) =>
      fetchAllLookupPages((pageNumber) =>
        mastersRepository.listDepartments({ pageNumber, pageSize: 50, isActive: true }, signal)
      ),
    enabled: authorized,
  });

  const corpsQuery = useQuery({
    queryKey: queryKeys.mastersLookup(
      organisationId || 'none',
      accountId || 'anon',
      permissionGeneration,
      'municipalCorporations',
      { all: true, divisionId: divisionId ?? null }
    ),
    queryFn: ({ signal }) =>
      fetchAllLookupPages((pageNumber) =>
        mastersRepository.listMunicipalCorporations(
          {
            pageNumber,
            pageSize: 50,
            isActive: true,
            divisionId: divisionId && divisionId > 0 ? divisionId : undefined,
          },
          signal
        )
    ),
    enabled: authorized,
  });

  const divisionOptions = useMemo(
    () =>
      (divisionsQuery.data ?? []).map((d) => ({
        label: `${d.name} (${d.code})`,
        value: String(d.id),
      })),
    [divisionsQuery.data]
  );

  const corpOptions = useMemo(
    () => [
      { label: t('workspace.common.optional'), value: '' },
      ...(corpsQuery.data ?? []).map((c) => ({
        label: `${c.corporationName} (${c.shortCode})`,
        value: String(c.id),
      })),
    ],
    [corpsQuery.data, t]
  );

  const departmentOptions = useMemo(
    () => [
      { label: t('workspace.common.optional'), value: '' },
      ...(departmentsQuery.data ?? []).map((d) => ({
        label: `${d.name} (${d.code})`,
        value: String(d.id),
      })),
    ],
    [departmentsQuery.data, t]
  );

  return { divisionOptions, corpOptions, departmentOptions };
}
