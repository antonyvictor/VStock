import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  ReactNode,
} from 'react';
import { TimePeriod, Stock, FinnhubQuote, ChartPoint } from '../types';
import { FyersQuoteItem } from '../types/fyers';
import { fyersAuth } from '../services/fyersAuth';
import { fyersApi } from '../services/fyersApi';
import { fyersWebSocket } from '../services/fyersWebSocket';
import { storage, STORAGE_KEYS } from '../services/storage';
import {
  toFyersSymbol,
  getIndianMarketStatus,
  POPULAR_INDIAN_SYMBOLS,
  POPULAR_INDICES,
} from '../config/fyersConfig';
import { FINNHUB_CONFIG } from '../config/apiConfig';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';
import { userService } from '../services/userService';

interface AppContextType {
  // Watchlist (persisted via AsyncStorage)
  watchlist: string[];
  toggleWatchlist: (symbol: string) => void;
  isWatchlisted: (symbol: string) => boolean;

  // Recent searches
  recentSearches: string[];
  addRecentSearch: (symbol: string) => void;
  clearRecentSearches: () => void;

  // Compare selection
  comparisonStocks: string[];
  addComparisonStock: (symbol: string) => boolean;
  removeComparisonStock: (symbol: string) => void;

  // Comparison period
  comparisonPeriod: TimePeriod;
  setComparisonPeriod: (period: TimePeriod) => void;

  // Theme
  isDarkMode: boolean;
  toggleDarkMode: () => void;

  // FYERS API v3 Integration
  isFyersConnected: boolean;
  setFyersConnected: (connected: boolean) => void;
  fyersQuotes: Record<string, FyersQuoteItem>;
  refreshFyersQuotes: () => Promise<void>;
  marketStatus: {
    isOpen: boolean;
    statusText: 'Market Open' | 'Market Closed';
    nextEvent: string;
  };
  wsStatus: 'CONNECTED' | 'CONNECTING' | 'DISCONNECTED' | 'ERROR';
  isRefreshing: boolean;

  // Unified Effective Stock & Fallback helper
  getEffectiveStock: (stock: Stock) => Stock;

  // Compatibility props
  apiKey: string;
  setApiKey: (key: string) => void;
  isLiveMode: boolean;
  liveQuotes: Record<string, FinnhubQuote>;
  isRefreshingQuotes: boolean;
  fetchLiveQuoteForSymbol: (symbol: string) => Promise<FinnhubQuote | null>;
  refreshAllLiveQuotes: () => Promise<void>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const DEFAULT_INDIAN_WATCHLIST = ['TCS', 'RELIANCE', 'INFY', 'HDFCBANK'];

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [watchlist, setWatchlist] = useState<string[]>([]);
  const [recentSearches, setRecentSearches] = useState<string[]>(['TCS', 'RELIANCE', 'INFY']);
  const [comparisonStocks, setComparisonStocks] = useState<string[]>([]);
  const [comparisonPeriod, setComparisonPeriod] = useState<TimePeriod>('3M');
  const [isDarkMode, setIsDarkMode] = useState<boolean>(false);

  // FYERS State
  const [isFyersConnected, setIsFyersConnected] = useState<boolean>(false);
  const [fyersQuotes, setFyersQuotes] = useState<Record<string, FyersQuoteItem>>({});
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [wsStatus, setWsStatus] = useState<'CONNECTED' | 'CONNECTING' | 'DISCONNECTED' | 'ERROR'>('DISCONNECTED');
  const [marketStatus, setMarketStatus] = useState(getIndianMarketStatus());

  // Market status timer
  useEffect(() => {
    const timer = setInterval(() => {
      setMarketStatus(getIndianMarketStatus());
    }, 60000);
    return () => clearInterval(timer);
  }, []);

  // Restore saved theme mode preference
  useEffect(() => {
    storage.getJSON<boolean>(STORAGE_KEYS.THEME_MODE, false).then((savedDarkMode) => {
      if (typeof savedDarkMode === 'boolean') {
        setIsDarkMode(savedDarkMode);
      }
    });
  }, []);

  // Restore and Sync Watchlist & Compare data with Supabase for authenticated user
  useEffect(() => {
    let isMounted = true;

    if (user?.id) {
      const currentUserId = user.id;
      const userWatchlistKey = STORAGE_KEYS.getUserWatchlistKey(currentUserId);
      const userCompareKey = STORAGE_KEYS.getUserCompareKey(currentUserId);

      // 1. Immediately load user-specific cached data for smooth initial render
      storage.getJSON<string[]>(userWatchlistKey, []).then((cachedWatchlist) => {
        if (isMounted && Array.isArray(cachedWatchlist) && cachedWatchlist.length > 0) {
          setWatchlist(cachedWatchlist);
        }
      });

      storage.getJSON<string[]>(userCompareKey, []).then((cachedCompare) => {
        if (isMounted && Array.isArray(cachedCompare) && cachedCompare.length > 0) {
          setComparisonStocks(cachedCompare);
        }
      });

      // 2. Fetch fresh user Watchlist from Supabase (Source of Truth)
      userService.fetchWatchlist(currentUserId).then((cloudWatchlist) => {
        if (isMounted) {
          setWatchlist(cloudWatchlist);
          storage.setJSON(userWatchlistKey, cloudWatchlist);
        }
      });

      // 3. Fetch fresh user Compare list from Supabase (Source of Truth)
      userService.fetchUserCompare(currentUserId).then((cloudCompare) => {
        if (isMounted) {
          setComparisonStocks(cloudCompare);
          storage.setJSON(userCompareKey, cloudCompare);
        }
      });
    } else {
      // Unauthenticated or logged out: clear state to preserve strict user isolation
      setWatchlist([]);
      setComparisonStocks([]);
    }

    return () => {
      isMounted = false;
    };
  }, [user?.id]);

  // Check FYERS Authentication on mount with live verification
  useEffect(() => {
    fyersAuth.isAuthenticated().then(async (authed) => {
      if (authed) {
        // Verify token is genuinely valid by testing quote fetching
        const testQuotes = await fyersApi.getQuotes(['NSE:TCS-EQ']);
        if (testQuotes['NSE:TCS-EQ']?.v) {
          setIsFyersConnected(true);
          refreshFyersQuotes();
          fyersWebSocket.connect();
        } else {
          // Token is expired or unexchanged auth code
          await fyersAuth.clearAccessToken();
          setIsFyersConnected(false);
        }
      } else {
        setIsFyersConnected(false);
      }
    });

    const unsubStatus = fyersWebSocket.onStatusChange((status) => {
      setWsStatus(status);
    });

    return () => {
      unsubStatus();
    };
  }, []);

  const toggleWatchlist = useCallback(
    async (symbol: string) => {
      const upper = symbol.trim().toUpperCase();
      if (!user) {
        showToast({
          type: 'error',
          message: 'Please log in to manage your watchlist',
        });
        return;
      }

      const userWatchlistKey = STORAGE_KEYS.getUserWatchlistKey(user.id);
      const isCurrentlyIn = watchlist.includes(upper);
      const updated = isCurrentlyIn
        ? watchlist.filter((s) => s !== upper)
        : [...watchlist, upper];

      // Optimistic UI update and user-scoped cache
      setWatchlist(updated);
      storage.setJSON(userWatchlistKey, updated);

      if (isCurrentlyIn) {
        showToast({ type: 'info', message: `${upper} removed from watchlist` });
        const res = await userService.removeWatchlistSymbol(user.id, upper);
        if (!res.success) {
          // Rollback on failure
          setWatchlist(watchlist);
          storage.setJSON(userWatchlistKey, watchlist);
          showToast({
            type: 'error',
            message: res.error || 'Failed to remove from watchlist',
          });
        }
      } else {
        showToast({ type: 'success', message: `${upper} added to watchlist` });
        const res = await userService.addWatchlistSymbol(user.id, upper);
        if (!res.success) {
          // Rollback on failure
          setWatchlist(watchlist);
          storage.setJSON(userWatchlistKey, watchlist);
          showToast({
            type: 'error',
            message: res.error || 'Failed to add to watchlist',
          });
        }
      }
    },
    [user, watchlist, showToast]
  );

  const isWatchlisted = useCallback(
    (symbol: string) => watchlist.includes(symbol.trim().toUpperCase()),
    [watchlist]
  );

  const addRecentSearch = useCallback((symbol: string) => {
    const upper = symbol.toUpperCase();
    setRecentSearches((prev) => {
      const filtered = prev.filter((s) => s !== upper);
      return [upper, ...filtered].slice(0, 8);
    });
  }, []);

  const clearRecentSearches = useCallback(() => {
    setRecentSearches([]);
  }, []);

  const addComparisonStock = useCallback(
    (symbol: string): boolean => {
      const upper = symbol.trim().toUpperCase();
      if (!user) {
        showToast({
          type: 'error',
          message: 'Please log in to compare stocks',
        });
        return false;
      }
      if (comparisonStocks.includes(upper)) {
        showToast({ type: 'info', message: `${upper} is already in comparison` });
        return false;
      }
      if (comparisonStocks.length >= 5) {
        showToast({ type: 'info', message: 'Maximum 5 stocks can be compared' });
        return false;
      }

      const updated = [...comparisonStocks, upper];
      setComparisonStocks(updated);
      const userCompareKey = STORAGE_KEYS.getUserCompareKey(user.id);
      storage.setJSON(userCompareKey, updated);
      showToast({ type: 'success', message: `${upper} added to comparison` });

      userService.saveUserCompare(user.id, updated).then((res) => {
        if (!res.success) {
          console.warn('[AppContext] saveUserCompare error:', res.error);
        }
      });
      return true;
    },
    [user, comparisonStocks, showToast]
  );

  const removeComparisonStock = useCallback(
    (symbol: string) => {
      const upper = symbol.trim().toUpperCase();
      if (!user) return;
      const updated = comparisonStocks.filter((s) => s !== upper);
      setComparisonStocks(updated);
      const userCompareKey = STORAGE_KEYS.getUserCompareKey(user.id);
      storage.setJSON(userCompareKey, updated);
      showToast({ type: 'info', message: `${upper} removed from comparison` });

      userService.saveUserCompare(user.id, updated).then((res) => {
        if (!res.success) {
          console.warn('[AppContext] saveUserCompare error:', res.error);
        }
      });
    },
    [user, comparisonStocks, showToast]
  );

  const toggleDarkMode = useCallback(() => {
    setIsDarkMode((prev) => {
      const next = !prev;
      storage.setJSON(STORAGE_KEYS.THEME_MODE, next);
      return next;
    });
  }, []);

  // Refresh all FYERS Quotes (popular symbols, indices, and watchlist)
  const refreshFyersQuotes = useCallback(async () => {
    const isAuth = await fyersAuth.isAuthenticated();
    if (!isAuth) {
      setIsFyersConnected(false);
      return;
    }

    setIsRefreshing(true);
    try {
      const symbolsToFetch = Array.from(
        new Set([
          ...POPULAR_INDIAN_SYMBOLS,
          ...POPULAR_INDICES,
          ...watchlist.map(toFyersSymbol),
          ...comparisonStocks.map(toFyersSymbol),
        ])
      );

      const quotesMap = await fyersApi.getQuotes(symbolsToFetch);
      if (Object.keys(quotesMap).length > 0) {
        setFyersQuotes((prev) => ({ ...prev, ...quotesMap }));
      } else {
        const checkAuth = await fyersAuth.isAuthenticated();
        if (!checkAuth) {
          setIsFyersConnected(false);
        }
      }
    } finally {
      setIsRefreshing(false);
    }
  }, [watchlist, comparisonStocks]);

  // Periodic real-time live quotes updater (polls every 4s while connected)
  useEffect(() => {
    if (!isFyersConnected) return;

    refreshFyersQuotes();
    const interval = setInterval(() => {
      refreshFyersQuotes();
    }, 4000);

    return () => clearInterval(interval);
  }, [isFyersConnected, refreshFyersQuotes]);

  // Merge live FYERS quote into Stock object seamlessly
  const getEffectiveStock = useCallback(
    (stock: Stock): Stock => {
      const fyersSym = toFyersSymbol(stock.symbol).toUpperCase();
      const quote = fyersQuotes[fyersSym];

      if (!quote || !quote.v) {
        return stock;
      }

      const qVal = quote.v;
      const ratio = stock.currentPrice > 0 ? qVal.lp / stock.currentPrice : 1;
      const updatedHistorical: Record<TimePeriod, ChartPoint[]> = {} as any;

      if (stock.historical) {
        (Object.keys(stock.historical) as TimePeriod[]).forEach((period) => {
          const pts = stock.historical[period];
          if (pts && pts.length > 0) {
            updatedHistorical[period] = pts.map((pt, idx) => ({
              ...pt,
              price:
                idx === pts.length - 1
                  ? qVal.lp
                  : Math.round(pt.price * ratio * 100) / 100,
            }));
          }
        });
      }

      return {
        ...stock,
        currentPrice: qVal.lp,
        change: qVal.ch,
        percentChange: qVal.chp,
        currency: '₹',
        historical: Object.keys(updatedHistorical).length > 0 ? updatedHistorical : stock.historical,
        metrics: {
          ...stock.metrics,
          open: qVal.open_price || stock.metrics.open,
          previousClose: qVal.prev_close_price || stock.metrics.previousClose,
          dayHigh: qVal.high_price || stock.metrics.dayHigh,
          dayLow: qVal.low_price || stock.metrics.dayLow,
          volume: qVal.volume ? `${(qVal.volume / 1000000).toFixed(1)}M` : stock.metrics.volume,
        },
      };
    },
    [fyersQuotes]
  );

  return (
    <AppContext.Provider
      value={{
        watchlist,
        toggleWatchlist,
        isWatchlisted,
        recentSearches,
        addRecentSearch,
        clearRecentSearches,
        comparisonStocks,
        addComparisonStock,
        removeComparisonStock,
        comparisonPeriod,
        setComparisonPeriod,
        isDarkMode,
        toggleDarkMode,

        // FYERS API v3
        isFyersConnected,
        setFyersConnected: setIsFyersConnected,
        fyersQuotes,
        refreshFyersQuotes,
        marketStatus,
        wsStatus,
        isRefreshing,

        getEffectiveStock,

        // Compatibility aliases
        apiKey: FINNHUB_CONFIG.DEFAULT_API_KEY,
        setApiKey: () => {},
        isLiveMode: isFyersConnected,
        liveQuotes: {},
        isRefreshingQuotes: isRefreshing,
        fetchLiveQuoteForSymbol: async () => null,
        refreshAllLiveQuotes: refreshFyersQuotes,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextType {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
}
