import React from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
} from 'react-native';
import { useAppInsets } from '../hooks/useAppInsets';
import { getStockBySymbol } from '../data/mockStocks';
import { Stock } from '../types';
import { StockListItem } from '../components/StockListItem';
import { EmptyState } from '../components/EmptyState';
import { colors, darkColors } from '../theme/colors';
import { typography, radius, spacing } from '../theme';
import { useApp } from '../context/AppContext';
import { useNavigation } from '../navigation/NavigationContext';

export const WatchlistScreen: React.FC = () => {
  const { headerPaddingTop } = useAppInsets();
  const { isDarkMode, watchlist, getEffectiveStock } = useApp();
  const { switchTab, navigateToStock } = useNavigation();
  const theme = isDarkMode ? darkColors : colors;

  const watchlistStocks = watchlist
    .map((symbol) => getStockBySymbol(symbol))
    .filter((s): s is Stock => s !== undefined)
    .map(getEffectiveStock);

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      {/* Header */}
      <View
        style={[
          styles.header,
          {
            paddingTop: headerPaddingTop,
            backgroundColor: theme.surface,
            borderBottomColor: theme.border,
          },
        ]}
      >
        <View style={styles.headerTitleRow}>
          <Text style={[styles.title, { color: theme.textPrimary }]}>
            My Watchlist
          </Text>
          {watchlistStocks.length > 0 && (
            <View style={[styles.countBadge, { backgroundColor: theme.surfaceSubtle }]}>
              <Text style={[styles.countText, { color: theme.textSecondary }]}>
                {watchlistStocks.length}
              </Text>
            </View>
          )}
        </View>
        <Text style={[styles.subtitle, { color: theme.textMuted }]}>
          Track your favorite Indian stocks in real time
        </Text>
      </View>

      {watchlistStocks.length === 0 ? (
        <EmptyState
          icon="☆"
          title="Your watchlist is empty"
          description="Add stocks you want to keep an eye on."
          actionText="Explore Stocks"
          onAction={() => switchTab('search')}
        />
      ) : (
        <FlatList
          data={watchlistStocks}
          keyExtractor={(item) => item.symbol}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
          renderItem={({ item, index }) => (
            <View
              style={[
                styles.itemWrapper,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                  marginTop: index === 0 ? spacing.md : spacing.sm,
                },
              ]}
            >
              <StockListItem
                stock={item}
                showStar={true}
                borderBottom={false}
                onPress={() => navigateToStock(item.symbol)}
              />
            </View>
          )}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: spacing.base,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  title: {
    fontSize: typography.sizes.xl,
    fontWeight: typography.weights.bold,
  },
  countBadge: {
    marginLeft: spacing.sm,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.full,
  },
  countText: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.bold,
  },
  subtitle: {
    fontSize: typography.sizes.sm,
    marginTop: 2,
  },
  listContent: {
    paddingHorizontal: spacing.base,
    paddingBottom: spacing.xxl,
  },
  itemWrapper: {
    borderRadius: radius.lg,
    borderWidth: 1,
    overflow: 'hidden',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
  },
});
