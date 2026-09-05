export type TimePeriod = '1D' | '1W' | '1M' | '3M' | '6M' | '1Y' | '5Y';

export interface ChartPoint {
  timestamp: number;
  date: string;
  price: number;
  open?: number;
  high?: number;
  low?: number;
  close?: number;
  volume?: number;
}

export interface MarketIndex {
  symbol: string;
  name: string;
  currentPrice: number;
  change: number;
  percentChange: number;
  sparkline: number[];
}

export interface StockKeyMetrics {
  open: number;
  previousClose: number;
  dayHigh: number;
  dayLow: number;
  fiftyTwoWeekHigh: number;
  fiftyTwoWeekLow: number;
  volume: string;
  marketCap: string;
}

export interface Stock {
  symbol: string;
  name: string;
  sector: string;
  currentPrice: number;
  change: number;
  percentChange: number;
  currency?: string; // '₹' or '$'
  metrics: StockKeyMetrics;
  historical: Record<TimePeriod, ChartPoint[]>;
}

export interface ComparisonSummaryItem {
  stock: Stock;
  startingPrice: number;
  currentPrice: number;
  returnPercent: number;
  color: string;
}

export type TabName = 'home' | 'search' | 'compare' | 'watchlist' | 'ai';

export type RootScreen = 'MainTabs' | 'StockDetails';

export type LiveDataStatus = 'LIVE' | 'MARKET CLOSED' | 'DEMO DATA' | 'UNAVAILABLE';

export interface SingleStockMarketData {
  symbol: string;
  companyName: string;
  ltp: number;
  change: number;
  changePercent: number;
  open?: number;
  high?: number;
  low?: number;
  previousClose?: number;
  dataStatus: LiveDataStatus;
  metrics?: Record<string, string | number>;
  historicalReturns?: Record<string, number>;
}

export interface MultiStockComparisonMarketData {
  stocks: Array<{
    symbol: string;
    companyName: string;
    ltp: number;
    change?: number;
    changePercent: number;
    dataStatus: LiveDataStatus;
    fiftyTwoWeekHigh?: number;
    fiftyTwoWeekLow?: number;
  }>;
}

export type AIMarketDataPayload = SingleStockMarketData | MultiStockComparisonMarketData | null;

export interface AIMessage {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  timestamp: number;
  marketData?: AIMarketDataPayload;
  isError?: boolean;
}

// Finnhub API Types
export interface FinnhubQuote {
  c: number;  // Current price
  d: number;  // Change
  dp: number; // Percent change
  h: number;  // High price of the day
  l: number;  // Low price of the day
  o: number;  // Open price of the day
  pc: number; // Previous close price
  t: number;  // Timestamp
}

export interface FinnhubCandleResponse {
  c: number[]; // Close prices
  h: number[]; // High prices
  l: number[]; // Low prices
  o: number[]; // Open prices
  s: string;   // Status ('ok' or 'no_data')
  t: number[]; // Timestamps
  v: number[]; // Volumes
}

export interface FinnhubCompanyProfile {
  country?: string;
  currency?: string;
  exchange?: string;
  finnhubIndustry?: string;
  logo?: string;
  marketCapitalization?: number;
  name?: string;
  ticker?: string;
  weburl?: string;
}

export interface FinnhubSearchResultItem {
  description: string;
  displaySymbol: string;
  symbol: string;
  type: string;
}
