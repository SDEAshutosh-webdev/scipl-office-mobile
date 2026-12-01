import React from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { ProgressBar } from '@/design-system/primitives/ProgressBar';
import { SectionHeader } from '@/design-system/components/SectionHeader';
import { HorizontalCardList } from '@/design-system/components/HorizontalCardList';
import { DivisionItem, ProjectItem, TeamItem } from '@/contracts/models';

export interface OperationalOverviewSectionProps {
  projects: ProjectItem[];
  teams: TeamItem[];
  divisions: DivisionItem[];
  projectsTitle: string;
  teamsTitle: string;
  trendTitle: string;
  onSelectDivision?: (divisionId: string) => void;
}

export const OperationalOverviewSection: React.FC<OperationalOverviewSectionProps> = ({
  projects,
  teams,
  divisions,
  projectsTitle,
  teamsTitle,
  trendTitle,
  onSelectDivision,
}) => {
  const { theme, radius, elevation } = useAppTheme();

  return (
    <View style={styles.container}>
      {projects.length > 0 ? (
        <View>
          <SectionHeader title={projectsTitle} count={projects.length} />
          <HorizontalCardList
            data={projects}
            keyExtractor={(item) => item.id}
            renderItem={(project) => (
              <Pressable
                style={({ pressed }) => [
                  styles.compactCard,
                  elevation.card,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                    borderRadius: radius.card,
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}
                onPress={() => onSelectDivision?.(project.divisionId)}
                accessibilityRole="button"
                accessibilityLabel={`Project ${project.name}, ${project.completionPercentage}% complete`}
              >
                <View style={styles.rowBetween}>
                  <View
                    style={[
                      styles.pill,
                      {
                        backgroundColor:
                          project.completionPercentage >= 70
                            ? theme.successLight
                            : theme.warningLight,
                        borderRadius: radius.full,
                      },
                    ]}
                  >
                    <AppText
                      variant="captionMedium"
                      color={
                        project.completionPercentage >= 70
                          ? theme.success
                          : theme.warning
                      }
                      weight="700"
                    >
                      {project.completionPercentage >= 70 ? 'On track' : 'Watch'}
                    </AppText>
                  </View>
                  <AppText variant="captionMedium" color={theme.accent} weight="700">
                    {project.completionPercentage}%
                  </AppText>
                </View>
                <AppText variant="bodyMedium" weight="700" numberOfLines={2}>
                  {project.name}
                </AppText>
                <AppText variant="caption" tone="muted" numberOfLines={1}>
                  {project.manager.name} · {project.memberCount} staff
                </AppText>
                <ProgressBar
                  progress={project.completionPercentage}
                  height={4}
                  color={
                    project.completionPercentage >= 70 ? theme.success : theme.warning
                  }
                />
              </Pressable>
            )}
          />
        </View>
      ) : null}

      {teams.length > 0 ? (
        <View>
          <SectionHeader title={teamsTitle} count={teams.length} />
          <HorizontalCardList
            data={teams}
            keyExtractor={(item) => item.id}
            renderItem={(team) => (
              <Pressable
                style={({ pressed }) => [
                  styles.compactCard,
                  elevation.card,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                    borderRadius: radius.card,
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}
                onPress={() => onSelectDivision?.(team.divisionId)}
                accessibilityRole="button"
                accessibilityLabel={`Team ${team.name}, ${team.openTasksCount} open tasks`}
              >
                <View style={styles.rowBetween}>
                  <AppText variant="captionMedium" color={theme.accent} weight="700">
                    {team.divisionName}
                  </AppText>
                  <View
                    style={[
                      styles.pill,
                      { backgroundColor: theme.accentLight, borderRadius: radius.full },
                    ]}
                  >
                    <AppText variant="captionMedium" color={theme.accentDark} weight="700">
                      {team.openTasksCount} open
                    </AppText>
                  </View>
                </View>
                <AppText variant="bodyMedium" weight="700" numberOfLines={1}>
                  {team.name}
                </AppText>
                <AppText variant="caption" tone="muted" numberOfLines={1}>
                  Lead: {team.lead.name} · {team.memberCount} members
                </AppText>
              </Pressable>
            )}
          />
        </View>
      ) : null}

      {divisions.length > 0 ? (
        <View>
          <SectionHeader title={trendTitle} />
          <View
            style={[
              styles.trendCard,
              elevation.card,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
                borderRadius: radius.card,
              },
            ]}
          >
            {divisions.slice(0, 4).map((div) => (
              <Pressable
                key={div.id}
                style={styles.trendRow}
                onPress={() => onSelectDivision?.(div.id)}
                accessibilityRole="button"
                accessibilityLabel={`${div.name}: ${div.taskKpis.completionPercentage}% completion`}
              >
                <View style={styles.trendLabelCol}>
                  <AppText variant="captionMedium" weight="700" numberOfLines={1}>
                    {div.name}
                  </AppText>
                  <AppText variant="caption" tone="muted" numberOfLines={1}>
                    {div.taskKpis.closed}/{div.taskKpis.total} closed
                  </AppText>
                </View>
                <View style={styles.trendBarCol}>
                  <ProgressBar
                    progress={div.taskKpis.completionPercentage}
                    height={6}
                    color={theme.accent}
                  />
                </View>
                <AppText
                  variant="captionMedium"
                  weight="800"
                  color={theme.accent}
                  style={styles.trendPct}
                >
                  {div.taskKpis.completionPercentage}%
                </AppText>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: 4,
  },
  compactCard: {
    width: 184,
    padding: 12,
    borderWidth: 1,
    gap: 6,
    justifyContent: 'space-between',
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  pill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  trendCard: {
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  trendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  trendLabelCol: {
    width: 112,
  },
  trendBarCol: {
    flex: 1,
  },
  trendPct: {
    width: 38,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
});
