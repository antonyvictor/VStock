import { useState, useEffect, useCallback } from 'react';
import { fyersApi } from '../services/fyersApi';
import { fyersAuth } from '../services/fyersAuth';
import { toFyersSymbol } from '../config/fyersConfig';
import { FyersQuoteItem } from '../types/fyers';
import { Stock } from '../types';
import { getStockBySymbol } from '../data/mockStocks';

export function useStockQuote(symbol: string) {
  const [quote, setQuote] = useState<FyersQuoteItem | null>(null);
  const [fallbackStock, setFallbackStock] = useState<Stock | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchQuote = useCallback(async () => {
    if (!symbol) return;
    setLoading(true);
    setError(null);

    const fyersSym = toFyersSymbol(symbol);
    const isAuth = await fyersAuth.isAuthenticated();

    if (!isAuth) {
      // Use fallback mock stock
      const mock = getStockBySymbol(symbol);
      setFallbackStock(mock || null);
      setLoading(false);
      return;
    }

    try {
      const quotesMap = await fyersApi.getQuotes([fyersSym]);
      const res = quotesMap[fyersSym.toUpperCase()];
      if (res) {
        setQuote(res);
      } else {
        const mock = getStockBySymbol(symbol);
        setFallbackStock(mock || null);
      }
    } catch (err: any) {
      setError(err.message || 'Unable to load market data.');
      const mock = getStockBySymbol(symbol);
      setFallbackStock(mock || null);
    } finally {
      setLoading(false);
    }
  }, [symbol]);

  useEffect(() => {
    fetchQuote();
  }, [fetchQuote]);

  return { quote, fallbackStock, loading, error, refetch: fetchQuote };
}
