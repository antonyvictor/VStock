import { useState, useEffect, useCallback } from 'react';
import { fyersApi } from '../services/fyersApi';
import { fyersAuth } from '../services/fyersAuth';
import { TimePeriod, ChartPoint } from '../types';
import { getStockBySymbol } from '../data/mockStocks';

export function useHistoricalData(symbol: string, period: TimePeriod) {
  const [data, setData] = useState<ChartPoint[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchHistory = useCallback(async () => {
    if (!symbol) return;
    setLoading(true);
    setError(null);

    const isAuth = await fyersAuth.isAuthenticated();

    if (!isAuth) {
      const mock = getStockBySymbol(symbol);
      const points = mock?.historical?.[period] || [];
      setData(points);
      setLoading(false);
      return;
    }

    try {
      const candles = await fyersApi.getHistoricalCandles(symbol, period);
      if (candles && candles.length > 0) {
        setData(candles);
      } else {
        // Graceful fallback to mock points if candles are unavailable for symbol/range
        const mock = getStockBySymbol(symbol);
        const points = mock?.historical?.[period] || [];
        setData(points);
      }
    } catch (err: any) {
      setError(err.message || 'Unable to load historical data.');
      const mock = getStockBySymbol(symbol);
      const points = mock?.historical?.[period] || [];
      setData(points);
    } finally {
      setLoading(false);
    }
  }, [symbol, period]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  return { data, loading, error, refetch: fetchHistory };
}
