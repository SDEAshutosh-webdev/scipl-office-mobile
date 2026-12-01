import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useAppTheme } from '../themes/ThemeContext';
import { AppText } from '../primitives/AppText';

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

  return (
    <View testID={testID || 'stage-tracker'} style={styles.container}>
      {stages.map((stage, index) => {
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

        return (
          <View key={stage.key} style={styles.stepWrapper}>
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
              numberOfLines={1}
              style={{ color: textColor }}
            >
              {stage.label}
            </AppText>
          </View>
        );
      })}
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
  stepWrapper: {
    flex: 1,
    gap: 4,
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
