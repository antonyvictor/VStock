import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Stock } from '../types';
import { PriceChange } from './PriceChange';
import { formatCurrency, typography, radius, spacing } from '../theme';
import { colors, darkColors } from '../theme/colors';
import { useApp } from '../context/AppContext';
import { useNavigation } from '../navigation/NavigationContext';

interface StockCardProps {
  stock: Stock;
  width?: number;
}

export const StockCard: React.FC<StockCardProps> = ({ stock, width = 170 }) => {
  const { isDarkMode, getEffectiveStock } = useApp();
  const { navigateToStock } = useNavigation();
  const theme = isDarkMode ? darkColors : colors;

  const effectiveStock = getEffectiveStock(stock);
  const currency = effectiveStock.currency || '₹';

  return (
    <TouchableOpacity
      style={[
        styles.card,
        {
          width,
          backgroundColor: theme.surface,
          borderColor: theme.border,
        },
      ]}
      onPress={() => navigateToStock(effectiveStock.symbol)}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={`${effectiveStock.name}, ${effectiveStock.symbol}`}
    >
      <View style={styles.topSection}>
        <Text style={[styles.symbol, { color: theme.textPrimary }]} numberOfLines={1}>
          {effectiveStock.symbol}
        </Text>
        <Text style={[styles.companyName, { color: theme.textMuted }]} numberOfLines={1}>
          {effectiveStock.name}
        </Text>
      </View>

      <View style={styles.bottomSection}>
        <Text style={[styles.price, { color: theme.textPrimary }]}>
          {formatCurrency(effectiveStock.currentPrice, currency)}
        </Text>
        <View style={styles.changeWrapper}>
          <PriceChange
            change={effectiveStock.change}
            percentChange={effectiveStock.percentChange}
            currency={currency}
            pill={true}
            size="sm"
          />
        </View>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    marginRight: spacing.md,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    justifyContent: 'space-between',
    minHeight: 125,
  },
  topSection: {
    marginBottom: spacing.sm,
  },
  symbol: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.bold,
    letterSpacing: 0.3,
  },
  companyName: {
    fontSize: typography.sizes.xs,
    marginTop: 2,
  },
  bottomSection: {
    marginTop: spacing.xs,
  },
  price: {
    fontSize: typography.sizes.md,
    fontWeight: typography.weights.bold,
    marginBottom: 4,
  },
  changeWrapper: {
    alignItems: 'flex-start',
  },
});
