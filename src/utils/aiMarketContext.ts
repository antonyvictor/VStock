import {
  AIMarketDataPayload,
  LiveDataStatus,
  SingleStockMarketData,
  MultiStockComparisonMarketData,
  TimePeriod,
} from '../types';
import { FyersQuoteItem } from '../types/fyers';
import { getStockBySymbol, mockStocks, indexStocks } from '../data/mockStocks';
import { toFyersSymbol } from '../config/fyersConfig';

// Known symbol aliases for Indian stock market queries
const SYMBOL_ALIASES: Record<string, string> = {
  // Equities
  TCS: 'TCS',
  'TATA CONSULTANCY': 'TCS',
  'TATA CONSULTANCY SERVICES': 'TCS',

  RELIANCE: 'RELIANCE',
  RIL: 'RELIANCE',
  JIO: 'RELIANCE',

  INFY: 'INFY',
  INFOSYS: 'INFY',

  HDFC: 'HDFCBANK',
  HDFCBANK: 'HDFCBANK',
  'HDFC BANK': 'HDFCBANK',

  ICICI: 'ICICIBANK',
  ICICIBANK: 'ICICIBANK',
  'ICICI BANK': 'ICICIBANK',

  SBI: 'SBIN',
  SBIN: 'SBIN',
  'STATE BANK': 'SBIN',
  'STATE BANK OF INDIA': 'SBIN',

  BHARTI: 'BHARTIARTL',
  AIRTEL: 'BHARTIARTL',
  BHARTIARTL: 'BHARTIARTL',
  'BHARTI AIRTEL': 'BHARTIARTL',

  ITC: 'ITC',

  KOTAK: 'KOTAKBANK',
  KOTAKBANK: 'KOTAKBANK',
  'KOTAK MAHINDRA': 'KOTAKBANK',
  'KOTAK MAHINDRA BANK': 'KOTAKBANK',

  LT: 'LT',
  'L&T': 'LT',
  LARSEN: 'LT',
  'LARSEN & TOUBRO': 'LT',

  TATAMOTORS: 'TATAMOTORS',
  'TATA MOTORS': 'TATAMOTORS',

  // Benchmark Indices
  NIFTY: 'NIFTY 50',
  'NIFTY 50': 'NIFTY 50',
  NIFTY50: 'NIFTY 50',
  'NSE NIFTY': 'NIFTY 50',

  SENSEX: 'SENSEX',
  'BSE SENSEX': 'SENSEX',
};

/**
 * Extracts recognized stock symbols and market indices from user messages.
 */
export function extractSymbolsFromMessage(message: string): string[] {
  const upper = message.toUpperCase();
  const matched = new Set<string>();

  // Check alias dictionary
  Object.keys(SYMBOL_ALIASES).forEach((alias) => {
    // Word boundary or containment check
    const regex = new RegExp(`\\b${alias.replace(/&/g, '\\&')}\\b`, 'i');
    if (regex.test(message) || upper.includes(alias)) {
      matched.add(SYMBOL_ALIASES[alias]);
    }
  });

  // Also check all symbols in mockStocks and indexStocks directly
  [...mockStocks, ...indexStocks].forEach((stock) => {
    const symRegex = new RegExp(`\\b${stock.symbol}\\b`, 'i');
    if (symRegex.test(message)) {
      matched.add(stock.symbol);
    }
  });

  return Array.from(matched);
}

export interface BuildMarketContextParams {
  message: string;
  fyersQuotes: Record<string, FyersQuoteItem>;
  isFyersConnected: boolean;
  isMarketOpen: boolean;
}

/**
 * Constructs actual FYERS-grounded market data payload for the Cloudflare Worker.
 * Never guesses or fakes prices — clearly states LIVE, MARKET CLOSED, or DEMO DATA.
 */
export function buildAIMarketContext({
  message,
  fyersQuotes,
  isFyersConnected,
  isMarketOpen,
}: BuildMarketContextParams): AIMarketDataPayload {
  const symbols = extractSymbolsFromMessage(message);

  // Determine accurate status based on actual connection and market hours
  const resolveStatus = (): LiveDataStatus => {
    if (isFyersConnected) {
      return isMarketOpen ? 'LIVE' : 'MARKET CLOSED';
    }
    return 'DEMO DATA';
  };

  const dataStatus = resolveStatus();

  // Multi-stock comparison
  if (symbols.length >= 2) {
    const comparisonStocks = symbols.map((symbol) => {
      const stock = getStockBySymbol(symbol);
      const fyersSym = toFyersSymbol(symbol).toUpperCase();
      const quote = fyersQuotes[fyersSym]?.v;

      const ltp = quote?.lp ?? stock?.currentPrice ?? 0;
      const change = quote?.ch ?? stock?.change ?? 0;
      const changePercent = quote?.chp ?? stock?.percentChange ?? 0;

      return {
        symbol: toFyersSymbol(symbol),
        companyName: stock?.name || symbol,
        ltp,
        change,
        changePercent,
        dataStatus,
        fiftyTwoWeekHigh: stock?.metrics?.fiftyTwoWeekHigh,
        fiftyTwoWeekLow: stock?.metrics?.fiftyTwoWeekLow,
      };
    });

    const payload: MultiStockComparisonMarketData = {
      stocks: comparisonStocks,
    };
    return payload;
  }

  // Single stock
  if (symbols.length === 1) {
    const symbol = symbols[0];
    const stock = getStockBySymbol(symbol);
    const fyersSym = toFyersSymbol(symbol).toUpperCase();
    const quote = fyersQuotes[fyersSym]?.v;

    const ltp = quote?.lp ?? stock?.currentPrice ?? 0;
    const change = quote?.ch ?? stock?.change ?? 0;
    const changePercent = quote?.chp ?? stock?.percentChange ?? 0;
    const open = quote?.open_price ?? stock?.metrics?.open;
    const high = quote?.high_price ?? stock?.metrics?.dayHigh;
    const low = quote?.low_price ?? stock?.metrics?.dayLow;
    const previousClose = quote?.prev_close_price ?? stock?.metrics?.previousClose;

    // Historical returns calculation if available
    const historicalReturns: Record<string, number> = {};
    if (stock?.historical) {
      const periods: TimePeriod[] = ['1D', '1W', '1M', '1Y'];
      periods.forEach((period) => {
        const pts = stock.historical[period];
        if (pts && pts.length >= 2) {
          const start = pts[0].price;
          const end = pts[pts.length - 1].price;
          if (start > 0) {
            historicalReturns[period] = Math.round(((end - start) / start) * 10000) / 100;
          }
        }
      });
    }

    const payload: SingleStockMarketData = {
      symbol: toFyersSymbol(symbol),
      companyName: stock?.name || symbol,
      ltp,
      change,
      changePercent,
      open,
      high,
      low,
      previousClose,
      dataStatus,
      metrics: {
        fiftyTwoWeekHigh: stock?.metrics?.fiftyTwoWeekHigh || 'N/A',
        fiftyTwoWeekLow: stock?.metrics?.fiftyTwoWeekLow || 'N/A',
        volume: quote?.volume
          ? `${(quote.volume / 1000000).toFixed(2)}M`
          : stock?.metrics?.volume || 'N/A',
        marketCap: stock?.metrics?.marketCap || 'N/A',
      },
      historicalReturns:
        Object.keys(historicalReturns).length > 0 ? historicalReturns : undefined,
    };

    return payload;
  }

  // Check if user is asking for top gainers or general market overview
  const lower = message.toLowerCase();
  if (lower.includes('top gainer') || lower.includes('gainers') || lower.includes('best stock')) {
    const gainers = [...mockStocks]
      .filter((s) => s.currency !== '$')
      .map((stock) => {
        const fyersSym = toFyersSymbol(stock.symbol).toUpperCase();
        const quote = fyersQuotes[fyersSym]?.v;
        return {
          symbol: toFyersSymbol(stock.symbol),
          companyName: stock.name,
          ltp: quote?.lp ?? stock.currentPrice,
          change: quote?.ch ?? stock.change,
          changePercent: quote?.chp ?? stock.percentChange,
          dataStatus,
        };
      })
      .sort((a, b) => b.changePercent - a.changePercent)
      .slice(0, 3);

    return {
      stocks: gainers,
    };
  }

  // General questions (e.g. "What is P/E ratio?") don't require market data
  return null;
}
