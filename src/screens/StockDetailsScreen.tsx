import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { useAppInsets } from '../hooks/useAppInsets';
import { getStockBySymbol, mockStocks } from '../data/mockStocks';
import { TimePeriod, ChartPoint } from '../types';
import { StockPriceChart } from '../components/StockPriceChart';
import { TimePeriodSelector } from '../components/TimePeriodSelector';
import { CandlestickLoader } from '../components/CandlestickLoader';
import { PriceChange } from '../components/PriceChange';
import { BackArrowIcon, StarIcon } from '../components/Icons';
import { formatCurrency, typography, radius, spacing } from '../theme';
import { colors, darkColors } from '../theme/colors';
import { useApp } from '../context/AppContext';
import { useNavigation } from '../navigation/NavigationContext';
import { useLiveStockPrice } from '../hooks/useLiveStockPrice';
import { useHistoricalData } from '../hooks/useHistoricalData';

export const StockDetailsScreen: React.FC = () => {
  const { headerPaddingTop, bottom } = useAppInsets();
  const {
    isDarkMode,
    isWatchlisted,
    toggleWatchlist,
    isFyersConnected,
    wsStatus,
    getEffectiveStock,
  } = useApp();
  const { selectedStockSymbol, goBack } = useNavigation();
  const theme = isDarkMode ? darkColors : colors;

  const rawStock =
    (selectedStockSymbol ? getStockBySymbol(selectedStockSymbol) : null) ||
    mockStocks[0];

  const stock = getEffectiveStock(rawStock);
  const currency = stock.currency || '₹';

  // Default to 1D (Day 1) as requested
  const [period, setPeriod] = useState<TimePeriod>('1D');
  const [scrubPoint, setScrubPoint] = useState<ChartPoint | null>(null);

  // Reset to 1D whenever a new stock or index is opened
  useEffect(() => {
    setPeriod('1D');
    setScrubPoint(null);
  }, [selectedStockSymbol]);

  // Custom Hooks for live price and historical candles
  const liveUpdate = useLiveStockPrice(stock.symbol);
  const { data: chartData, loading: isChartLoading } = useHistoricalData(stock.symbol, period);

  const watchlisted = isWatchlisted(stock.symbol);

  const handlePeriodChange = (newPeriod: TimePeriod) => {
    setPeriod(newPeriod);
    setScrubPoint(null);
  };

  // Determine active display price (scrubbing vs live LTP vs effective price)
  const currentLtp = liveUpdate?.ltp ?? stock.currentPrice;
  const currentChange = liveUpdate?.ch ?? stock.change;
  const currentPctChange = liveUpdate?.chp ?? stock.percentChange;

  const displayPrice = scrubPoint ? scrubPoint.price : currentLtp;
  const startPrice = chartData.length > 0 ? chartData[0].price : currentLtp;
  const displayChange = scrubPoint ? scrubPoint.price - startPrice : currentChange;
  const displayPctChange = scrubPoint
    ? ((scrubPoint.price - startPrice) / startPrice) * 100
    : currentPctChange;

  const isLive = isFyersConnected && (wsStatus === 'CONNECTED' || liveUpdate !== null);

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
        <TouchableOpacity
          style={styles.backBtn}
          onPress={goBack}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <BackArrowIcon color={theme.textPrimary} size={22} />
        </TouchableOpacity>

        <View style={styles.headerTitleContainer}>
          <Text style={[styles.headerSymbol, { color: theme.textPrimary }]}>
            {stock.symbol}
          </Text>
          <Text style={[styles.headerExchange, { color: theme.textMuted }]}>
            {stock.symbol.toUpperCase().includes('SENSEX') ? 'BSE' : 'NSE'} • {stock.sector}
          </Text>
        </View>

        <TouchableOpacity
          style={styles.starBtn}
          onPress={() => toggleWatchlist(stock.symbol)}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          accessibilityRole="button"
          accessibilityLabel={
            watchlisted ? 'Remove from watchlist' : 'Add to watchlist'
          }
        >
          <StarIcon
            size={24}
            filled={watchlisted}
            color={watchlisted ? theme.gold : theme.textMuted}
          />
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(bottom, 20) + 40 },
        ]}
      >
        {/* Company Name & Price Overview */}
        <View style={styles.overviewSection}>
          <View style={styles.companyTitleRow}>
            <Text style={[styles.companyName, { color: theme.textSecondary }]}>
              {stock.name}
            </Text>
            <View
              style={[
                styles.sourceBadge,
                {
                  backgroundColor: isLive ? theme.positiveBg : theme.surfaceSubtle,
                  borderColor: isLive ? theme.positiveBorder : theme.border,
                },
              ]}
            >
              <View
                style={[
                  styles.statusDot,
                  { backgroundColor: isLive ? theme.positive : theme.textMuted },
                ]}
              />
              <Text
                style={[
                  styles.sourceBadgeText,
                  { color: isLive ? theme.positive : theme.textMuted },
                ]}
              >
                {isLive ? 'LIVE' : 'DEMO DATA'}
              </Text>
            </View>
          </View>

          {/* Current Price */}
          <View style={styles.priceRow}>
            <Text style={[styles.priceText, { color: theme.textPrimary }]}>
              {formatCurrency(displayPrice, currency)}
            </Text>
          </View>

          {/* Price Change */}
          <View style={styles.changeRow}>
            <PriceChange
              change={displayChange}
              percentChange={displayPctChange}
              currency={currency}
              pill={true}
              size="base"
            />
            {scrubPoint && (
              <Text style={[styles.scrubDateText, { color: theme.textMuted }]}>
                on {scrubPoint.date}
              </Text>
            )}
          </View>
        </View>

        {/* Time Period Selector */}
        <View style={styles.periodSelectorWrapper}>
          <TimePeriodSelector selectedPeriod={period} onSelectPeriod={handlePeriodChange} />
        </View>

        {/* Interactive Stock Chart */}
        <View style={styles.chartContainer}>
          {isChartLoading ? (
            <View style={styles.chartLoadingContainer}>
              <CandlestickLoader size="medium" color={isDarkMode ? '#FFFFFF' : '#000000'} />
              <Text style={[styles.loadingText, { color: theme.textMuted }]}>
                Loading candle data...
              </Text>
            </View>
          ) : (
            <StockPriceChart
              data={chartData}
              liveUpdate={liveUpdate}
              period={period}
              height={300}
              currency={currency}
              symbol={stock.symbol}
              stockName={stock.name}
              onScrub={setScrubPoint}
            />
          )}
        </View>

        {/* OHLC Scrubbing HUD Details */}
        {scrubPoint && (scrubPoint.open || scrubPoint.high) && (
          <View
            style={[
              styles.scrubHudCard,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <View style={styles.scrubHudRow}>
              <View style={styles.hudItem}>
                <Text style={[styles.hudLabel, { color: theme.textMuted }]}>O</Text>
                <Text style={[styles.hudVal, { color: theme.textPrimary }]}>
                  {formatCurrency(scrubPoint.open || scrubPoint.price, currency)}
                </Text>
              </View>
              <View style={styles.hudItem}>
                <Text style={[styles.hudLabel, { color: theme.textMuted }]}>H</Text>
                <Text style={[styles.hudVal, { color: theme.textPrimary }]}>
                  {formatCurrency(scrubPoint.high || scrubPoint.price, currency)}
                </Text>
              </View>
              <View style={styles.hudItem}>
                <Text style={[styles.hudLabel, { color: theme.textMuted }]}>L</Text>
                <Text style={[styles.hudVal, { color: theme.textPrimary }]}>
                  {formatCurrency(scrubPoint.low || scrubPoint.price, currency)}
                </Text>
              </View>
              <View style={styles.hudItem}>
                <Text style={[styles.hudLabel, { color: theme.textMuted }]}>C</Text>
                <Text style={[styles.hudVal, { color: theme.textPrimary }]}>
                  {formatCurrency(scrubPoint.close || scrubPoint.price, currency)}
                </Text>
              </View>
            </View>
          </View>
        )}

        {/* Price Information Section */}
        <View style={styles.infoSection}>
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
            Price Information
          </Text>

          <View
            style={[
              styles.infoCard,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
              },
            ]}
          >
            <View style={styles.infoRow}>
              <View style={styles.infoCol}>
                <Text style={[styles.infoLabel, { color: theme.textMuted }]}>Open</Text>
                <Text style={[styles.infoValue, { color: theme.textPrimary }]}>
                  {formatCurrency(liveUpdate?.open || stock.metrics.open, currency)}
                </Text>
              </View>
              <View style={styles.infoCol}>
                <Text style={[styles.infoLabel, { color: theme.textMuted }]}>
                  Previous Close
                </Text>
                <Text style={[styles.infoValue, { color: theme.textPrimary }]}>
                  {formatCurrency(liveUpdate?.prevClose || stock.metrics.previousClose, currency)}
                </Text>
              </View>
            </View>

            <View style={[styles.divider, { backgroundColor: theme.border }]} />

            <View style={styles.infoRow}>
              <View style={styles.infoCol}>
                <Text style={[styles.infoLabel, { color: theme.textMuted }]}>Day High</Text>
                <Text style={[styles.infoValue, { color: theme.textPrimary }]}>
                  {formatCurrency(liveUpdate?.high || stock.metrics.dayHigh, currency)}
                </Text>
              </View>
              <View style={styles.infoCol}>
                <Text style={[styles.infoLabel, { color: theme.textMuted }]}>Day Low</Text>
                <Text style={[styles.infoValue, { color: theme.textPrimary }]}>
                  {formatCurrency(liveUpdate?.low || stock.metrics.dayLow, currency)}
                </Text>
              </View>
            </View>

            <View style={[styles.divider, { backgroundColor: theme.border }]} />

            <View style={styles.infoRow}>
              <View style={styles.infoCol}>
                <Text style={[styles.infoLabel, { color: theme.textMuted }]}>52W High</Text>
                <Text style={[styles.infoValue, { color: theme.textPrimary }]}>
                  {formatCurrency(stock.metrics.fiftyTwoWeekHigh, currency)}
                </Text>
              </View>
              <View style={styles.infoCol}>
                <Text style={[styles.infoLabel, { color: theme.textMuted }]}>52W Low</Text>
                <Text style={[styles.infoValue, { color: theme.textPrimary }]}>
                  {formatCurrency(stock.metrics.fiftyTwoWeekLow, currency)}
                </Text>
              </View>
            </View>

            <View style={[styles.divider, { backgroundColor: theme.border }]} />

            <View style={styles.infoRow}>
              <View style={styles.infoCol}>
                <Text style={[styles.infoLabel, { color: theme.textMuted }]}>Volume</Text>
                <Text style={[styles.infoValue, { color: theme.textPrimary }]}>
                  {liveUpdate?.volume
                    ? `${(liveUpdate.volume / 1000000).toFixed(1)}M`
                    : stock.metrics.volume}
                </Text>
              </View>
              <View style={styles.infoCol}>
                <Text style={[styles.infoLabel, { color: theme.textMuted }]}>
                  Market Cap
                </Text>
                <Text style={[styles.infoValue, { color: theme.textPrimary }]}>
                  {stock.metrics.marketCap}
                </Text>
              </View>
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.base,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
  },
  backBtn: {
    padding: spacing.xs,
  },
  headerTitleContainer: {
    alignItems: 'center',
  },
  headerSymbol: {
    fontSize: typography.sizes.lg,
    fontWeight: typography.weights.bold,
  },
  headerExchange: {
    fontSize: typography.sizes.xs,
    marginTop: 1,
  },
  starBtn: {
    padding: spacing.xs,
  },
  scrollContent: {
    paddingTop: spacing.lg,
  },
  overviewSection: {
    paddingHorizontal: spacing.base,
    marginBottom: spacing.base,
  },
  companyTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  companyName: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.medium,
    flex: 1,
  },
  sourceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 4,
  },
  sourceBadgeText: {
    fontSize: 9,
    fontWeight: typography.weights.heavy,
    letterSpacing: 0.5,
  },
  priceRow: {
    marginBottom: spacing.xs,
  },
  priceText: {
    fontSize: 34,
    fontWeight: typography.weights.heavy,
    letterSpacing: -1,
  },
  changeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  scrubDateText: {
    fontSize: typography.sizes.xs,
  },
  periodSelectorWrapper: {
    marginBottom: spacing.base,
  },
  chartContainer: {
    paddingHorizontal: spacing.xs,
    marginBottom: spacing.lg,
  },
  chartLoadingContainer: {
    height: 270,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    fontSize: typography.sizes.xs,
    marginTop: spacing.sm,
  },
  scrubHudCard: {
    marginHorizontal: spacing.base,
    padding: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    marginBottom: spacing.md,
  },
  scrubHudRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  hudItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  hudLabel: {
    fontSize: 10,
    fontWeight: typography.weights.bold,
  },
  hudVal: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.bold,
  },
  infoSection: {
    paddingHorizontal: spacing.base,
  },
  sectionTitle: {
    fontSize: typography.sizes.md,
    fontWeight: typography.weights.bold,
    marginBottom: spacing.md,
  },
  infoCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.base,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
  },
  infoCol: {
    flex: 1,
  },
  infoLabel: {
    fontSize: typography.sizes.xs,
    marginBottom: 4,
  },
  infoValue: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.bold,
  },
  divider: {
    height: 1,
    opacity: 0.6,
  },
});
