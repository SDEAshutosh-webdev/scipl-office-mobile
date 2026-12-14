import React from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { AppText } from '@/design-system/primitives/AppText';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { RecurrenceFrequency, RecurrenceSchedule } from '@/contracts/models';
import { TranslationKey, useTranslation } from '@/i18n';

export interface TaskScheduleFieldsProps {
  schedule: RecurrenceSchedule;
  onChange: (schedule: RecurrenceSchedule) => void;
}

const FREQUENCIES: Array<{ key: RecurrenceFrequency; labelKey: TranslationKey }> = [
  { key: 'Daily', labelKey: 'tasks.freqDaily' },
  { key: 'Weekly', labelKey: 'tasks.freqWeekly' },
  { key: 'Weekdays', labelKey: 'tasks.freqWeekdays' },
  { key: 'Monthly', labelKey: 'tasks.freqMonthly' },
];

const WEEKDAYS = [
  { day: 1, label: 'M' },
  { day: 2, label: 'T' },
  { day: 3, label: 'W' },
  { day: 4, label: 'T' },
  { day: 5, label: 'F' },
  { day: 6, label: 'S' },
  { day: 0, label: 'S' },
];

export const TaskScheduleFields: React.FC<TaskScheduleFieldsProps> = ({
  schedule,
  onChange,
}) => {
  const { theme, radius } = useAppTheme();
  const { t } = useTranslation();

  const handleFrequencyChange = (freq: RecurrenceFrequency) => {
    onChange({
      ...schedule,
      frequency: freq,
    });
  };

  const toggleWeekday = (day: number) => {
    const current = schedule.daysOfWeek || [1, 2, 3, 4, 5];
    const exists = current.includes(day);
    const updated = exists ? current.filter((d) => d !== day) : [...current, day];
    onChange({
      ...schedule,
      daysOfWeek: updated.sort(),
    });
  };

  return (
    <View style={styles.container}>
      <AppText variant="captionMedium" tone="muted">
        {t('tasks.recurrenceFrequency')}
      </AppText>

      <View style={styles.freqRow}>
        {FREQUENCIES.map((f) => {
          const isSelected = schedule.frequency === f.key;
          return (
            <Pressable
              key={f.key}
              onPress={() => handleFrequencyChange(f.key)}
              style={[
                styles.freqChip,
                {
                  borderRadius: radius.md,
                  borderColor: isSelected ? theme.primary : theme.border,
                  backgroundColor: isSelected ? theme.primaryLight : theme.surface,
                },
              ]}
            >
              <AppText
                variant="caption"
                weight={isSelected ? '600' : '400'}
                tone={isSelected ? 'primary' : 'default'}
              >
                {t(f.labelKey)}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      {/* Weekday Selection for Weekly recurrence */}
      {schedule.frequency === 'Weekly' && (
        <View style={styles.weekdaysSection}>
          <AppText variant="captionMedium" tone="muted">
            {t('tasks.runOnDays')}
          </AppText>
          <View style={styles.daysRow}>
            {WEEKDAYS.map((w, idx) => {
              const isSelected = (schedule.daysOfWeek || [1]).includes(w.day);
              return (
                <Pressable
                  key={idx}
                  onPress={() => toggleWeekday(w.day)}
                  style={[
                    styles.dayCircle,
                    {
                      borderColor: isSelected ? theme.primary : theme.border,
                      backgroundColor: isSelected ? theme.primary : theme.surface,
                    },
                  ]}
                >
                  <AppText
                    variant="label"
                    weight="700"
                    style={{ color: isSelected ? '#FFFFFF' : theme.text }}
                  >
                    {w.label}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}

      {/* Dispatch Time info */}
      <View
        style={[
          styles.infoBox,
          { backgroundColor: theme.surfaceElevated, borderRadius: radius.md },
        ]}
      >
        <AppText variant="caption" tone="muted">
          ⏰ {t('tasks.scheduleWorkerNote', { time: schedule.startTime || '09:00 AM IST' })}
        </AppText>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
  freqRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  freqChip: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderWidth: 1,
  },
  weekdaysSection: {
    gap: 8,
    marginTop: 4,
  },
  daysRow: {
    flexDirection: 'row',
    gap: 8,
  },
  dayCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoBox: {
    padding: 10,
    marginTop: 4,
  },
});
