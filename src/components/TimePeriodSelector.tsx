import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { TimePeriod } from '../types';
import { colors, darkColors } from '../theme/colors';
import { typography, radius, spacing } from '../theme';
import { useApp } from '../context/AppContext';

interface TimePeriodSelectorProps {
  periods?: TimePeriod[];
  selectedPeriod: TimePeriod;
  onSelectPeriod: (period: TimePeriod) => void;
  scrollable?: boolean;
}

const DEFAULT_PERIODS: TimePeriod[] = ['1D', '1W', '1M', '3M', '6M', '1Y', '5Y'];

export const TimePeriodSelector: React.FC<TimePeriodSelectorProps> = ({
  periods = DEFAULT_PERIODS,
  selectedPeriod,
  onSelectPeriod,
  scrollable = false,
}) => {
  const { isDarkMode } = useApp();
  const theme = isDarkMode ? darkColors : colors;

  const content = (
    <View style={[styles.container, !scrollable && styles.containerDistributed]}>
      {periods.map((period) => {
        const isActive = selectedPeriod === period;
        return (
          <TouchableOpacity
            key={period}
            style={[
              styles.pill,
              {
                backgroundColor: isActive ? theme.primary : 'transparent',
              },
              !scrollable && styles.pillDistributed,
            ]}
            onPress={() => onSelectPeriod(period)}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityState={{ selected: isActive }}
            accessibilityLabel={`${period} time period`}
          >
            <Text
              style={[
                styles.text,
                {
                  color: isActive ? theme.textInverse : theme.textMuted,
                  fontWeight: isActive
                    ? typography.weights.bold
                    : typography.weights.medium,
                },
              ]}
            >
              {period}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );

  if (scrollable) {
    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContainer}
      >
        {content}
      </ScrollView>
    );
  }

  return content;
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  containerDistributed: {
    justifyContent: 'space-between',
    width: '100%',
  },
  scrollContainer: {
    paddingHorizontal: spacing.base,
  },
  pill: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillDistributed: {
    flex: 1,
    marginHorizontal: 2,
    paddingHorizontal: 0,
  },
  text: {
    fontSize: typography.sizes.sm,
  },
});
