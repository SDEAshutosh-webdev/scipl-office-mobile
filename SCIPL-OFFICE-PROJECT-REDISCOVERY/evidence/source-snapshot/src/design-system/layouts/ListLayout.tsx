import React from 'react';
import { View, StyleSheet } from 'react-native';
import { ScreenLayout } from './ScreenLayout';

export interface ListLayoutProps {
  header?: React.ReactNode;
  filterBar?: React.ReactNode;
  children: React.ReactNode;
}

export const ListLayout: React.FC<ListLayoutProps> = ({
  header,
  filterBar,
  children,
}) => {
  return (
    <ScreenLayout header={header} scrollable={false}>
      {filterBar && <View style={styles.filterContainer}>{filterBar}</View>}
      <View style={styles.listContainer}>{children}</View>
    </ScreenLayout>
  );
};

const styles = StyleSheet.create({
  filterContainer: {
    paddingVertical: 6,
  },
  listContainer: {
    flex: 1,
  },
});
