import React from 'react';
import { RefreshControl } from 'react-native';
import { ScreenLayout } from './ScreenLayout';

export interface DashboardLayoutProps {
  children: React.ReactNode;
  header?: React.ReactNode;
  onRefresh?: () => void;
  refreshing?: boolean;
}

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({
  children,
  header,
  onRefresh,
  refreshing = false,
}) => {
  return (
    <ScreenLayout
      header={header}
      scrollable
      contentStyle={{ paddingTop: 8, paddingBottom: 104 }}
    >
      {onRefresh ? (
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      ) : null}
      {children}
    </ScreenLayout>
  );
};
