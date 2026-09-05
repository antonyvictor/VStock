import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Stock } from '../types';
import { PriceChange } from './PriceChange';
import { StarIcon } from './Icons';
import { formatCurrency, typography, spacing, radius } from '../theme';
import { colors, darkColors } from '../theme/colors';
import { useApp } from '../context/AppContext';
import { useNavigation } from '../navigation/NavigationContext';

interface StockListItemProps {
  stock: Stock;
  showStar?: boolean;
  compact?: boolean;
  onPress?: () => void;
  borderBottom?: boolean;
}

export const StockListItem: React.FC<StockListItemProps> = ({
  stock,
  showStar = false,
  compact = false,
  onPress,
  borderBottom = true,
}) => {
  const { isDarkMode, isWatchlisted, toggleWatchlist, getEffectiveStock } = useApp();
  const { navigateToStock } = useNavigation();
  const theme = isDarkMode ? darkColors : colors;

  const effectiveStock = getEffectiveStock(stock);
  const currency = effectiveStock.currency || '₹';

  const handlePress = () => {
    if (onPress) {
      onPress();
    } else {
      navigateToStock(effectiveStock.symbol);
    }
  };

  const watchlisted = isWatchlisted(effectiveStock.symbol);

  return (
    <TouchableOpacity
      style={[
        styles.container,
        {
          backgroundColor: theme.surface,
          borderBottomColor: theme.border,
          borderBottomWidth: borderBottom ? 1 : 0,
        },
        compact && styles.containerCompact,
      ]}
      onPress={handlePress}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={`${effectiveStock.name}, ${effectiveStock.symbol}`}
    >
      <View style={styles.leftCol}>
        <Text style={[styles.symbol, { color: theme.textPrimary }]}>
          {effectiveStock.symbol}
        </Text>
        <Text
          style={[styles.name, { color: theme.textMuted }]}
          numberOfLines={1}
        >
          {effectiveStock.name}
        </Text>
      </View>

      <View style={styles.rightCol}>
        <View style={styles.priceContainer}>
          <Text style={[styles.price, { color: theme.textPrimary }]}>
            {formatCurrency(effectiveStock.currentPrice, currency)}
          </Text>
          <PriceChange
            change={effectiveStock.change}
            percentChange={effectiveStock.percentChange}
            currency={currency}
            pill={!compact}
            size={compact ? ('xs' as any) : 'sm'}
          />
        </View>

        {showStar && (
          <TouchableOpacity
            style={styles.starBtn}
            onPress={() => toggleWatchlist(effectiveStock.symbol)}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            accessibilityRole="button"
            accessibilityLabel={watchlisted ? 'Remove from watchlist' : 'Add to watchlist'}
          >
            <StarIcon
              size={22}
              filled={watchlisted}
              color={watchlisted ? theme.gold : theme.textMuted}
            />
          </TouchableOpacity>
        )}
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.base,
  },
  containerCompact: {
    paddingVertical: spacing.sm + 2,
  },
  leftCol: {
    flex: 1,
    marginRight: spacing.md,
  },
  symbol: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.bold,
  },
  name: {
    fontSize: typography.sizes.xs,
    marginTop: 2,
  },
  rightCol: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  priceContainer: {
    alignItems: 'flex-end',
  },
  price: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.bold,
    marginBottom: 2,
  },
  starBtn: {
    marginLeft: spacing.md,
    padding: spacing.xs,
  },
});
