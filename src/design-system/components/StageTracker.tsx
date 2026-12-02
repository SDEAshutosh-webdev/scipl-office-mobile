import React from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useAppTheme } from '../themes/ThemeContext';
import { AppText } from '../primitives/AppText';
import { i18n } from '@/i18n';

export interface StageStepItem {
  key: string;
  label: string;
  state: 'completed' | 'active' | 'pending' | 'blocked';
}

export interface StageTrackerProps {
  stages: StageStepItem[];
  testID?: string;
}

export const StageTracker: React.FC<StageTrackerProps> = ({ stages, testID }) => {
  const { theme } = useAppTheme();
  const { width } = useWindowDimensions();
  const useHorizontalScroll = stages.length > 4 || width < 380;

  const content = stages.map((stage, index) => {
    const dotColor =
      stage.state === 'completed'
        ? theme.success
        : stage.state === 'active'
          ? theme.accent
          : stage.state === 'blocked'
            ? theme.warning
            : theme.border;
    const textColor =
      stage.state === 'active'
        ? theme.accent
        : stage.state === 'completed'
          ? theme.text
          : theme.textMuted;

    const stateAnnouncement = i18n.t(`workflow.states.${stage.state}`);

    return (
      <View
        key={stage.key}
        accessible
        accessibilityRole="text"
        accessibilityState={{ selected: stage.state === 'active' }}
        accessibilityLabel={`${stage.label}: ${stateAnnouncement}`}
        style={[
          styles.stepWrapper,
          useHorizontalScroll ? styles.stepScrollable : styles.stepFlex,
        ]}
      >
        <View style={styles.stepTop}>
          <View
            testID={`stage-dot-${stage.key}`}
            style={[styles.dot, { backgroundColor: dotColor }]}
          />
          {index < stages.length - 1 ? (
            <View
              style={[
                styles.connector,
                {
                  backgroundColor:
                    stage.state === 'completed' ? theme.success : theme.border,
                },
              ]}
            />
          ) : null}
        </View>
        <AppText
          variant="kpiLabel"
          weight={stage.state === 'active' ? '700' : '500'}
          numberOfLines={2}
          maxFontSizeMultiplier={1.3}
          style={{ color: textColor }}
        >
          {stage.label}
        </AppText>
      </View>
    );
  });

  if (useHorizontalScroll) {
    return (
      <ScrollView
        testID={testID || 'stage-tracker'}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContainer}
      >
        {content}
      </ScrollView>
    );
  }

  return (
    <View testID={testID || 'stage-tracker'} style={styles.container}>
      {content}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 4,
  },
  scrollContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    paddingRight: 8,
  },
  stepWrapper: {
    gap: 4,
  },
  stepFlex: {
    flex: 1,
  },
  stepScrollable: {
    minWidth: 74,
    maxWidth: 96,
  },
  stepTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  connector: {
    flex: 1,
    height: 2,
    marginHorizontal: 3,
  },
});
