import React, { useState } from 'react';
import { View, StyleSheet, ScrollView, Pressable } from 'react-native';
import { useAppTheme } from '../themes/ThemeContext';
import { AppText } from '../primitives/AppText';
import { AppButton } from '../primitives/AppButton';
import { Badge } from '../primitives/Badge';
import { Divider } from '../primitives/Divider';
import { ProgressBar } from '../primitives/ProgressBar';
import { KpiStrip, KpiItem } from '../components/KpiStrip';
import { PeriodSelector, PeriodPreset } from '../components/PeriodSelector';
import { SearchBar } from '../components/SearchBar';
import { SectionHeader } from '../components/SectionHeader';
import { StatusBadge } from '../components/StatusBadge';
import { Avatar } from '../components/Avatar';
import { BottomSheet } from '../components/BottomSheet';
import { ConfirmationDialog } from '../components/ConfirmationDialog';
import { FormTextInput } from '../forms/FormTextInput';
import { FormSwitch } from '../forms/FormSwitch';
import { useFeedbackStore } from '@/engines/feedback/feedback.service';
import { useVoiceRecording } from '@/engines/voice/useVoiceRecording';

export const ComponentPlaygroundScreen: React.FC = () => {
  const { theme, isDark, setMode, spacing, radius } = useAppTheme();
  const { emit } = useFeedbackStore();
  const { toggleRecording } = useVoiceRecording();

  const [activeSection, setActiveSection] = useState<'primitives' | 'compounds' | 'forms' | 'feedback'>('primitives');
  const [period, setPeriod] = useState<PeriodPreset>('today');
  const [searchQuery, setSearchQuery] = useState('');
  const [bottomSheetOpen, setBottomSheetOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [switchVal, setSwitchVal] = useState(true);

  const kpis: KpiItem[] = [
    { key: 'total', label: 'Total', value: 48 },
    { key: 'open', label: 'Open', value: 32, tone: 'info' },
    { key: 'closed', label: 'Closed', value: 16, tone: 'success' },
    { key: 'hold', label: 'Hold', value: 4, tone: 'danger' },
    { key: 'reopen', label: 'Reopen', value: 2, tone: 'warning' },
    { key: 'done', label: 'Done %', value: '33%', tone: 'success' },
  ];

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      {/* Playground Header */}
      <View style={[styles.header, { borderBottomColor: theme.border }]}>
        <View style={styles.headerRow}>
          <View>
            <AppText variant="h2" weight="700">Design System</AppText>
            <AppText variant="caption" tone="muted">Interactive Component Playground</AppText>
          </View>
          <AppButton
            label={isDark ? '☀️ Light' : '🌙 Dark'}
            variant="secondary"
            size="sm"
            onPress={() => setMode(isDark ? 'light' : 'dark')}
          />
        </View>

        {/* Section Switcher Tabs */}
        <View style={styles.sectionTabs}>
          {(['primitives', 'compounds', 'forms', 'feedback'] as const).map((sec) => {
            const isSelected = activeSection === sec;
            return (
              <Pressable
                key={sec}
                style={[
                  styles.tabChip,
                  {
                    backgroundColor: isSelected ? theme.primaryLight : theme.surface,
                    borderColor: isSelected ? theme.primary : theme.border,
                    borderRadius: radius.md,
                  },
                ]}
                onPress={() => setActiveSection(sec)}
              >
                <AppText
                  variant="captionMedium"
                  weight={isSelected ? '700' : '500'}
                  tone={isSelected ? 'primary' : 'muted'}
                >
                  {sec.toUpperCase()}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      </View>

      <ScrollView contentContainerStyle={[styles.scrollContent, { padding: spacing.lg }]}>
        {/* 1. PRIMITIVES */}
        {activeSection === 'primitives' && (
          <View style={styles.cardGroup}>
            <SectionHeader title="Buttons" />
            <View style={styles.rowWrap}>
              <AppButton label="Primary" variant="primary" size="md" onPress={() => emit('navigation.select')} />
              <AppButton label="Secondary" variant="secondary" size="md" onPress={() => emit('navigation.select')} />
              <AppButton label="Ghost" variant="ghost" size="md" onPress={() => emit('navigation.select')} />
              <AppButton label="Danger" variant="danger" size="md" onPress={() => emit('validation.error')} />
            </View>

            <Divider style={{ marginVertical: spacing.md }} />

            <SectionHeader title="Badges" />
            <View style={styles.rowWrap}>
              <Badge label="Default" tone="default" />
              <Badge label="Success" tone="success" />
              <Badge label="Warning" tone="warning" />
              <Badge label="Danger" tone="danger" />
              <Badge label="Info" tone="info" />
            </View>

            <Divider style={{ marginVertical: spacing.md }} />

            <SectionHeader title="Progress Bars" />
            <ProgressBar progress={35} height={8} color={theme.primary} />
            <ProgressBar progress={70} height={8} color={theme.success} />
            <ProgressBar progress={90} height={8} color={theme.danger} />
          </View>
        )}

        {/* 2. COMPOUNDS */}
        {activeSection === 'compounds' && (
          <View style={styles.cardGroup}>
            <SectionHeader title="KPI Strip (6 Metrics)" />
            <KpiStrip items={kpis} />

            <Divider style={{ marginVertical: spacing.md }} />

            <SectionHeader title="Period Selector" />
            <PeriodSelector selected={period} onSelect={setPeriod} />

            <Divider style={{ marginVertical: spacing.md }} />

            <SectionHeader title="Search Bar" />
            <SearchBar
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search components..."
              onMicPress={() => {
                void toggleRecording();
              }}
            />

            <Divider style={{ marginVertical: spacing.md }} />

            <SectionHeader title="Status Badges" />
            <View style={styles.rowWrap}>
              <StatusBadge status="Assigned" />
              <StatusBadge status="InProgress" />
              <StatusBadge status="Hold" />
              <StatusBadge status="InReview" />
              <StatusBadge status="QA" />
              <StatusBadge status="Closed" />
              <StatusBadge status="Reopened" />
            </View>

            <Divider style={{ marginVertical: spacing.md }} />

            <SectionHeader title="Avatars" />
            <View style={styles.rowWrap}>
              <Avatar name="Ashok Rao" size={44} />
              <Avatar name="Sunita Patil" size={44} />
              <Avatar name="Mahesh Gaikwad" size={44} />
              <Avatar name="Pooja Kulkarni" size={44} />
            </View>
          </View>
        )}

        {/* 3. FORMS */}
        {activeSection === 'forms' && (
          <View style={styles.cardGroup}>
            <FormTextInput
              label="Standard Text Input"
              placeholder="Enter text..."
              value=""
              onChangeText={() => {}}
            />

            <FormSwitch
              label="Toggle Biometric Authentication"
              value={switchVal}
              onValueChange={setSwitchVal}
            />
          </View>
        )}

        {/* 4. FEEDBACK & DIALOGS */}
        {activeSection === 'feedback' && (
          <View style={styles.cardGroup}>
            <SectionHeader title="Semantic Audio & Haptic Feedback" />
            <View style={styles.colGap}>
              <AppButton
                label="Emit Task Assigned Chime"
                variant="primary"
                onPress={() => emit('task.assigned', { message: 'Task assigned successfully!' })}
              />
              <AppButton
                label="Emit Task Closed Success"
                variant="secondary"
                onPress={() => emit('task.closed', { message: 'Task marked as Closed.' })}
              />
              <AppButton
                label="Emit Validation Error Sound"
                variant="danger"
                onPress={() => emit('validation.error', { message: 'Please review required fields.' })}
              />
            </View>

            <Divider style={{ marginVertical: spacing.md }} />

            <SectionHeader title="Modals & Dialogs" />
            <View style={styles.rowWrap}>
              <AppButton
                label="Open Bottom Sheet"
                variant="secondary"
                onPress={() => setBottomSheetOpen(true)}
              />
              <AppButton
                label="Open Confirmation Dialog"
                variant="secondary"
                onPress={() => setConfirmOpen(true)}
              />
            </View>
          </View>
        )}
      </ScrollView>

      {/* Interactive Bottom Sheet */}
      <BottomSheet
        visible={bottomSheetOpen}
        title="Interactive Bottom Sheet"
        onClose={() => setBottomSheetOpen(false)}
      >
        <AppText variant="body" tone="secondary">
          This bottom sheet adheres strictly to the SCIPL Office design system with smooth slide animations.
        </AppText>
        <AppButton
          label="Done"
          size="md"
          style={{ marginTop: 16 }}
          onPress={() => setBottomSheetOpen(false)}
        />
      </BottomSheet>

      {/* Confirmation Dialog */}
      <ConfirmationDialog
        visible={confirmOpen}
        title="Confirm Irreversible Action"
        message="Are you sure you want to proceed with this operation? This will be recorded in the audit trail."
        confirmLabel="Confirm Action"
        onConfirm={() => {
          setConfirmOpen(false);
          emit('task.closed', { message: 'Action confirmed successfully.' });
        }}
        onCancel={() => setConfirmOpen(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTabs: {
    flexDirection: 'row',
    gap: 8,
  },
  tabChip: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderWidth: 1,
  },
  scrollContent: {
    gap: 16,
  },
  cardGroup: {
    gap: 12,
  },
  rowWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    alignItems: 'center',
  },
  colGap: {
    gap: 8,
  },
});
