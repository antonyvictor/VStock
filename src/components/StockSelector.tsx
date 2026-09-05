import React, { useState } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  FlatList,
  StyleSheet,
} from 'react-native';
import { useAppInsets } from '../hooks/useAppInsets';
import { indianStocks, mockStocks } from '../data/mockStocks';
import { Stock } from '../types';
import { SearchBar } from './SearchBar';
import { CloseIcon, PlusIcon } from './Icons';
import { formatCurrency, typography, radius, spacing } from '../theme';
import { colors, darkColors } from '../theme/colors';
import { useApp } from '../context/AppContext';

interface StockSelectorProps {
  visible: boolean;
  onClose: () => void;
  selectedSymbols: string[];
  onSelectStock: (symbol: string) => void;
}

export const StockSelector: React.FC<StockSelectorProps> = ({
  visible,
  onClose,
  selectedSymbols,
  onSelectStock,
}) => {
  const { bottom } = useAppInsets();
  const { isDarkMode, getEffectiveStock } = useApp();
  const theme = isDarkMode ? darkColors : colors;
  const [searchQuery, setSearchQuery] = useState('');

  const stockPool = indianStocks.length > 0 ? indianStocks : mockStocks;

  const filteredStocks = stockPool.map(getEffectiveStock).filter((s: Stock) => {
    const q = searchQuery.toLowerCase().trim();
    return (
      s.symbol.toLowerCase().includes(q) ||
      s.name.toLowerCase().includes(q) ||
      s.sector.toLowerCase().includes(q)
    );
  });

  const isMaxReached = selectedSymbols.length >= 5;

  const handleSelect = (stock: Stock) => {
    if (selectedSymbols.includes(stock.symbol) || isMaxReached) return;
    onSelectStock(stock.symbol);
    setSearchQuery('');
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      statusBarTranslucent={true}
      onRequestClose={onClose}
    >
      <View style={[styles.backdrop, { backgroundColor: theme.overlay }]}>
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
            },
          ]}
        >
          {/* Header */}
          <View style={styles.header}>
            <View>
              <Text style={[styles.title, { color: theme.textPrimary }]}>
                Add Stock to Compare
              </Text>
              <Text style={[styles.subtitle, { color: theme.textMuted }]}>
                Select up to 5 stocks ({selectedSymbols.length}/5 selected)
              </Text>
            </View>
            <TouchableOpacity
              style={[styles.closeBtn, { backgroundColor: theme.surfaceSubtle }]}
              onPress={onClose}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityRole="button"
              accessibilityLabel="Close stock selector"
            >
              <CloseIcon color={theme.textPrimary} size={16} />
            </TouchableOpacity>
          </View>

          {/* Search input */}
          <View style={styles.searchWrapper}>
            <SearchBar
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search stocks to add..."
              autoFocus={false}
            />
          </View>

          {/* Max stocks banner */}
          {isMaxReached && (
            <View style={[styles.maxBanner, { backgroundColor: theme.goldBg, borderColor: theme.gold }]}>
              <Text style={[styles.maxBannerText, { color: theme.textPrimary }]}>
                Maximum 5 stocks reached. Remove a stock to add another.
              </Text>
            </View>
          )}

          {/* Stock list */}
          <FlatList
            data={filteredStocks}
            keyExtractor={(item) => item.symbol}
            contentContainerStyle={[
              styles.listContent,
              { paddingBottom: Math.max(bottom, 20) + 16 },
            ]}
            renderItem={({ item }) => {
              const isSelected = selectedSymbols.includes(item.symbol);
              const disabled = isSelected || isMaxReached;

              return (
                <TouchableOpacity
                  style={[
                    styles.stockRow,
                    {
                      borderBottomColor: theme.borderSubtle,
                      opacity: disabled ? 0.5 : 1,
                    },
                  ]}
                  disabled={disabled}
                  onPress={() => handleSelect(item)}
                  activeOpacity={0.7}
                >
                  <View style={styles.stockInfo}>
                    <Text style={[styles.symbol, { color: theme.textPrimary }]}>
                      {item.symbol}
                    </Text>
                    <Text style={[styles.name, { color: theme.textMuted }]} numberOfLines={1}>
                      {item.name}
                    </Text>
                  </View>

                  <View style={styles.rightAction}>
                    <Text style={[styles.price, { color: theme.textPrimary }]}>
                      {formatCurrency(item.currentPrice, item.currency || '₹')}
                    </Text>
                    {isSelected ? (
                      <View style={[styles.badgeSelected, { backgroundColor: theme.accentBg }]}>
                        <Text style={[styles.badgeSelectedText, { color: theme.accent }]}>
                          Added
                        </Text>
                      </View>
                    ) : (
                      <View style={[styles.addBtn, { backgroundColor: theme.primary }]}>
                        <PlusIcon color={theme.textInverse} size={14} />
                      </View>
                    )}
                  </View>
                </TouchableOpacity>
              );
            }}
          />
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderTopWidth: 1,
    maxHeight: '80%',
    minHeight: 420,
    paddingTop: spacing.lg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: spacing.base,
    marginBottom: spacing.md,
  },
  title: {
    fontSize: typography.sizes.lg,
    fontWeight: typography.weights.bold,
  },
  subtitle: {
    fontSize: typography.sizes.xs,
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchWrapper: {
    paddingHorizontal: spacing.base,
    marginBottom: spacing.sm,
  },
  maxBanner: {
    marginHorizontal: spacing.base,
    marginBottom: spacing.sm,
    padding: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  maxBannerText: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.semibold,
    textAlign: 'center',
  },
  listContent: {
    paddingHorizontal: spacing.base,
    paddingBottom: spacing.xl,
  },
  stockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
  },
  stockInfo: {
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
  rightAction: {
    alignItems: 'flex-end',
    flexDirection: 'row',
  },
  price: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.semibold,
    marginRight: spacing.md,
  },
  addBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeSelected: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.sm,
  },
  badgeSelectedText: {
    fontSize: 10,
    fontWeight: typography.weights.bold,
  },
});
