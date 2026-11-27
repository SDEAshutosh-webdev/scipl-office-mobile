import React from 'react';
import { ScreenLayout } from './ScreenLayout';

export interface SettingsLayoutProps {
  header?: React.ReactNode;
  children: React.ReactNode;
}

export const SettingsLayout: React.FC<SettingsLayoutProps> = ({
  header,
  children,
}) => {
  return (
    <ScreenLayout header={header} scrollable contentStyle={{ paddingVertical: 16 }}>
      {children}
    </ScreenLayout>
  );
};
