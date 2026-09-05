import { useState, useEffect, useCallback } from 'react';
import { fyersApi } from '../services/fyersApi';
import { fyersAuth } from '../services/fyersAuth';
import { TimePeriod, ChartPoint } from '../types';
import { getStockBySymbol } from '../data/mockStocks';
import { ComparisonSummary, NormalizedComparisonPoint } from '../types/fyers';

export function useStockComparison(symbols: string[], period: TimePeriod) {
  const [chartData, setChartData] = useState<NormalizedComparisonPoint[]>([]);
  const [summaries, setSummaries] = useState<ComparisonSummary[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchComparison = useCallback(async () => {
    if (!symbols || symbols.length === 0) {
      setChartData([]);
      setSummaries([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    const isAuth = await fyersAuth.isAuthenticated();

    try {
      // 1. Fetch historical series for all selected stocks
      const seriesPromises = symbols.map(async (sym) => {
        let points: ChartPoint[] = [];
        if (isAuth) {
          try {
            points = await fyersApi.getHistoricalCandles(sym, period);
          } catch {
            // fallback
          }
        }
        if (!points || points.length === 0) {
          const mock = getStockBySymbol(sym);
          points = mock?.historical?.[period] || [];
        }
        return { symbol: sym, points };
      });

      const results = await Promise.all(seriesPromises);

      // Filter series that have data
      const validSeries = results.filter((r) => r.points.length > 0);
      if (validSeries.length === 0) {
        setChartData([]);
        setSummaries([]);
        setLoading(false);
        return;
      }

      // 2. Determine base starting point count & dates
      const basePoints = validSeries[0].points;
      const normalizedChart: NormalizedComparisonPoint[] = [];

      for (let i = 0; i < basePoints.length; i++) {
        const pointObj: NormalizedComparisonPoint = {
          date: basePoints[i].date,
          timestamp: basePoints[i].timestamp,
        };

        validSeries.forEach(({ symbol, points }) => {
          const startingPrice = points[0]?.price || 1;
          const currentPointPrice = points[i]?.price ?? points[points.length - 1]?.price ?? startingPrice;

          // Normalized value = (currentPrice / startingPrice) * 100
          const normalizedValue = Math.round((currentPointPrice / startingPrice) * 10000) / 100;
          pointObj[symbol] = normalizedValue;
        });

        normalizedChart.push(pointObj);
      }

      // 3. Calculate Performance Summary for each stock
      const performanceSummaries: ComparisonSummary[] = validSeries.map(({ symbol, points }) => {
        const stockObj = getStockBySymbol(symbol);
        const startingPrice = points[0]?.price || 1;
        const currentPrice = points[points.length - 1]?.price || startingPrice;

        // returnPercentage = ((currentPrice - startingPrice) / startingPrice) * 100
        const returnPercentage = Math.round(((currentPrice - startingPrice) / startingPrice) * 10000) / 100;

        return {
          symbol,
          name: stockObj?.name || symbol,
          startingPrice,
          currentPrice,
          returnPercentage,
          isBest: false,
          isWorst: false,
        };
      });

      // 4. Identify Best and Worst Performers
      if (performanceSummaries.length > 1) {
        let bestIdx = 0;
        let worstIdx = 0;

        for (let i = 1; i < performanceSummaries.length; i++) {
          if (performanceSummaries[i].returnPercentage > performanceSummaries[bestIdx].returnPercentage) {
            bestIdx = i;
          }
          if (performanceSummaries[i].returnPercentage < performanceSummaries[worstIdx].returnPercentage) {
            worstIdx = i;
          }
        }

        if (bestIdx !== worstIdx) {
          performanceSummaries[bestIdx].isBest = true;
          performanceSummaries[worstIdx].isWorst = true;
        }
      }

      setChartData(normalizedChart);
      setSummaries(performanceSummaries);
    } catch (err: any) {
      setError(err.message || 'Unable to compare selected stocks.');
    } finally {
      setLoading(false);
    }
  }, [symbols, period]);

  useEffect(() => {
    fetchComparison();
  }, [fetchComparison]);

  return { chartData, summaries, loading, error, refetch: fetchComparison };
}
