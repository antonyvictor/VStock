export interface FyersQuoteValue {
  lp: number; // Last Traded Price
  ch: number; // Price change
  chp: number; // Percentage change
  open_price: number;
  high_price: number;
  low_price: number;
  prev_close_price: number;
  volume: number;
  short_name?: string;
  description?: string;
  original_name?: string;
  symbol?: string;
  fyToken?: string;
  tt?: number; // timestamp
}

export interface FyersQuoteItem {
  n: string; // Symbol name e.g. NSE:TCS-EQ
  s: string; // Status e.g. 'ok'
  v: FyersQuoteValue;
}

export interface FyersQuotesResponse {
  s: 'ok' | 'error';
  code?: number;
  message?: string;
  d?: FyersQuoteItem[];
}

export interface FyersHistoryResponse {
  s: 'ok' | 'error';
  code?: number;
  message?: string;
  candles?: Array<[number, number, number, number, number, number]>; // [epoch, open, high, low, close, volume]
}

export interface FyersAuthResponse {
  s: 'ok' | 'error';
  code: number;
  message: string;
  access_token?: string;
}

export interface WebSocketPriceUpdate {
  symbol: string;
  ltp: number;
  ch?: number;
  chp?: number;
  open?: number;
  high?: number;
  low?: number;
  prevClose?: number;
  volume?: number;
  timestamp: number;
}

export interface StockSearchResult {
  symbol: string;
  fyersSymbol: string;
  name: string;
  exchange: 'NSE' | 'BSE';
  sector: string;
}

export interface NormalizedComparisonPoint {
  date: string;
  timestamp: number;
  [symbol: string]: number | string;
}

export interface ComparisonSummary {
  symbol: string;
  name: string;
  startingPrice: number;
  currentPrice: number;
  returnPercentage: number;
  isBest: boolean;
  isWorst: boolean;
}
