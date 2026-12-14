import React, { useState } from 'react';
import { View, StyleSheet, Pressable, TextInput } from 'react-native';
import { useAppTheme } from '../themes/ThemeContext';
import { AppText } from '../primitives/AppText';
import { Avatar } from '../components/Avatar';

export interface SearchSelectOption {
  id: string;
  title: string;
  subtitle?: string;
  badge?: string;
}

export interface FormSearchSelectProps {
  label: string;
  selectedId?: string;
  options: SearchSelectOption[];
  onSelect: (option: SearchSelectOption) => void;
  placeholder?: string;
  required?: boolean;
  error?: string;
}

export const FormSearchSelect: React.FC<FormSearchSelectProps> = ({
  label,
  selectedId,
  options,
  onSelect,
  placeholder = 'Search by name or team...',
  required,
  error,
}) => {
  const { theme, radius } = useAppTheme();
  const [query, setQuery] = useState('');
  const [isExpanded, setIsExpanded] = useState(false);

  const selectedOption = options.find((o) => o.id === selectedId);

  const filtered = options.filter(
    (o) =>
      o.title.toLowerCase().includes(query.toLowerCase()) ||
      (o.subtitle && o.subtitle.toLowerCase().includes(query.toLowerCase()))
  );

  return (
    <View style={styles.container}>
      <View style={styles.labelRow}>
        <AppText variant="label" weight="600">
          {label}
        </AppText>
        {required && (
          <AppText variant="label" color={theme.danger}>
            *
          </AppText>
        )}
      </View>

      {selectedOption && !isExpanded ? (
        <View
          style={[
            styles.selectedCard,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
              borderRadius: radius.md,
            },
          ]}
        >
          <Avatar name={selectedOption.title} size={36} />
          <View style={styles.selectedInfo}>
            <AppText variant="bodyMedium" weight="600">
              {selectedOption.title}
            </AppText>
            {selectedOption.subtitle && (
              <AppText variant="caption" tone="muted">
                {selectedOption.subtitle}
              </AppText>
            )}
          </View>
          <Pressable onPress={() => setIsExpanded(true)} hitSlop={8}>
            <AppText variant="label" color={theme.primary} weight="600">
              Change
            </AppText>
          </Pressable>
        </View>
      ) : (
        <View>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: theme.surface,
                borderColor: error ? theme.danger : theme.border,
                color: theme.text,
                borderRadius: radius.md,
              },
            ]}
            value={query}
            onChangeText={setQuery}
            placeholder={placeholder}
            placeholderTextColor={theme.textMuted}
            onFocus={() => setIsExpanded(true)}
          />

          {isExpanded && (
            <View
              style={[
                styles.dropdown,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                  borderRadius: radius.md,
                },
              ]}
            >
              {filtered.slice(0, 5).map((opt) => (
                <Pressable
                  key={opt.id}
                  style={[styles.optionRow, { borderBottomColor: theme.borderSubtle }]}
                  onPress={() => {
                    onSelect(opt);
                    setIsExpanded(false);
                    setQuery('');
                  }}
                >
                  <Avatar name={opt.title} size={32} />
                  <View style={styles.optionText}>
                    <AppText variant="bodyMedium" weight="600">
                      {opt.title}
                    </AppText>
                    {opt.subtitle && (
                      <AppText variant="caption" tone="muted">
                        {opt.subtitle}
                      </AppText>
                    )}
                  </View>
                </Pressable>
              ))}
              {filtered.length === 0 && (
                <View style={styles.empty}>
                  <AppText variant="caption" tone="muted">
                    No results found
                  </AppText>
                </View>
              )}
            </View>
          )}
        </View>
      )}

      {error && (
        <AppText variant="caption" color={theme.danger} style={styles.error}>
          {error}
        </AppText>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: 14,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    minHeight: 46,
    paddingHorizontal: 12,
    fontSize: 15,
  },
  selectedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderWidth: 1,
    gap: 10,
  },
  selectedInfo: {
    flex: 1,
  },
  dropdown: {
    borderWidth: 1,
    marginTop: 4,
    maxHeight: 220,
    elevation: 3,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderBottomWidth: 1,
    gap: 10,
  },
  optionText: {
    flex: 1,
  },
  empty: {
    padding: 14,
    alignItems: 'center',
  },
  error: {
    marginTop: 4,
  },
});
