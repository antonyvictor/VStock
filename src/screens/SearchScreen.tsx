import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { useAppInsets } from '../hooks/useAppInsets';
import { indianStocks, getStockBySymbol, mockStocks } from '../data/mockStocks';
import { Stock } from '../types';
import { SearchBar } from '../components/SearchBar';
import { StockListItem } from '../components/StockListItem';
import { EmptyState } from '../components/EmptyState';
import { colors, darkColors } from '../theme/colors';
import { typography, radius, spacing } from '../theme';
import { useApp } from '../context/AppContext';
import { useNavigation } from '../navigation/NavigationContext';

export const SearchScreen: React.FC = () => {
  const { headerPaddingTop } = useAppInsets();
  const {
    isDarkMode,
    recentSearches,
    addRecentSearch,
    clearRecentSearches,
    getEffectiveStock,
  } = useApp();
  const { navigateToStock } = useNavigation();
  const theme = isDarkMode ? darkColors : colors;

  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');

  // Debounce user input by 250ms to avoid unnecessary computations
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query);
    }, 250);
    return () => clearTimeout(timer);
  }, [query]);

  const stockDirectory = indianStocks.length > 0 ? indianStocks : mockStocks;

  const searchResults = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    const list = q
      ? stockDirectory.filter(
          (s: Stock) =>
            s.symbol.toLowerCase().includes(q) ||
            s.name.toLowerCase().includes(q) ||
            s.sector.toLowerCase().includes(q)
        )
      : stockDirectory;

    return list.map(getEffectiveStock);
  }, [debouncedQuery, stockDirectory, getEffectiveStock]);

  const handleSelectStock = (stock: Stock) => {
    addRecentSearch(stock.symbol);
    navigateToStock(stock.symbol);
  };

  const handleRecentPress = (symbol: string) => {
    addRecentSearch(symbol);
    navigateToStock(symbol);
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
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
        <Text style={[styles.title, { color: theme.textPrimary }]}>
          Search Stocks
        </Text>
        <SearchBar
          value={query}
          onChangeText={setQuery}
          placeholder="Search Indian stocks (e.g. TCS, INFY)"
          autoFocus={false}
        />
      </View>

      <FlatList
        data={searchResults}
        keyExtractor={(item) => item.symbol}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          !query.trim() && recentSearches.length > 0 ? (
            <View style={styles.recentSection}>
              <View style={styles.recentHeader}>
                <Text style={[styles.recentTitle, { color: theme.textMuted }]}>
                  Recent Searches
                </Text>
                <TouchableOpacity onPress={clearRecentSearches} activeOpacity={0.7}>
                  <Text style={[styles.clearText, { color: theme.accent }]}>
                    Clear
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={styles.chipsRow}>
                {recentSearches.map((symbol) => {
                  const stock = getStockBySymbol(symbol);
                  return (
                    <TouchableOpacity
                      key={symbol}
                      style={[
                        styles.recentChip,
                        {
                          backgroundColor: theme.surface,
                          borderColor: theme.border,
                        },
                      ]}
                      onPress={() => handleRecentPress(symbol)}
                      activeOpacity={0.7}
                    >
                      <Text
                        style={[styles.recentSymbol, { color: theme.textPrimary }]}
                      >
                        {symbol}
                      </Text>
                      {stock && (
                        <Text
                          style={[styles.recentName, { color: theme.textMuted }]}
                          numberOfLines={1}
                        >
                          {stock.name}
                        </Text>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          <EmptyState
            icon="🔍"
            title="No stocks found"
            description={`No results matching "${debouncedQuery}". Try searching for TCS, INFY, RELIANCE, or SBIN.`}
          />
        }
        renderItem={({ item, index }) => (
          <View
            style={[
              styles.itemWrapper,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
                marginTop: index === 0 && !recentSearches.length ? spacing.md : spacing.sm,
              },
            ]}
          >
            <StockListItem
              stock={item}
              showStar={true}
              borderBottom={false}
              onPress={() => handleSelectStock(item)}
            />
          </View>
        )}
      />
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
  title: {
    fontSize: typography.sizes.xl,
    fontWeight: typography.weights.bold,
    marginBottom: spacing.sm,
  },
  listContent: {
    paddingHorizontal: spacing.base,
    paddingBottom: spacing.xxl,
  },
  recentSection: {
    marginTop: spacing.md,
    marginBottom: spacing.xs,
  },
  recentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  recentTitle: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.semibold,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  clearText: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.semibold,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  recentChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.full,
    borderWidth: 1,
    gap: 6,
  },
  recentSymbol: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.bold,
  },
  recentName: {
    fontSize: typography.sizes.xs,
    maxWidth: 100,
  },
  itemWrapper: {
    borderRadius: radius.lg,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    overflow: 'hidden',
  },
});
