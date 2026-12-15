import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useInfiniteQuery } from '@tanstack/react-query';
import type { PagedResult } from '@/core/api/backendEnvelope';
import { getLocalizedErrorMessage } from '@/core/errors/AppError';
import { queryKeys } from '@/core/query/keys';
import { isAuthorizedMasterAdmin } from '@/contracts/backendAuth';
import { BottomSheet } from '@/design-system/components/BottomSheet';
import { EmptyState } from '@/design-system/components/EmptyState';
import { ErrorState } from '@/design-system/components/ErrorState';
import { ListFooterStatus } from '@/design-system/components/ListFooterStatus';
import { SearchBar } from '@/design-system/components/SearchBar';
import { AppIcon } from '@/design-system/primitives/AppIcon';
import { AppText } from '@/design-system/primitives/AppText';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { useSessionStore } from '@/engines/session/session.service';
import { mastersRepository } from '@/features/masters/repositories/masters.repository';
import { useLanguageStore, useTranslation } from '@/i18n';

export type MasterLookupKind = 'divisions' | 'departments' | 'municipalCorporations';

export interface MasterLookupOption {
  id: number;
  label: string;
  subtitle?: string;
}

export interface MasterLookupPickerSheetProps {
  visible: boolean;
  kind: MasterLookupKind;
  title: string;
  divisionId?: number;
  selectedId?: number | null;
  allowClear?: boolean;
  onSelect: (option: MasterLookupOption | null) => void;
  onClose: () => void;
}

export const MasterLookupPickerSheet: React.FC<MasterLookupPickerSheetProps> = ({
  visible,
  kind,
  title,
  divisionId,
  selectedId,
  allowClear = false,
  onSelect,
  onClose,
}) => {
  const { theme, radius } = useAppTheme();
  const { t } = useTranslation();
  const language = useLanguageStore((s) => s.language);

  const isAuthenticated = useSessionStore((s) => s.isAuthenticated);
  const sessionSource = useSessionStore((s) => s.sessionSource);
  const organisationId = useSessionStore((s) => s.organisationId);
  const accountId = useSessionStore((s) => s.accountId);
  const permissionGeneration = useSessionStore((s) => s.permissionGeneration);
  const roleAssignments = useSessionStore((s) => s.roleAssignments);

  const authorized =
    Boolean(organisationId) &&
    isAuthorizedMasterAdmin({ isAuthenticated, sessionSource, roleAssignments });

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchInput.trim()), 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (!visible) {
      setSearchInput('');
      setDebouncedSearch('');
    }
  }, [visible]);

  const query = useInfiniteQuery({
    queryKey: queryKeys.mastersLookup(
      organisationId || 'none',
      accountId || 'anon',
      permissionGeneration,
      kind,
      { search: debouncedSearch, divisionId: divisionId ?? null }
    ),
    queryFn: async ({ pageParam, signal }): Promise<PagedResult<MasterLookupOption>> => {
      const pageNumber = pageParam as number;
      const base = { pageNumber, pageSize: 25, isActive: true, searchTerm: debouncedSearch || undefined };
      if (kind === 'divisions') {
        const res = await mastersRepository.listDivisions(base, signal);
        return { ...res, items: res.items.map((d) => ({ id: d.id, label: d.name, subtitle: d.code })) };
      }
      if (kind === 'departments') {
        const res = await mastersRepository.listDepartments(base, signal);
        return { ...res, items: res.items.map((d) => ({ id: d.id, label: d.name, subtitle: d.code })) };
      }
      const res = await mastersRepository.listMunicipalCorporations(
        { ...base, divisionId: divisionId && divisionId > 0 ? divisionId : undefined },
        signal
      );
      return {
        ...res,
        items: res.items.map((c) => ({ id: c.id, label: c.corporationName, subtitle: c.shortCode })),
      };
    },
    initialPageParam: 1,
    getNextPageParam: (lastPage) => (lastPage.hasNextPage ? lastPage.pageNumber + 1 : undefined),
    enabled: visible && authorized,
  });

  const items = useMemo(() => {
    const seen = new Set<number>();
    const out: MasterLookupOption[] = [];
    for (const p of query.data?.pages ?? []) {
      for (const item of p.items) {
        if (!seen.has(item.id)) {
          seen.add(item.id);
          out.push(item);
        }
      }
    }
    return out;
  }, [query.data?.pages]);

  return (
    <BottomSheet visible={visible} onClose={onClose} title={title}>
      <View style={styles.container}>
        <SearchBar
          value={searchInput}
          onChangeText={setSearchInput}
          onClear={() => setSearchInput('')}
          placeholder={t('common.search')}
        />
        {allowClear && selectedId ? (
          <Pressable
            onPress={() => onSelect(null)}
            style={[styles.clearRow, { borderColor: theme.border, borderRadius: radius.md }]}
          >
            <AppText variant="caption" tone="primary" weight="600">
              {t('workspace.common.clear')}
            </AppText>
          </Pressable>
        ) : null}
        {query.isLoading ? (
          <View style={styles.centered}>
            <ActivityIndicator color={theme.primary} size="large" />
          </View>
        ) : query.isError ? (
          <ErrorState
            message={getLocalizedErrorMessage(query.error, language)}
            onRetry={() => void query.refetch()}
          />
        ) : items.length === 0 ? (
          <EmptyState title={t('common.none')} description={t('workspace.users.emptyDescription')} />
        ) : (
          <FlatList
            data={items}
            keyExtractor={(item) => String(item.id)}
            style={styles.list}
            keyboardShouldPersistTaps="handled"
            onEndReached={() => {
              if (query.hasNextPage && !query.isFetchingNextPage && !query.isFetchNextPageError) {
                void query.fetchNextPage();
              }
            }}
            onEndReachedThreshold={0.4}
            renderItem={({ item }) => {
              const selected = item.id === selectedId;
              return (
                <Pressable
                  onPress={() => onSelect(item)}
                  style={[
                    styles.row,
                    {
                      borderBottomColor: theme.border,
                      backgroundColor: selected ? theme.surfaceSubtle : theme.surface,
                    },
                  ]}
                >
                  <View style={styles.flexOne}>
                    <AppText variant="body" weight={selected ? '600' : '400'}>
                      {item.label}
                    </AppText>
                    {item.subtitle ? (
                      <AppText variant="caption" tone="muted">
                        {item.subtitle}
                      </AppText>
                    ) : null}
                  </View>
                  {selected ? <AppIcon name="Check" size={16} color={theme.primary} /> : null}
                </Pressable>
              );
            }}
            ListFooterComponent={
              <ListFooterStatus
                isFetchingNextPage={query.isFetchingNextPage}
                hasNextPage={Boolean(query.hasNextPage)}
                isFetchNextPageError={query.isFetchNextPageError}
                onRetryNextPage={() => void query.fetchNextPage()}
                itemCount={items.length}
              />
            }
          />
        )}
      </View>
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  container: { maxHeight: 460, gap: 10 },
  centered: { paddingVertical: 32, alignItems: 'center' },
  clearRow: { padding: 8, borderWidth: 1, alignItems: 'center' },
  list: { maxHeight: 340 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    minHeight: 44,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  flexOne: { flex: 1 },
});
