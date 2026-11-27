import React from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { ScreenLayout } from '@/design-system/layouts/ScreenLayout';
import { useSessionStore } from '@/engines/session/session.service';
import { Workspace } from '@/contracts/models';

export interface WorkspaceSelectScreenProps {
  onSelected?: () => void;
}

export const WorkspaceSelectScreen: React.FC<WorkspaceSelectScreenProps> = ({
  onSelected,
}) => {
  const { theme, radius } = useAppTheme();
  const { workspaces, activeWorkspaceId, selectWorkspace } = useSessionStore();

  const handleSelect = (ws: Workspace) => {
    selectWorkspace(ws.workspaceId);
    if (onSelected) {
      onSelected();
    }
  };

  return (
    <ScreenLayout
      header={
        <View style={styles.header}>
          <AppText variant="h2" weight="700">
            Select Workspace
          </AppText>
          <AppText variant="body" tone="secondary">
            Switch between authorized operational roles and reporting scopes.
          </AppText>
        </View>
      }
    >
      <View style={styles.list}>
        {workspaces.map((ws) => {
          const isSelected = ws.workspaceId === activeWorkspaceId;
          return (
            <Pressable
              key={ws.workspaceId}
              style={({ pressed }) => [
                styles.card,
                {
                  backgroundColor: theme.surface,
                  borderColor: isSelected ? theme.primary : theme.border,
                  borderRadius: radius.md,
                  borderWidth: isSelected ? 2 : 1,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
              onPress={() => handleSelect(ws)}
            >
              <View style={styles.cardHeader}>
                <View
                  style={[
                    styles.roleBadge,
                    {
                      backgroundColor: isSelected
                        ? theme.primaryLight
                        : theme.borderSubtle,
                    },
                  ]}
                >
                  <AppText
                    variant="label"
                    color={isSelected ? theme.primary : theme.text}
                    weight="700"
                  >
                    {ws.roleCode}
                  </AppText>
                </View>
                {isSelected && (
                  <AppText variant="captionMedium" color={theme.primary}>
                    ✓ Active Workspace
                  </AppText>
                )}
              </View>
              <AppText variant="h3" weight="700" style={styles.roleTitle}>
                {ws.roleLabel}
              </AppText>
              <AppText variant="caption" tone="muted">
                Scope: {ws.scopeKind} {ws.scopeId ? `(#${ws.scopeId})` : ''} · {ws.capabilities.length} capabilities
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </ScreenLayout>
  );
};

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  list: {
    gap: 12,
    paddingTop: 8,
  },
  card: {
    padding: 16,
    gap: 6,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  roleBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  roleTitle: {
    marginTop: 4,
  },
});
