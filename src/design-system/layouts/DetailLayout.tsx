import React from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAppTheme } from '../themes/ThemeContext';
import { useDockScrollHandler } from '@/navigation/dockVisibility';

export interface DetailLayoutProps {
  header: React.ReactNode;
  tabs?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export const DetailLayout: React.FC<DetailLayoutProps> = ({
  header,
  tabs,
  children,
  footer,
}) => {
  const { theme } = useAppTheme();
  const dockScrollProps = useDockScrollHandler();

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: theme.background }]}
      edges={['top', 'left', 'right']}
    >
      {header}
      {tabs}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        {...dockScrollProps}
      >
        {children}
      </ScrollView>
      {footer && (
        <View style={[styles.footer, { borderTopColor: theme.border, backgroundColor: theme.surface }]}>
          {footer}
        </View>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    paddingBottom: 104,
  },
  footer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    paddingBottom: 92,
    borderTopWidth: 1,
  },
});
