import React, { useMemo } from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { AppButton } from '@/design-system/primitives/AppButton';
import { SearchBar } from '@/design-system/components/SearchBar';
import { Avatar } from '@/design-system/components/Avatar';
import { EmployeeItem } from '@/contracts/models';
import { useTranslation } from '@/i18n';

export interface QuickActionCardProps {
  searchQuery: string;
  onSearchChange: (text: string) => void;
  onMicPress: () => void;
  isRecording?: boolean;
  voiceFeedback?: string | null;
  onAssignPress: (recipientId?: string) => void;
  onMyTasksPress: () => void;
  onSelectEmployee?: (employeeId: string) => void;
  onOpenDirectory?: () => void;
  employees?: EmployeeItem[];
  canAssign?: boolean;
  assignLabel?: string;
  myTasksLabel?: string;
  myTasksCount?: number;
  searchPlaceholder?: string;
}

export const QuickActionCard: React.FC<QuickActionCardProps> = ({
  searchQuery,
  onSearchChange,
  onMicPress,
  isRecording = false,
  voiceFeedback,
  onAssignPress,
  onMyTasksPress,
  onSelectEmployee,
  onOpenDirectory,
  employees = [],
  canAssign = true,
  assignLabel,
  myTasksLabel,
  myTasksCount = 0,
  searchPlaceholder,
}) => {
  const { theme, radius, elevation } = useAppTheme();
  const { t } = useTranslation();
  const resolvedAssignLabel = assignLabel ?? t('home.assignTask');
  const resolvedMyTasksLabel = myTasksLabel ?? t('home.myTasks');
  const resolvedSearchPlaceholder = searchPlaceholder ?? t('home.searchEmployeePlaceholder');

  const matchedEmployees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return employees
      .filter((emp) => {
        const initials = emp.name
          .split(' ')
          .map((part) => part[0] ?? '')
          .join('')
          .toLowerCase();
        return (
          emp.name.toLowerCase().includes(q) ||
          initials.includes(q) ||
          emp.designation.toLowerCase().includes(q) ||
          emp.divisionName.toLowerCase().includes(q)
        );
      })
      .slice(0, 4);
  }, [employees, searchQuery]);

  return (
    <View
      style={[
        styles.card,
        elevation.hero,
        {
          backgroundColor: theme.surface,
          borderColor: theme.accentBorder,
          borderRadius: radius.hero,
        },
      ]}
      accessibilityLabel={resolvedAssignLabel}
    >
      <View style={styles.headerRow}>
        <AppText variant="title" weight="700">
          {resolvedAssignLabel}
        </AppText>
        <Pressable
          onPress={onMyTasksPress}
          style={({ pressed }) => [
            styles.myTasksPill,
            {
              backgroundColor: theme.accentLight,
              borderRadius: radius.full,
              opacity: pressed ? 0.78 : 1,
            },
          ]}
          accessibilityRole="button"
          accessibilityLabel={`${resolvedMyTasksLabel} (${myTasksCount})`}
        >
          <AppText variant="label" color={theme.accentDark} weight="700">
            {resolvedMyTasksLabel}
          </AppText>
          <View
            style={[
              styles.countBadge,
              { backgroundColor: theme.badgeSuccess, borderRadius: radius.full },
            ]}
          >
            <AppText variant="captionMedium" color={theme.onPrimary} weight="800">
              {myTasksCount}
            </AppText>
          </View>
        </Pressable>
      </View>

      <SearchBar
        value={searchQuery}
        onChangeText={onSearchChange}
        onMicPress={onMicPress}
        isRecording={isRecording}
        variant="hero"
        placeholder={resolvedSearchPlaceholder}
      />

      {voiceFeedback ? (
        <View
          style={[
            styles.feedbackBox,
            { backgroundColor: theme.warningLight, borderRadius: radius.sm },
          ]}
        >
          <AppText variant="captionMedium" color={theme.warning}>
            {voiceFeedback}
          </AppText>
        </View>
      ) : null}

      {searchQuery.trim().length > 0 && (
        <View style={[styles.suggestionsList, { borderTopColor: theme.borderSubtle }]}>
          {matchedEmployees.length > 0 ? (
            matchedEmployees.map((emp) => (
              <View
                key={emp.id}
                style={[styles.suggestionRow, { borderBottomColor: theme.borderSubtle }]}
              >
                <Pressable
                  style={styles.suggestionInfo}
                  onPress={() =>
                    onSelectEmployee ? onSelectEmployee(emp.id) : onAssignPress(emp.id)
                  }
                  accessibilityRole="button"
                  accessibilityLabel={`${emp.name}, ${emp.designation}`}
                >
                  <Avatar name={emp.name} size={34} />
                  <View style={styles.suggestionText}>
                    <AppText variant="bodyMedium" weight="700" numberOfLines={1}>
                      {emp.name}
                    </AppText>
                    <AppText variant="caption" tone="muted" numberOfLines={1}>
                      {emp.divisionName} · {emp.openTasksCount} open
                    </AppText>
                  </View>
                </Pressable>
                <View style={styles.suggestionActions}>
                  {onSelectEmployee ? (
                    <Pressable
                      onPress={() => onSelectEmployee(emp.id)}
                      style={[
                        styles.miniBtn,
                        {
                          borderColor: theme.accentBorder,
                          backgroundColor: theme.surface,
                          borderRadius: radius.full,
                        },
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={`View tasks of ${emp.name}`}
                    >
                      <AppText variant="captionMedium" color={theme.accentDark} weight="700">
                        Tasks
                      </AppText>
                    </Pressable>
                  ) : null}
                  {canAssign ? (
                    <Pressable
                      onPress={() => onAssignPress(emp.id)}
                      style={[
                        styles.miniBtn,
                        {
                          borderColor: theme.navy,
                          backgroundColor: theme.navy,
                          borderRadius: radius.full,
                        },
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={`Assign task to ${emp.name}`}
                    >
                      <AppText variant="captionMedium" color={theme.onNavy} weight="700">
                        Assign
                      </AppText>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            ))
          ) : (
            <AppText variant="caption" tone="muted" style={styles.noMatchText}>
              No matching employee for "{searchQuery.trim()}".
            </AppText>
          )}
          {onOpenDirectory ? (
            <Pressable
              onPress={onOpenDirectory}
              style={styles.noMatchText}
              accessibilityRole="button"
              accessibilityLabel="Search all employees"
            >
              <AppText variant="captionMedium" color={theme.accent} weight="700">
                Search all employees →
              </AppText>
            </Pressable>
          ) : null}
        </View>
      )}

      <View style={styles.buttonRow}>
        {canAssign ? (
          <AppButton
            label={resolvedAssignLabel}
            variant="primary"
            onPress={() => onAssignPress()}
            style={styles.btn}
          />
        ) : null}
        <AppButton
          label={`${resolvedMyTasksLabel} (${myTasksCount})`}
          variant={canAssign ? 'secondary' : 'primary'}
          onPress={onMyTasksPress}
          style={styles.btn}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderWidth: 2,
    padding: 12,
    gap: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  myTasksPill: {
    minHeight: 32,
    paddingLeft: 12,
    paddingRight: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  countBadge: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  feedbackBox: {
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  suggestionsList: {
    borderTopWidth: 1,
    paddingTop: 4,
  },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  suggestionInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minWidth: 0,
  },
  suggestionText: {
    flex: 1,
    minWidth: 0,
  },
  suggestionActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  miniBtn: {
    minHeight: 30,
    paddingHorizontal: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noMatchText: {
    paddingVertical: 8,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 8,
  },
  btn: {
    flex: 1,
  },
});
