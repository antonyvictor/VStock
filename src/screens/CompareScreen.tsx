import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { useAppInsets } from '../hooks/useAppInsets';
import { getStockBySymbol } from '../data/mockStocks';
import { Stock, TimePeriod, ComparisonSummaryItem } from '../types';
import { ComparisonChart } from '../components/ComparisonChart';
import { TimePeriodSelector } from '../components/TimePeriodSelector';
import { StockSelector } from '../components/StockSelector';
import { PlusIcon, CloseIcon, TrophyIcon } from '../components/Icons';
import { EmptyState } from '../components/EmptyState';
import { formatCurrency, formatPercent, typography, radius, spacing } from '../theme';
import { colors, darkColors } from '../theme/colors';
import { useApp } from '../context/AppContext';
import { useNavigation } from '../navigation/NavigationContext';

const COMPARE_PERIODS: TimePeriod[] = ['1D', '1M', '3M', '6M', '1Y', '5Y'];

export const CompareScreen: React.FC = () => {
  const { headerPaddingTop } = useAppInsets();
  const {
    isDarkMode,
    comparisonStocks,
    addComparisonStock,
    removeComparisonStock,
    comparisonPeriod,
    setComparisonPeriod,
    getEffectiveStock,
  } = useApp();
  const { navigateToStock } = useNavigation();
  const theme = isDarkMode ? darkColors : colors;

  const [isSelectorVisible, setIsSelectorVisible] = useState(false);
  const [isChartLoading, setIsChartLoading] = useState(false);

  // Map selected symbols to stock objects with live prices
  const selectedStockObjects = useMemo<Stock[]>(() => {
    return comparisonStocks
      .map((sym) => getStockBySymbol(sym))
      .filter((s): s is Stock => s !== undefined)
      .map((s) => getEffectiveStock(s));
  }, [comparisonStocks, getEffectiveStock]);

  const handlePeriodChange = (newPeriod: TimePeriod) => {
    setIsChartLoading(true);
    setComparisonPeriod(newPeriod);
    setTimeout(() => {
      setIsChartLoading(false);
    }, 150);
  };

  // Compute performance summaries for each stock
  const summaries = useMemo<ComparisonSummaryItem[]>(() => {
    return selectedStockObjects.map((stock, index) => {
      const history = stock.historical[comparisonPeriod] || [];
      const startingPrice = history.length > 0 ? history[0].price : stock.currentPrice;
      const currentPrice = stock.currentPrice;
      const returnPercent =
        startingPrice > 0
          ? ((currentPrice - startingPrice) / startingPrice) * 100
          : 0;
      const color =
        theme.comparisonColors[index % theme.comparisonColors.length];

      return {
        stock,
        startingPrice,
        currentPrice,
        returnPercent: Math.round(returnPercent * 100) / 100,
        color,
      };
    });
  }, [selectedStockObjects, comparisonPeriod, theme.comparisonColors]);

  // Determine Best and Lowest Performers
  const { bestPerformer, lowestPerformer } = useMemo(() => {
    if (summaries.length < 2) {
      return { bestPerformer: null, lowestPerformer: null };
    }

    const sorted = [...summaries].sort((a, b) => b.returnPercent - a.returnPercent);
    return {
      bestPerformer: sorted[0],
      lowestPerformer: sorted[sorted.length - 1],
    };
  }, [summaries]);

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
        <Text style={[styles.title, { color: theme.textPrimary }]}>
          Compare Stocks
        </Text>
        <Text style={[styles.subtitle, { color: theme.textMuted }]}>
          Compare how stocks performed over time
        </Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Stock Selection Area */}
        <View style={styles.selectorSection}>
          <View style={styles.chipsContainer}>
            {/* Selected stock chips */}
            {selectedStockObjects.map((stock, index) => {
              const chipColor =
                theme.comparisonColors[index % theme.comparisonColors.length];
              return (
                <View
                  key={stock.symbol}
                  style={[
                    styles.stockChip,
                    {
                      backgroundColor: theme.surface,
                      borderColor: theme.border,
                    },
                  ]}
                >
                  <View
                    style={[styles.colorDot, { backgroundColor: chipColor }]}
                  />
                  <TouchableOpacity
                    onPress={() => navigateToStock(stock.symbol)}
                    activeOpacity={0.7}
                  >
                    <Text
                      style={[styles.chipText, { color: theme.textPrimary }]}
                    >
                      {stock.symbol}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.chipRemoveBtn}
                    onPress={() => removeComparisonStock(stock.symbol)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${stock.symbol}`}
                  >
                    <CloseIcon color={theme.textMuted} size={13} />
                  </TouchableOpacity>
                </View>
              );
            })}

            {/* Add Stock Button */}
            {comparisonStocks.length < 5 && (
              <TouchableOpacity
                style={[
                  styles.addStockBtn,
                  {
                    backgroundColor: theme.primary,
                  },
                ]}
                onPress={() => setIsSelectorVisible(true)}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel="Add Stock"
              >
                <PlusIcon color={theme.textInverse} size={14} />
                <Text
                  style={[styles.addStockText, { color: theme.textInverse }]}
                >
                  Add Stock
                </Text>
              </TouchableOpacity>
            )}
          </View>

          {comparisonStocks.length >= 5 && (
            <Text style={[styles.maxNotice, { color: theme.textMuted }]}>
              Maximum 5 stocks selected
            </Text>
          )}
        </View>

        {selectedStockObjects.length === 0 ? (
          <EmptyState
            icon="⇄"
            title="No stocks selected"
            description="Add 2 to 5 stocks to compare their normalized performance over time."
            actionText="+ Add Stocks"
            onAction={() => setIsSelectorVisible(true)}
          />
        ) : (
          <>
            {/* Period selector */}
            <View style={styles.periodWrapper}>
              <TimePeriodSelector
                periods={COMPARE_PERIODS}
                selectedPeriod={comparisonPeriod}
                onSelectPeriod={handlePeriodChange}
              />
            </View>

            {/* Comparison Graph */}
            <View style={styles.chartWrapper}>
              <ComparisonChart
                stocks={selectedStockObjects}
                period={comparisonPeriod}
                height={325}
                loading={isChartLoading}
              />
            </View>

            {/* Highlight Cards: Best Performer & Lowest Performer */}
            {bestPerformer && lowestPerformer && (
              <View style={styles.highlightsRow}>
                {/* Best Performer */}
                <View
                  style={[
                    styles.highlightCard,
                    {
                      backgroundColor: theme.positiveBg,
                      borderColor: theme.positiveBorder,
                    },
                  ]}
                >
                  <View style={styles.highlightHeader}>
                    <TrophyIcon size={18} />
                    <Text
                      style={[styles.highlightTag, { color: theme.positive }]}
                    >
                      Best Performer
                    </Text>
                  </View>
                  <Text
                    style={[styles.highlightSymbol, { color: theme.textPrimary }]}
                  >
                    {bestPerformer.stock.name} ({bestPerformer.stock.symbol})
                  </Text>
                  <Text
                    style={[styles.highlightReturn, { color: theme.positive }]}
                  >
                    {formatPercent(bestPerformer.returnPercent, true)}
                  </Text>
                </View>

                {/* Lowest Performer */}
                <View
                  style={[
                    styles.highlightCard,
                    {
                      backgroundColor: theme.surfaceSubtle,
                      borderColor: theme.border,
                    },
                  ]}
                >
                  <View style={styles.highlightHeader}>
                    <Text style={{ fontSize: 16 }}>📉</Text>
                    <Text
                      style={[styles.highlightTag, { color: theme.textMuted }]}
                    >
                      Lowest Performer
                    </Text>
                  </View>
                  <Text
                    style={[styles.highlightSymbol, { color: theme.textPrimary }]}
                  >
                    {lowestPerformer.stock.name} ({lowestPerformer.stock.symbol})
                  </Text>
                  <Text
                    style={[
                      styles.highlightReturn,
                      {
                        color:
                          lowestPerformer.returnPercent >= 0
                            ? theme.textPrimary
                            : theme.negative,
                      },
                    ]}
                  >
                    {formatPercent(lowestPerformer.returnPercent, true)}
                  </Text>
                </View>
              </View>
            )}

            {/* Performance Summary Cards */}
            <View style={styles.summarySection}>
              <Text
                style={[styles.sectionHeading, { color: theme.textPrimary }]}
              >
                Performance Summary
              </Text>

              {summaries.map((item) => (
                <View
                  key={item.stock.symbol}
                  style={[
                    styles.summaryCard,
                    {
                      backgroundColor: theme.surface,
                      borderColor: theme.border,
                    },
                  ]}
                >
                  <View style={styles.summaryHeader}>
                    <View style={styles.summaryLeft}>
                      <View
                        style={[
                          styles.colorDotLarge,
                          { backgroundColor: item.color },
                        ]}
                      />
                      <View>
                        <Text
                          style={[styles.summarySymbol, { color: theme.textPrimary }]}
                        >
                          {item.stock.symbol}
                        </Text>
                        <Text
                          style={[styles.summaryName, { color: theme.textMuted }]}
                          numberOfLines={1}
                        >
                          {item.stock.name}
                        </Text>
                      </View>
                    </View>

                    <View
                      style={[
                        styles.returnBadge,
                        {
                          backgroundColor:
                            item.returnPercent >= 0
                              ? theme.positiveBg
                              : theme.negativeBg,
                          borderColor:
                            item.returnPercent >= 0
                              ? theme.positiveBorder
                              : theme.negativeBorder,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.returnText,
                          {
                            color:
                              item.returnPercent >= 0
                                ? theme.positive
                                : theme.negative,
                          },
                        ]}
                      >
                        {formatPercent(item.returnPercent, true)}
                      </Text>
                    </View>
                  </View>

                  <View
                    style={[styles.divider, { backgroundColor: theme.borderSubtle }]}
                  />

                  <View style={styles.summaryStatsRow}>
                    <View style={styles.statCol}>
                      <Text style={[styles.statLabel, { color: theme.textMuted }]}>
                        Starting Price
                      </Text>
                      <Text
                        style={[styles.statValue, { color: theme.textPrimary }]}
                      >
                        {formatCurrency(item.startingPrice, item.stock.currency || '₹')}
                      </Text>
                    </View>

                    <View style={styles.statCol}>
                      <Text style={[styles.statLabel, { color: theme.textMuted }]}>
                        Current Price
                      </Text>
                      <Text
                        style={[styles.statValue, { color: theme.textPrimary }]}
                      >
                        {formatCurrency(item.currentPrice, item.stock.currency || '₹')}
                      </Text>
                    </View>

                    <View style={styles.statCol}>
                      <Text style={[styles.statLabel, { color: theme.textMuted }]}>
                        Return
                      </Text>
                      <Text
                        style={[
                          styles.statValue,
                          {
                            color:
                              item.returnPercent >= 0
                                ? theme.positive
                                : theme.negative,
                          },
                        ]}
                      >
                        {formatPercent(item.returnPercent, true)}
                      </Text>
                    </View>
                  </View>
                </View>
              ))}
            </View>
          </>
        )}
      </ScrollView>

      {/* Stock Selection Modal */}
      <StockSelector
        visible={isSelectorVisible}
        onClose={() => setIsSelectorVisible(false)}
        selectedSymbols={comparisonStocks}
        onSelectStock={(symbol) => addComparisonStock(symbol)}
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
  },
  subtitle: {
    fontSize: typography.sizes.sm,
    marginTop: 2,
  },
  scrollContent: {
    paddingBottom: spacing.xxl,
  },
  selectorSection: {
    paddingHorizontal: spacing.base,
    paddingTop: spacing.md,
    paddingBottom: spacing.xs,
  },
  chipsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  stockChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingLeft: 10,
    paddingRight: 8,
    borderRadius: radius.full,
    borderWidth: 1,
    marginRight: spacing.sm,
    marginBottom: spacing.sm,
  },
  colorDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  chipText: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.bold,
    marginRight: 6,
  },
  chipRemoveBtn: {
    padding: 2,
  },
  addStockBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: radius.full,
    marginRight: spacing.sm,
    marginBottom: spacing.sm,
  },
  addStockText: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.bold,
    marginLeft: 4,
  },
  maxNotice: {
    fontSize: typography.sizes.xs,
    fontStyle: 'italic',
    marginTop: 2,
  },
  periodWrapper: {
    paddingHorizontal: spacing.base,
    marginVertical: spacing.md,
  },
  chartWrapper: {
    paddingHorizontal: spacing.base,
    marginBottom: spacing.md,
  },
  highlightsRow: {
    paddingHorizontal: spacing.base,
    marginBottom: spacing.md,
  },
  highlightCard: {
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    marginBottom: spacing.sm,
  },
  highlightHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  highlightTag: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.bold,
    marginLeft: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  highlightSymbol: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.bold,
    marginBottom: 2,
  },
  highlightReturn: {
    fontSize: typography.sizes.lg,
    fontWeight: typography.weights.heavy,
  },
  summarySection: {
    paddingHorizontal: spacing.base,
    marginTop: spacing.sm,
  },
  sectionHeading: {
    fontSize: typography.sizes.md,
    fontWeight: typography.weights.bold,
    marginBottom: spacing.md,
  },
  summaryCard: {
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    marginBottom: spacing.md,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
  },
  summaryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  colorDotLarge: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: spacing.sm,
  },
  summarySymbol: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.bold,
  },
  summaryName: {
    fontSize: typography.sizes.xs,
    marginTop: 1,
  },
  returnBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.sm,
    borderWidth: 1,
  },
  returnText: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.bold,
  },
  divider: {
    height: 1,
    marginVertical: spacing.sm,
  },
  summaryStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  statCol: {
    flex: 1,
  },
  statLabel: {
    fontSize: 10,
    fontWeight: typography.weights.medium,
    marginBottom: 2,
  },
  statValue: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.bold,
  },
});
