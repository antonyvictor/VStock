import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { formatPercent, formatCurrency, typography, radius } from '../theme';
import { colors, darkColors } from '../theme/colors';
import { useApp } from '../context/AppContext';

interface PriceChangeProps {
  change?: number;
  percentChange: number;
  showAmount?: boolean;
  pill?: boolean;
  size?: 'sm' | 'base' | 'lg';
  currency?: string;
}

export const PriceChange: React.FC<PriceChangeProps> = ({
  change,
  percentChange,
  showAmount = false,
  pill = false,
  size = 'base',
  currency = '₹',
}) => {
  const { isDarkMode } = useApp();
  const theme = isDarkMode ? darkColors : colors;

  const isPositive = percentChange > 0;
  const isNeutral = percentChange === 0;

  const textColor = isNeutral
    ? theme.neutral
    : isPositive
    ? theme.positive
    : theme.negative;

  const bgColor = isNeutral
    ? theme.neutralBg
    : isPositive
    ? theme.positiveBg
    : theme.negativeBg;

  const borderColor = isNeutral
    ? theme.border
    : isPositive
    ? theme.positiveBorder
    : theme.negativeBorder;

  const fontSize =
    size === 'sm'
      ? typography.sizes.xs
      : size === 'lg'
      ? typography.sizes.base
      : typography.sizes.sm;

  const formattedPercent = formatPercent(percentChange, true);
  const formattedAmount =
    change !== undefined ? formatCurrency(change, currency, { showPlus: true }) : null;

  const content = (
    <View style={styles.row}>
      {showAmount && formattedAmount && (
        <Text
          style={[
            styles.text,
            { color: textColor, fontSize, marginRight: 6 },
            size === 'lg' && styles.bold,
          ]}
        >
          {formattedAmount}
        </Text>
      )}
      <Text
        style={[
          styles.text,
          { color: textColor, fontSize },
          pill && styles.bold,
          size === 'lg' && styles.bold,
        ]}
      >
        {formattedPercent}
      </Text>
    </View>
  );

  if (pill) {
    return (
      <View
        style={[
          styles.pill,
          {
            backgroundColor: bgColor,
            borderColor,
          },
          size === 'sm' && styles.pillSmall,
        ]}
      >
        {content}
      </View>
    );
  }

  return content;
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  text: {
    fontWeight: typography.weights.semibold,
  },
  bold: {
    fontWeight: typography.weights.bold,
  },
  pill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.sm,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  pillSmall: {
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
});
