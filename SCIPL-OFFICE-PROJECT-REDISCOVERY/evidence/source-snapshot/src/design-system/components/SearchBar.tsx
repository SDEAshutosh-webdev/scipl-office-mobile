import React from 'react';
import {
  View,
  TextInput,
  StyleSheet,
  Pressable,
  ViewStyle,
} from 'react-native';
import { useAppTheme } from '../themes/ThemeContext';
import { AppText } from '../primitives/AppText';

export interface SearchBarProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  onMicPress?: () => void;
  isRecording?: boolean;
  variant?: 'default' | 'hero';
  onClear?: () => void;
  style?: ViewStyle;
}

export const SearchBar: React.FC<SearchBarProps> = ({
  value,
  onChangeText,
  placeholder = 'Search tasks, employees, teams...',
  onMicPress,
  isRecording = false,
  variant = 'default',
  onClear,
  style,
}) => {
  const { theme, radius } = useAppTheme();
  const isHero = variant === 'hero';

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: isHero ? theme.accentLight : theme.surface,
          borderColor: isHero ? theme.accentBorder : theme.border,
          borderRadius: isHero ? radius.xl : radius.md,
        },
        style,
      ]}
    >
      <TextInput
        style={[
          styles.input,
          {
            color: theme.text,
          },
        ]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.textMuted}
        returnKeyType="search"
        autoCapitalize="none"
        accessibilityRole="search"
      />
      {value.length > 0 && (
        <Pressable
          style={styles.actionBtn}
          onPress={onClear ? onClear : () => onChangeText('')}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Clear search"
        >
          <AppText variant="label" tone="muted">
            ✕
          </AppText>
        </Pressable>
      )}
      {onMicPress && (
        <Pressable
          style={({ pressed }) => [
            styles.micBtn,
            {
              backgroundColor: isRecording
                ? theme.danger
                : isHero
                  ? theme.accent
                  : theme.primaryLight,
              borderRadius: isHero ? radius.full : radius.sm,
              opacity: pressed ? 0.7 : 1,
            },
          ]}
          onPress={onMicPress}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityState={{ selected: isRecording }}
          accessibilityLabel={isRecording ? 'Stop voice recording' : 'Voice search'}
        >
          <AppText
            variant="captionMedium"
            color={isRecording || isHero ? theme.onPrimary : theme.primary}
          >
            {isRecording ? '■' : '🎙'}
          </AppText>
        </Pressable>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    minHeight: 46,
    paddingHorizontal: 12,
  },
  input: {
    flex: 1,
    fontSize: 15,
    paddingVertical: 10,
    paddingRight: 8,
  },
  actionBtn: {
    paddingHorizontal: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  micBtn: {
    width: 30,
    height: 30,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 4,
  },
});
