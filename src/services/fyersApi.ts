import { FYERS_CONFIG, toFyersSymbol } from '../config/fyersConfig';
import { fyersAuth } from './fyersAuth';
import {
  FyersQuoteItem,
  FyersQuotesResponse,
  FyersHistoryResponse,
  StockSearchResult,
} from '../types/fyers';
import { TimePeriod, ChartPoint } from '../types';

const REQUEST_TIMEOUT_MS = 10000;

async function fetchWithTimeout(url: string, options: RequestInit = {}): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    return res;
  } finally {
    clearTimeout(timeoutId);
  }
}

// Format range dates for historical candles (YYYY-MM-DD)
function getHistoryDateRange(period: TimePeriod): {
  from: string;
  to: string;
  resolution: string;
} {
  const now = new Date();
  const toStr = now.toISOString().split('T')[0];
  const fromDate = new Date(now);

  let resolution = 'D';

  switch (period) {
    case '1D':
      fromDate.setDate(fromDate.getDate() - 1);
      resolution = '5'; // 5-minute candles for intraday
      break;
    case '1W':
      fromDate.setDate(fromDate.getDate() - 7);
      resolution = '15';
      break;
    case '1M':
      fromDate.setMonth(fromDate.getMonth() - 1);
      resolution = 'D';
      break;
    case '3M':
      fromDate.setMonth(fromDate.getMonth() - 3);
      resolution = 'D';
      break;
    case '6M':
      fromDate.setMonth(fromDate.getMonth() - 6);
      resolution = 'D';
      break;
    case '1Y':
      fromDate.setFullYear(fromDate.getFullYear() - 1);
      resolution = 'D';
      break;
    case '5Y':
      fromDate.setFullYear(fromDate.getFullYear() - 5);
      resolution = 'W';
      break;
  }

  const fromStr = fromDate.toISOString().split('T')[0];
  return { from: fromStr, to: toStr, resolution };
}

// Formats candle timestamp into readable date label based on timeframe
function formatCandleDate(timestampMs: number, period: TimePeriod): string {
  const d = new Date(timestampMs);
  if (period === '1D') {
    return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false });
  }
  if (period === '1W' || period === '1M') {
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  }
  if (period === '3M' || period === '6M') {
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  }
  return d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
}

export const fyersApi = {
  /**
   * Fetches real-time quotes for one or multiple FYERS symbols.
   * Calls GET https://api-t1.fyers.in/data/quotes?symbols=...
   */
  async getQuotes(symbols: string[]): Promise<Record<string, FyersQuoteItem>> {
    if (!symbols || symbols.length === 0) return {};

    const authHeader = await fyersAuth.getAuthHeader();
    if (!authHeader) {
      return {};
    }

    const formattedSymbols = symbols.map(toFyersSymbol);
    const url = `${FYERS_CONFIG.DATA_URL}/quotes?symbols=${encodeURIComponent(formattedSymbols.join(','))}`;

    try {
      const response = await fetchWithTimeout(url, {
        method: 'GET',
        headers: {
          Authorization: authHeader,
          version: FYERS_CONFIG.VERSION,
        },
      });

      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          // Token expired or invalid
          await fyersAuth.clearAccessToken();
        }
        return {};
      }

      const data: FyersQuotesResponse = await response.json();
      if (data.s === 'ok' && Array.isArray(data.d)) {
        const map: Record<string, FyersQuoteItem> = {};
        data.d.forEach((item) => {
          if (item && item.n) {
            map[item.n.toUpperCase()] = item;
          }
        });
        return map;
      }
      return {};
    } catch (error) {
      return {};
    }
  },

  /**
   * Fetches historical candle data for a symbol and maps it to ChartPoint[].
   * Calls GET https://api-t1.fyers.in/data/history?...
   */
  async getHistoricalCandles(
    symbol: string,
    period: TimePeriod
  ): Promise<ChartPoint[]> {
    const authHeader = await fyersAuth.getAuthHeader();
    if (!authHeader) {
      return [];
    }

    const fyersSym = toFyersSymbol(symbol);
    const { from, to, resolution } = getHistoryDateRange(period);

    const queryParams = new URLSearchParams({
      symbol: fyersSym,
      resolution,
      date_format: '1',
      range_from: from,
      range_to: to,
      cont_flag: '1',
    });

    const url = `${FYERS_CONFIG.DATA_URL}/history?${queryParams.toString()}`;

    try {
      const response = await fetchWithTimeout(url, {
        method: 'GET',
        headers: {
          Authorization: authHeader,
          version: FYERS_CONFIG.VERSION,
        },
      });

      if (!response.ok) {
        return [];
      }

      const data: FyersHistoryResponse = await response.json();
      if (data.s === 'ok' && Array.isArray(data.candles) && data.candles.length > 0) {
        return data.candles.map((candle) => {
          const timestampMs = candle[0] * 1000;
          return {
            timestamp: timestampMs,
            date: formatCandleDate(timestampMs, period),
            price: Math.round(candle[4] * 100) / 100, // Close price
            open: candle[1],
            high: candle[2],
            low: candle[3],
            close: candle[4],
            volume: candle[5],
          };
        });
      }
      return [];
    } catch {
      return [];
    }
  },

  /**
   * Search supported Indian stocks (debounced search client)
   */
  async searchIndianStocks(query: string): Promise<StockSearchResult[]> {
    const q = query.trim().toUpperCase();
    if (!q) return [];

    const indianDirectory: StockSearchResult[] = [
      { symbol: 'TCS', fyersSymbol: 'NSE:TCS-EQ', name: 'Tata Consultancy Services', exchange: 'NSE', sector: 'Information Technology' },
      { symbol: 'INFY', fyersSymbol: 'NSE:INFY-EQ', name: 'Infosys Limited', exchange: 'NSE', sector: 'Information Technology' },
      { symbol: 'RELIANCE', fyersSymbol: 'NSE:RELIANCE-EQ', name: 'Reliance Industries', exchange: 'NSE', sector: 'Energy & Petrochemicals' },
      { symbol: 'HDFCBANK', fyersSymbol: 'NSE:HDFCBANK-EQ', name: 'HDFC Bank Limited', exchange: 'NSE', sector: 'Banking & Financials' },
      { symbol: 'ICICIBANK', fyersSymbol: 'NSE:ICICIBANK-EQ', name: 'ICICI Bank Limited', exchange: 'NSE', sector: 'Banking & Financials' },
      { symbol: 'SBIN', fyersSymbol: 'NSE:SBIN-EQ', name: 'State Bank of India', exchange: 'NSE', sector: 'Public Sector Banking' },
      { symbol: 'BHARTIARTL', fyersSymbol: 'NSE:BHARTIARTL-EQ', name: 'Bharti Airtel Limited', exchange: 'NSE', sector: 'Telecommunications' },
      { symbol: 'ITC', fyersSymbol: 'NSE:ITC-EQ', name: 'ITC Limited', exchange: 'NSE', sector: 'Consumer Goods & FMCG' },
      { symbol: 'LT', fyersSymbol: 'NSE:LT-EQ', name: 'Larsen & Toubro', exchange: 'NSE', sector: 'Infrastructure & Engineering' },
      { symbol: 'TATAMOTORS', fyersSymbol: 'NSE:TATAMOTORS-EQ', name: 'Tata Motors Limited', exchange: 'NSE', sector: 'Automotive' },
      { symbol: 'HINDUNILVR', fyersSymbol: 'NSE:HINDUNILVR-EQ', name: 'Hindustan Unilever', exchange: 'NSE', sector: 'FMCG' },
      { symbol: 'KOTAKBANK', fyersSymbol: 'NSE:KOTAKBANK-EQ', name: 'Kotak Mahindra Bank', exchange: 'NSE', sector: 'Banking' },
      { symbol: 'AXISBANK', fyersSymbol: 'NSE:AXISBANK-EQ', name: 'Axis Bank Limited', exchange: 'NSE', sector: 'Banking' },
      { symbol: 'WIPRO', fyersSymbol: 'NSE:WIPRO-EQ', name: 'Wipro Limited', exchange: 'NSE', sector: 'Information Technology' },
      { symbol: 'MARUTI', fyersSymbol: 'NSE:MARUTI-EQ', name: 'Maruti Suzuki India', exchange: 'NSE', sector: 'Automotive' },
      { symbol: 'SUNPHARMA', fyersSymbol: 'NSE:SUNPHARMA-EQ', name: 'Sun Pharmaceutical', exchange: 'NSE', sector: 'Healthcare & Pharma' },
      { symbol: 'NIFTY 50', fyersSymbol: 'NSE:NIFTY50-INDEX', name: 'NIFTY 50 Index', exchange: 'NSE', sector: 'Index' },
      { symbol: 'SENSEX', fyersSymbol: 'BSE:SENSEX-INDEX', name: 'SENSEX Index', exchange: 'BSE', sector: 'Index' },
    ];

    return indianDirectory.filter(
      (item) =>
        item.symbol.toUpperCase().includes(q) ||
        item.name.toUpperCase().includes(q) ||
        item.fyersSymbol.toUpperCase().includes(q)
    );
  },
};
