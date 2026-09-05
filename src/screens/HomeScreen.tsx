import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  StyleSheet,
} from 'react-native';
import { useAppInsets } from '../hooks/useAppInsets';
import {
  indianStocks,
  getStockBySymbol,
  mockMarketIndices,
} from '../data/mockStocks';
import { MarketIndexCard } from '../components/MarketIndexCard';
import { StockCard } from '../components/StockCard';
import { StockListItem } from '../components/StockListItem';
import { CandlestickLoader } from '../components/CandlestickLoader';
import { SearchIcon } from '../components/Icons';
import { FyersAuthModal } from '../components/FyersAuthModal';
import { ProfileModal } from '../components/ProfileModal';
import { UserAvatar } from '../components/UserAvatar';
import { MarketMarquee, MarketMarqueeItem } from '../components/MarketMarquee';
import { colors, darkColors } from '../theme/colors';
import { typography, radius, spacing } from '../theme';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { useProfile } from '../hooks/useProfile';
import { useNavigation } from '../navigation/NavigationContext';
import { MarketIndex } from '../types';
import { fyersApi } from '../services/fyersApi';

export const HomeScreen: React.FC = () => {
  const { headerPaddingTop } = useAppInsets();
  const {
    isDarkMode,
    toggleDarkMode,
    isFyersConnected,
    fyersQuotes,
    refreshFyersQuotes,
    marketStatus,
    wsStatus,
    getEffectiveStock,
  } = useApp();
  const { profile, user } = useProfile();
  const { switchTab, navigateToStock } = useNavigation();
  const theme = isDarkMode ? darkColors : colors;

  const [refreshing, setRefreshing] = useState(false);
  const [isAuthModalVisible, setIsAuthModalVisible] = useState(false);
  const [isProfileModalVisible, setIsProfileModalVisible] = useState(false);
  const [niftyHistory, setNiftyHistory] = useState<number[]>([]);
  const [sensexHistory, setSensexHistory] = useState<number[]>([]);

  // Fetch real intraday 1D candle points from FYERS API for NIFTY & SENSEX
  const fetchIndexHistory = useCallback(async () => {
    if (!isFyersConnected) return;
    try {
      const [niftyCandles, sensexCandles] = await Promise.all([
        fyersApi.getHistoricalCandles('NSE:NIFTY50-INDEX', '1D'),
        fyersApi.getHistoricalCandles('BSE:SENSEX-INDEX', '1D'),
      ]);

      if (niftyCandles && niftyCandles.length > 0) {
        setNiftyHistory(niftyCandles.map((c) => c.price));
      }
      if (sensexCandles && sensexCandles.length > 0) {
        setSensexHistory(sensexCandles.map((c) => c.price));
      }
    } catch {
      // Keep existing history or fallback
    }
  }, [isFyersConnected]);

  useEffect(() => {
    fetchIndexHistory();
  }, [fetchIndexHistory]);

  const onRefresh = async () => {
    setRefreshing(true);
    const startTime = Date.now();
    try {
      await Promise.all([refreshFyersQuotes(), fetchIndexHistory()]);
    } catch {
      // Safe fallback
    }
    const elapsed = Date.now() - startTime;
    const remainingTime = Math.max(0, 1500 - elapsed);
    setTimeout(() => {
      setRefreshing(false);
    }, remainingTime);
  };

  // Dynamic greeting based on Indian standard time
  const getTimeGreeting = () => {
    const hours = new Date().getHours();
    return hours < 12 ? 'Good Morning 👋' : hours < 17 ? 'Good Afternoon 👋' : 'Good Evening 👋';
  };

  // Dynamic user display name
  const userDisplayName = useMemo(() => {
    const names = [profile?.first_name, profile?.last_name].filter(Boolean).join(' ');
    if (names.trim().length > 0) return names.trim();
    if (profile?.email) return profile.email.split('@')[0];
    if (user?.email) return user.email.split('@')[0];
    return 'Trader';
  }, [profile, user]);

  // Top 5 Indian benchmark markets for continuous ticker
  const top5Markets: MarketMarqueeItem[] = useMemo(() => {
    const symbolMap: Record<string, string> = {
      'NIFTY 50': 'NSE:NIFTY50-INDEX',
      'SENSEX': 'BSE:SENSEX-INDEX',
      'BANK NIFTY': 'NSE:NIFTYBANK-INDEX',
      'NIFTY IT': 'NSE:NIFTYIT-INDEX',
      'NIFTY MIDCAP': 'NSE:NIFTYMIDCAP50-INDEX',
    };

    return mockMarketIndices.slice(0, 5).map((idx) => {
      const fyersSym = symbolMap[idx.symbol];
      const quote = fyersSym ? fyersQuotes[fyersSym]?.v : undefined;

      const currentPrice = quote?.lp ?? idx.currentPrice;
      const change = quote?.ch ?? idx.change;
      const percentChange = quote?.chp ?? idx.percentChange;

      return {
        symbol: idx.symbol,
        name: idx.name,
        currentPrice,
        change,
        percentChange,
      };
    });
  }, [fyersQuotes]);

  // Live indices from FYERS quotes & API history, or baseline fallback
  const indices: MarketIndex[] = useMemo(() => {
    const niftyQuote = fyersQuotes['NSE:NIFTY50-INDEX']?.v;
    const sensexQuote = fyersQuotes['BSE:SENSEX-INDEX']?.v;

    const niftySparkline = niftyHistory.length > 0
      ? [...niftyHistory, ...(niftyQuote ? [niftyQuote.lp] : [])]
      : [
        24980, 24995, 24975, 25010, 25035, 25015, 25045, 25030,
        25065, 25045, 25080, 25060, 25095, 25075, 25110, 25090,
        25125, 25105, 25135, 25115, 25128, niftyQuote ? niftyQuote.lp : 25120.45,
      ];

    const sensexSparkline = sensexHistory.length > 0
      ? [...sensexHistory, ...(sensexQuote ? [sensexQuote.lp] : [])]
      : [
        82050, 82090, 82040, 82140, 82180, 82130, 82220, 82190,
        82280, 82245, 82340, 82305, 82390, 82355, 82420, 82385,
        82450, 82415, 82470, 82435, 82460, sensexQuote ? sensexQuote.lp : 82450.20,
      ];

    return [
      {
        symbol: 'NIFTY 50',
        name: 'National Stock Exchange of India',
        currentPrice: niftyQuote ? niftyQuote.lp : 25120.45,
        change: niftyQuote ? niftyQuote.ch : 124.35,
        percentChange: niftyQuote ? niftyQuote.chp : 0.50,
        sparkline: niftySparkline,
      },
      {
        symbol: 'SENSEX',
        name: 'Bombay Stock Exchange',
        currentPrice: sensexQuote ? sensexQuote.lp : 82450.20,
        change: sensexQuote ? sensexQuote.ch : 380.25,
        percentChange: sensexQuote ? sensexQuote.chp : 0.46,
        sparkline: sensexSparkline,
      },
    ];
  }, [fyersQuotes, niftyHistory, sensexHistory]);

  // Popular Indian stocks with live FYERS prices
  const popularIndianList = useMemo(() => {
    return [
      getStockBySymbol('TCS')!,
      getStockBySymbol('RELIANCE')!,
      getStockBySymbol('INFY')!,
      getStockBySymbol('HDFCBANK')!,
      getStockBySymbol('ICICIBANK')!,
      getStockBySymbol('SBIN')!,
    ]
      .filter(Boolean)
      .map(getEffectiveStock);
  }, [getEffectiveStock]);

  // Dynamically sorted Gainers and Losers across Indian equities
  const effectiveStocks = useMemo(() => {
    return indianStocks.map(getEffectiveStock);
  }, [getEffectiveStock]);

  const liveGainers = useMemo(() => {
    return [...effectiveStocks]
      .filter((s) => s.percentChange > 0)
      .sort((a, b) => b.percentChange - a.percentChange)
      .slice(0, 4);
  }, [effectiveStocks]);

  const liveLosers = useMemo(() => {
    return [...effectiveStocks]
      .filter((s) => s.percentChange < 0)
      .sort((a, b) => a.percentChange - b.percentChange)
      .slice(0, 4);
  }, [effectiveStocks]);

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      {/* Fixed Header with Solid White Status Bar Background */}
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
        <View style={styles.headerRow}>
          <View style={styles.headerLeft}>
            <Text style={[styles.greeting, { color: theme.textSecondary }]}>
              {getTimeGreeting()}
            </Text>
            <Text style={[styles.userName, { color: theme.textPrimary }]} numberOfLines={1}>
              {userDisplayName}
            </Text>
            <View style={styles.subRow}>
              <Text style={[styles.subtitle, { color: theme.textMuted }]}>
                Track the market simply
              </Text>
              <TouchableOpacity
                style={[
                  styles.liveBadge,
                  {
                    backgroundColor: isFyersConnected ? theme.positiveBg : theme.surfaceSubtle,
                    borderColor: isFyersConnected ? theme.positiveBorder : theme.border,
                  },
                ]}
                onPress={() => setIsAuthModalVisible(true)}
                activeOpacity={0.7}
              >
                <View
                  style={[
                    styles.liveDot,
                    { backgroundColor: isFyersConnected ? theme.positive : theme.textMuted },
                  ]}
                />
                <Text
                  style={[
                    styles.liveBadgeText,
                    { color: isFyersConnected ? theme.positive : theme.textMuted },
                  ]}
                >
                  {isFyersConnected ? (wsStatus === 'CONNECTED' ? 'LIVE' : '🟢 FYERS LIVE') : 'DEMO DATA'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.headerActions}>
            {/* FYERS Connect Settings */}
            <TouchableOpacity
              style={[
                styles.iconButton,
                {
                  backgroundColor: isFyersConnected ? theme.positiveBg : theme.surfaceSubtle,
                  borderColor: isFyersConnected ? theme.positiveBorder : theme.border,
                },
              ]}
              onPress={() => setIsAuthModalVisible(true)}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel="FYERS API settings"
            >
              <Text style={{ fontSize: 16 }}>🔑</Text>
            </TouchableOpacity>

            {/* Supabase User Profile / Account */}
            <TouchableOpacity
              style={[
                styles.iconButton,
                {
                  backgroundColor: theme.surfaceSubtle,
                  borderColor: theme.border,
                  padding: 0,
                  overflow: 'hidden',
                },
              ]}
              onPress={() => setIsProfileModalVisible(true)}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel="User profile and account settings"
            >
              <UserAvatar
                avatarUrl={profile?.avatar_url}
                firstName={profile?.first_name}
                lastName={profile?.last_name}
                size={34}
                fontSize={12}
              />
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            progressViewOffset={-9999}
            colors={['transparent']}
            progressBackgroundColor="transparent"
            tintColor="transparent"
          />
        }
      >
        {/* Live Candlestick Refresh Loader */}
        {refreshing && (
          <View
            style={[
              styles.refreshLoaderContainer,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
              },
            ]}
          >
            <CandlestickLoader
              size="medium"
              color={theme.textPrimary}
              loadingText="Updating Market Data"
              textColor={theme.textSecondary}
            />
          </View>
        )}

        {/* Market Marquee / Top 5 Ticker directly below Welcome Bar */}
        <MarketMarquee
          markets={top5Markets}
          isLoading={refreshing}
          isMarketOpen={marketStatus.isOpen}
          onSelectMarket={(symbol) => navigateToStock(symbol)}
        />

        {/* Market Status Notice when closed */}
        {!marketStatus.isOpen && (
          <View
            style={[
              styles.marketStatusBanner,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
              },
            ]}
          >
            <Text style={{ fontSize: 16, marginRight: spacing.sm }}>🌙</Text>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Text style={[styles.marketStatusTitle, { color: theme.textPrimary }]}>
                  MARKET CLOSED
                </Text>
                <View style={[styles.closedPill, { backgroundColor: theme.surfaceSubtle }]}>
                  <Text style={[styles.closedPillText, { color: theme.textMuted }]}>
                    NSE / BSE
                  </Text>
                </View>
              </View>
              <Text style={[styles.marketStatusSub, { color: theme.textMuted }]}>
                {marketStatus.nextEvent}
              </Text>
            </View>
          </View>
        )}

        {/* Market Indices Section (NIFTY 50 & SENSEX) */}
        <View style={styles.section}>
          <View style={styles.indicesRow}>
            {indices.map((idx, i) => (
              <React.Fragment key={idx.symbol}>
                <MarketIndexCard index={idx} />
                {i === 0 && <View style={{ width: spacing.md }} />}
              </React.Fragment>
            ))}
          </View>
        </View>

        {/* Popular Indian Stocks */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
              Popular Stocks
            </Text>
            <TouchableOpacity onPress={() => switchTab('search')} activeOpacity={0.7}>
              <Text style={[styles.seeAllText, { color: theme.accent }]}>See all</Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.popularScroll}
          >
            {popularIndianList.map((stock) => (
              <StockCard key={stock.symbol} stock={stock} width={180} />
            ))}
          </ScrollView>
        </View>

        {/* Top Gainers */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View style={styles.gainersTitleRow}>
              <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
                Top Gainers
              </Text>
              <View style={[styles.tagPill, { backgroundColor: theme.positiveBg }]}>
                <Text style={[styles.tagText, { color: theme.positive }]}>NSE</Text>
              </View>
            </View>
          </View>

          <View
            style={[
              styles.cardGroup,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
              },
            ]}
          >
            {liveGainers.map((stock, idx) => (
              <StockListItem
                key={stock.symbol}
                stock={stock}
                showStar={true}
                borderBottom={idx !== liveGainers.length - 1}
              />
            ))}
          </View>
        </View>

        {/* Top Losers */}
        <View style={[styles.section, { marginBottom: spacing.xl }]}>
          <View style={styles.sectionHeader}>
            <View style={styles.gainersTitleRow}>
              <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
                Top Losers
              </Text>
              <View style={[styles.tagPill, { backgroundColor: theme.negativeBg }]}>
                <Text style={[styles.tagText, { color: theme.negative }]}>NSE</Text>
              </View>
            </View>
          </View>

          <View
            style={[
              styles.cardGroup,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
              },
            ]}
          >
            {liveLosers.map((stock, idx) => (
              <StockListItem
                key={stock.symbol}
                stock={stock}
                showStar={true}
                borderBottom={idx !== liveLosers.length - 1}
              />
            ))}
          </View>
        </View>
      </ScrollView>

      {/* FYERS Auth Modal */}
      <FyersAuthModal
        visible={isAuthModalVisible}
        onClose={() => setIsAuthModalVisible(false)}
      />

      {/* Supabase Profile & Account Modal */}
      <ProfileModal
        visible={isProfileModalVisible}
        onClose={() => setIsProfileModalVisible(false)}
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
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
  },
  scrollContent: {
    paddingHorizontal: spacing.base,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxl,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  greeting: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.semibold,
    letterSpacing: 0.2,
  },
  userName: {
    fontSize: typography.sizes.xl,
    fontWeight: typography.weights.heavy,
    letterSpacing: -0.5,
    marginTop: 1,
    marginBottom: 1,
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
    gap: 8,
  },
  subtitle: {
    fontSize: typography.sizes.sm,
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 4,
  },
  liveBadgeText: {
    fontSize: 9,
    fontWeight: typography.weights.bold,
    letterSpacing: 0.5,
  },
  headerLeft: {
    flex: 1,
    marginRight: spacing.xs,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
  },
  iconButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 6,
  },
  marketStatusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    marginBottom: spacing.md,
  },
  marketStatusTitle: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.heavy,
    letterSpacing: 0.5,
  },
  closedPill: {
    marginLeft: spacing.sm,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: radius.full,
  },
  closedPillText: {
    fontSize: 8,
    fontWeight: typography.weights.bold,
  },
  marketStatusSub: {
    fontSize: 11,
    marginTop: 2,
  },
  section: {
    marginBottom: spacing.lg,
  },
  indicesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  sectionTitle: {
    fontSize: typography.sizes.md,
    fontWeight: typography.weights.bold,
  },
  gainersTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  tagPill: {
    marginLeft: spacing.sm,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.sm,
  },
  tagText: {
    fontSize: 10,
    fontWeight: '700',
  },
  seeAllText: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.semibold,
  },
  popularScroll: {
    paddingRight: spacing.base,
  },
  cardGroup: {
    borderRadius: radius.lg,
    borderWidth: 1,
    overflow: 'hidden',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
  },
  refreshLoaderContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.base,
    borderRadius: radius.lg,
    borderWidth: 1,
    marginBottom: spacing.md,
  },
});
