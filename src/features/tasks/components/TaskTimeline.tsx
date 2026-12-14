import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { TimelineEvent } from '@/contracts/models';
import { useTranslation } from '@/i18n';

export interface TaskTimelineProps {
  events: TimelineEvent[];
}

export const TaskTimeline: React.FC<TaskTimelineProps> = ({ events }) => {
  const { theme } = useAppTheme();
  const { t, locale } = useTranslation();

  if (events.length === 0) {
    return (
      <View style={styles.empty}>
        <AppText variant="caption" tone="muted">
          {t('tasks.noTimelineEvents')}
        </AppText>
      </View>
    );
  }

  const formatTime = (isoString: string) => {
    const d = new Date(isoString);
    return d.toLocaleDateString(locale, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <View style={styles.container}>
      {events.map((event, index) => {
        const isLast = index === events.length - 1;
        return (
          <View key={event.id} style={styles.eventRow}>
            <View style={styles.indicatorCol}>
              <View
                style={[
                  styles.dot,
                  { backgroundColor: theme.primary, borderColor: theme.background },
                ]}
              />
              {!isLast && (
                <View
                  style={[styles.line, { backgroundColor: theme.border }]}
                />
              )}
            </View>
            <View style={styles.eventContent}>
              <AppText variant="caption" tone="muted">
                {formatTime(event.timestampUtc)}
              </AppText>
              <AppText variant="bodyMedium" weight="700">
                {event.action}
              </AppText>
              <AppText variant="caption" tone="secondary">
                by {event.actor.name} ({event.actor.designation || 'Staff'})
              </AppText>
              {event.details && (
                <AppText variant="body" tone="secondary" style={styles.details}>
                  {event.details}
                </AppText>
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingVertical: 12,
  },
  empty: {
    paddingVertical: 16,
    alignItems: 'center',
  },
  eventRow: {
    flexDirection: 'row',
    minHeight: 56,
  },
  indicatorCol: {
    width: 20,
    alignItems: 'center',
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 2,
    zIndex: 1,
    marginTop: 4,
  },
  line: {
    width: 1.5,
    flex: 1,
    marginTop: -2,
  },
  eventContent: {
    flex: 1,
    paddingLeft: 10,
    paddingBottom: 16,
  },
  details: {
    marginTop: 4,
    lineHeight: 18,
  },
});
