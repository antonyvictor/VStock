import { useState, useEffect, useCallback } from 'react';
import { storage, STORAGE_KEYS } from '../services/storage';
import { fyersWebSocket } from '../services/fyersWebSocket';

const DEFAULT_WATCHLIST = ['TCS', 'RELIANCE', 'INFY', 'HDFCBANK'];

export function useWatchlist() {
  const [watchlist, setWatchlist] = useState<string[]>(DEFAULT_WATCHLIST);
  const [isLoaded, setIsLoaded] = useState<boolean>(false);

  // Restore watchlist from AsyncStorage on mount
  useEffect(() => {
    let mounted = true;
    storage.getJSON<string[]>(STORAGE_KEYS.WATCHLIST, DEFAULT_WATCHLIST).then((saved) => {
      if (mounted && Array.isArray(saved) && saved.length > 0) {
        setWatchlist(saved);
        setIsLoaded(true);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Save watchlist whenever it changes after initial load
  const saveWatchlist = useCallback(async (list: string[]) => {
    setWatchlist(list);
    await storage.setJSON(STORAGE_KEYS.WATCHLIST, list);
  }, []);

  const toggleWatchlist = useCallback(
    (symbol: string) => {
      const upper = symbol.toUpperCase();
      setWatchlist((prev) => {
        const next = prev.includes(upper) ? prev.filter((s) => s !== upper) : [...prev, upper];
        storage.setJSON(STORAGE_KEYS.WATCHLIST, next);
        return next;
      });
    },
    []
  );

  const isWatchlisted = useCallback(
    (symbol: string) => watchlist.includes(symbol.toUpperCase()),
    [watchlist]
  );

  // Auto-subscribe watchlist stocks to live WebSocket updates
  useEffect(() => {
    const unsubscribes = watchlist.map((sym) =>
      fyersWebSocket.subscribeSymbol(sym, () => {
        // Handled via live WebSocket price listeners
      })
    );

    return () => {
      unsubscribes.forEach((unsub) => unsub());
    };
  }, [watchlist]);

  return {
    watchlist,
    toggleWatchlist,
    isWatchlisted,
    saveWatchlist,
    isLoaded,
  };
}
