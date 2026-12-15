import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { ScreenLayout } from '@/design-system/layouts/ScreenLayout';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { AppIcon } from '@/design-system/primitives/AppIcon';
import { AppIconButton } from '@/design-system/primitives/AppIconButton';
import { AppPressable } from '@/design-system/primitives/AppPressable';
import { SearchBar } from '@/design-system/components/SearchBar';
import { Badge } from '@/design-system/primitives/Badge';
import { EmptyState } from '@/design-system/components/EmptyState';
import { useSessionStore } from '@/engines/session/session.service';
import { isAuthorizedSuperAdmin } from '@/contracts/backendAuth';
import { i18n, useTranslation } from '@/i18n';

export type MastersDestinationRoute =
  | 'DivisionMaster'
  | 'DepartmentMaster'
  | 'MunicipalCorporationMaster'
  | 'RoleMaster'
  | 'ScreenMaster'
  | 'RoleScreenPermissions'
  | 'TeamMemberRoleMaster'
  | 'TeamRolePermissions'
  | 'WorkStatusMaster'
  | 'WorkItemTypeMaster'
  | 'WorkPriorityMaster'
  | 'WorkSeverityMaster'
  | 'WorkDependencyTypeMaster'
  | 'WorkHistoryChangeTypeMaster';

type TranslationKey = Parameters<typeof i18n.t>[0];

export interface MastersHubScreenProps {
  onBack: () => void;
  onNavigateMaster: (route: MastersDestinationRoute) => void;
}

interface MasterDirectoryItem {
  id: string;
  titleKey: TranslationKey;
  subtitleKey: TranslationKey;
  icon: 'MapPin' | 'Building2' | 'Landmark' | 'Users' | 'Shield' | 'ListChecks' | 'Settings';
  route?: MastersDestinationRoute;
  available: boolean;
}

interface MasterDirectoryGroup {
  id: string;
  titleKey: TranslationKey;
  items: MasterDirectoryItem[];
}

const MASTER_GROUPS: MasterDirectoryGroup[] = [
  {
    id: 'organisation',
    titleKey: 'masters.hub.groups.organisation',
    items: [
      {
        id: 'divisions',
        titleKey: 'masters.division.title',
        subtitleKey: 'masters.division.subtitle',
        icon: 'MapPin',
        route: 'DivisionMaster',
        available: true,
      },
      {
        id: 'departments',
        titleKey: 'masters.department.title',
        subtitleKey: 'masters.department.subtitle',
        icon: 'Building2',
        route: 'DepartmentMaster',
        available: true,
      },
      {
        id: 'municipalCorporations',
        titleKey: 'masters.municipalCorporation.title',
        subtitleKey: 'masters.municipalCorporation.subtitle',
        icon: 'Landmark',
        route: 'MunicipalCorporationMaster',
        available: true,
      },
    ],
  },
  {
    id: 'usersAndAccess',
    titleKey: 'masters.hub.groups.usersAndAccess',
    items: [
      {
        id: 'roles',
        titleKey: 'masters.role.title',
        subtitleKey: 'masters.role.subtitle',
        icon: 'Shield',
        route: 'RoleMaster',
        available: true,
      },
      {
        id: 'screens',
        titleKey: 'masters.screen.title',
        subtitleKey: 'masters.screen.subtitle',
        icon: 'ListChecks',
        route: 'ScreenMaster',
        available: true,
      },
      {
        id: 'rolesAndPermissions',
        titleKey: 'masters.permissions.title',
        subtitleKey: 'masters.permissions.subtitle',
        icon: 'Shield',
        route: 'RoleScreenPermissions',
        available: true,
      },
      {
        id: 'teamMemberRoles',
        titleKey: 'masters.teamRole.title',
        subtitleKey: 'masters.teamRole.subtitle',
        icon: 'Users',
        route: 'TeamMemberRoleMaster',
        available: true,
      },
      {
        id: 'teamRolePermissions',
        titleKey: 'masters.teamPermissions.title',
        subtitleKey: 'masters.teamPermissions.subtitle',
        icon: 'Shield',
        route: 'TeamRolePermissions',
        available: true,
      },
    ],
  },
  {
    id: 'taskConfiguration',
    titleKey: 'masters.hub.groups.taskConfiguration',
    items: [
      {
        id: 'workStatuses',
        titleKey: 'masters.workStatus.title',
        subtitleKey: 'masters.workStatus.subtitle',
        icon: 'ListChecks',
        route: 'WorkStatusMaster',
        available: true,
      },
      {
        id: 'workItemTypes',
        titleKey: 'masters.workItemType.title',
        subtitleKey: 'masters.workItemType.subtitle',
        icon: 'ListChecks',
        route: 'WorkItemTypeMaster',
        available: true,
      },
      {
        id: 'workPriorities',
        titleKey: 'masters.workPriority.title',
        subtitleKey: 'masters.workPriority.subtitle',
        icon: 'ListChecks',
        route: 'WorkPriorityMaster',
        available: true,
      },
      {
        id: 'workSeverities',
        titleKey: 'masters.workSeverity.title',
        subtitleKey: 'masters.workSeverity.subtitle',
        icon: 'ListChecks',
        route: 'WorkSeverityMaster',
        available: true,
      },
      {
        id: 'workDependencyTypes',
        titleKey: 'masters.workDependencyType.title',
        subtitleKey: 'masters.workDependencyType.subtitle',
        icon: 'ListChecks',
        route: 'WorkDependencyTypeMaster',
        available: true,
      },
      {
        id: 'workHistoryChangeTypes',
        titleKey: 'masters.workHistoryChangeType.title',
        subtitleKey: 'masters.workHistoryChangeType.subtitle',
        icon: 'ListChecks',
        route: 'WorkHistoryChangeTypeMaster',
        available: true,
      },
    ],
  },
  {
    id: 'systemAdministration',
    titleKey: 'masters.hub.groups.systemAdministration',
    items: [
      {
        id: 'systemAdmin',
        titleKey: 'masters.hub.upcoming.systemConfig',
        subtitleKey: 'masters.hub.upcoming.milestoneM7',
        icon: 'Settings',
        available: false,
      },
    ],
  },
];

export const MastersHubScreen: React.FC<MastersHubScreenProps> = ({
  onBack,
  onNavigateMaster,
}) => {
  const { theme, radius } = useAppTheme();
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const isAuthenticated = useSessionStore((s) => s.isAuthenticated);
  const sessionSource = useSessionStore((s) => s.sessionSource);
  const roleAssignments = useSessionStore((s) => s.roleAssignments);
  const isSuperAdmin = isAuthorizedSuperAdmin({ isAuthenticated, sessionSource, roleAssignments });

  const filteredGroups = useMemo(() => {
    const q = search.trim().toLowerCase();
    return MASTER_GROUPS.map((group) => {
      const groupTitle = t(group.titleKey).toLowerCase();
      const visibleItems = group.items.filter((item) => {
        if (item.route === 'RoleScreenPermissions' && !isSuperAdmin) {
          return false;
        }
        if (!q) return true;
        const title = t(item.titleKey).toLowerCase();
        const subtitle = t(item.subtitleKey).toLowerCase();
        return groupTitle.includes(q) || title.includes(q) || subtitle.includes(q);
      });
      return { ...group, items: visibleItems };
    }).filter((group) => group.items.length > 0);
  }, [search, t, isSuperAdmin]);

  const header = (
    <View style={[styles.header, { borderBottomColor: theme.border, backgroundColor: theme.surface }]}>
      <AppIconButton
        icon="ArrowLeft"
        size={20}
        onPress={onBack}
        accessibilityLabel={t('common.back')}
        testID="masters-hub-back"
      />
      <View style={styles.headerText}>
        <AppText variant="h3" weight="700">
          {t('masters.hub.title')}
        </AppText>
        <AppText variant="caption" tone="secondary">
          {t('masters.hub.subtitle')}
        </AppText>
      </View>
    </View>
  );

  return (
    <ScreenLayout header={header} scrollable={false}>
      <View style={styles.searchBox} testID="masters-hub-search">
        <SearchBar
          value={search}
          onChangeText={setSearch}
          placeholder={t('masters.hub.searchPlaceholder')}
        />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {filteredGroups.length === 0 ? (
          <EmptyState
            title={t('masters.hub.noMatchesTitle')}
            description={t('masters.hub.noMatchesDescription')}
          />
        ) : (
          filteredGroups.map((group) => (
            <View key={group.id} style={styles.group}>
              <AppText variant="captionMedium" weight="500" tone="muted" style={styles.groupTitle}>
                {t(group.titleKey)}
              </AppText>
              <View style={[styles.groupList, { backgroundColor: theme.surface, borderColor: theme.border, borderRadius: radius.card }]}>
                {group.items.map((item, idx) => {
                  const isInteractive = item.available && Boolean(item.route);
                  return (
                    <AppPressable
                      key={item.id}
                      testID={`masters-hub-item-${item.id}`}
                      disabled={!isInteractive}
                      onPress={() => {
                        if (isInteractive && item.route) {
                          onNavigateMaster(item.route);
                        }
                      }}
                      style={[
                        styles.row,
                        idx > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.borderSubtle },
                        { opacity: isInteractive ? 1 : 0.65 },
                      ]}
                      accessibilityLabel={t(item.titleKey)}
                    >
                      <View
                        style={[
                          styles.iconWrap,
                          {
                            backgroundColor: isInteractive ? theme.accentLight : theme.surfaceSubtle,
                            borderRadius: radius.sm,
                          },
                        ]}
                      >
                        <AppIcon
                          name={item.icon}
                          size={18}
                          color={isInteractive ? theme.primary : theme.textMuted}
                        />
                      </View>
                      <View style={styles.rowText}>
                        <AppText variant="body" weight="600">
                          {t(item.titleKey)}
                        </AppText>
                        <AppText variant="caption" tone="secondary" numberOfLines={2}>
                          {t(item.subtitleKey)}
                        </AppText>
                      </View>
                      {isInteractive ? (
                        <AppIcon name="ChevronRight" size={18} color={theme.textMuted} />
                      ) : (
                        <Badge
                          label={t('masters.hub.upcomingBadge')}
                          tone="default"
                        />
                      )}
                    </AppPressable>
                  );
                })}
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </ScreenLayout>
  );
};

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, gap: 8 },
  headerText: { flex: 1 },
  searchBox: { paddingHorizontal: 14, paddingTop: 10, paddingBottom: 4 },
  content: { padding: 14, gap: 18, paddingBottom: 28 },
  group: { gap: 8 },
  groupTitle: { paddingHorizontal: 4 },
  groupList: { borderWidth: 1, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 12, gap: 12, minHeight: 56 },
  iconWrap: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  rowText: { flex: 1, gap: 2 },
});
