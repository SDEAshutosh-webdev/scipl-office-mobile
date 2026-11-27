import React from 'react';
import { View, StyleSheet, ScrollView, ViewStyle } from 'react-native';

export interface HorizontalCardListProps<T> {
  data: T[];
  renderItem: (item: T, index: number) => React.ReactNode;
  keyExtractor: (item: T, index: number) => string;
  contentContainerStyle?: ViewStyle;
}

export function HorizontalCardList<T>({
  data,
  renderItem,
  keyExtractor,
  contentContainerStyle,
}: HorizontalCardListProps<T>) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={[styles.container, contentContainerStyle]}
    >
      {data.map((item, index) => (
        <View key={keyExtractor(item, index)} style={styles.cardWrapper}>
          {renderItem(item, index)}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    gap: 10,
    paddingVertical: 4,
  },
  cardWrapper: {
    flexShrink: 0,
  },
});
