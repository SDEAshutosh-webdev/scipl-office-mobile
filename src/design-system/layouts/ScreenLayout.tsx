import React from 'react';
import {
  Platform,
  View,
  StyleSheet,
  StatusBar,
  ScrollView,
  useWindowDimensions,
  ViewStyle,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '../themes/ThemeContext';
import { getDockClearance } from '../tokens/motion';
import { useDockScrollHandler } from '@/navigation/dockVisibility';

export interface ScreenLayoutProps {
  children: React.ReactNode;
  header?: React.ReactNode;
  scrollable?: boolean;
  contentStyle?: ViewStyle;
}

export const ScreenLayout: React.FC<ScreenLayoutProps> = ({
  children,
  header,
  scrollable = true,
  contentStyle,
}) => {
  const { theme, isDark } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isDesktop = Platform.OS === 'web' && width >= 900;
  const dockClearance = isDesktop ? 40 : getDockClearance(insets.bottom);
  const dockScrollProps = useDockScrollHandler();

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: theme.background }]}
      edges={['top', 'left', 'right']}
    >
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <View style={[styles.innerFrame, isDesktop && styles.desktopInnerFrame]}>
        {header}
        {scrollable ? (
          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={[
              styles.content,
              isDesktop && styles.desktopContent,
              { paddingBottom: dockClearance },
              contentStyle,
            ]}
            showsVerticalScrollIndicator={false}
            onScroll={isDesktop ? undefined : dockScrollProps.onScroll}
            scrollEventThrottle={isDesktop ? undefined : dockScrollProps.scrollEventThrottle}
          >
            {children}
          </ScrollView>
        ) : (
          <View style={[styles.fixedContainer, isDesktop && styles.desktopContent, contentStyle]}>
            {children}
          </View>
        )}
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  innerFrame: {
    flex: 1,
    width: '100%',
  },
  desktopInnerFrame: {
    maxWidth: 1200,
    alignSelf: 'center',
  },
  scrollView: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 16,
    paddingBottom: 40,
  },
  desktopContent: {
    paddingHorizontal: 28,
  },
  fixedContainer: {
    flex: 1,
    paddingHorizontal: 16,
  },
});
