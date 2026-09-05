import { FINNHUB_CONFIG } from '../config/apiConfig';
import {
  FinnhubQuote,
  FinnhubCandleResponse,
  FinnhubCompanyProfile,
  FinnhubSearchResultItem,
  ChartPoint,
  TimePeriod,
} from '../types';

/**
 * Fetch real-time stock quote from Finnhub:
 * https://finnhub.io/api/v1/quote?symbol=${SYMBOL}&token=${API_KEY}
 */
export async function fetchFinnhubQuote(
  symbol: string,
  apiKey: string
): Promise<FinnhubQuote | null> {
  try {
    const url = `${FINNHUB_CONFIG.BASE_URL}/quote?symbol=${encodeURIComponent(symbol)}&token=${apiKey}`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), FINNHUB_CONFIG.TIMEOUT_MS);

    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);

    if (!response.ok) {
      console.warn(`[Finnhub] Quote HTTP error ${response.status} for ${symbol}`);
      return null;
    }

    const data: FinnhubQuote = await response.json();

    // Finnhub returns all zeros if symbol is invalid or no data
    if (!data || (data.c === 0 && data.pc === 0)) {
      return null;
    }

    return data;
  } catch (err) {
    console.warn(`[Finnhub] Quote fetch failed for ${symbol}:`, err);
    return null;
  }
}

/**
 * Fetch historical stock candle data from Finnhub:
 * https://finnhub.io/api/v1/stock/candle?symbol=${SYMBOL}&resolution=${resolution}&from=${from}&to=${to}&token=${API_KEY}
 */
export async function fetchFinnhubCandles(
  symbol: string,
  period: TimePeriod,
  apiKey: string
): Promise<ChartPoint[] | null> {
  try {
    const nowSec = Math.floor(Date.now() / 1000);
    let fromSec = nowSec - 30 * 86400; // default 30 days
    let resolution = 'D';

    switch (period) {
      case '1D':
        resolution = '15'; // 15-minute intervals
        fromSec = nowSec - 86400; // past 24h
        break;
      case '1W':
        resolution = '60'; // 1-hour intervals
        fromSec = nowSec - 7 * 86400;
        break;
      case '1M':
        resolution = 'D';
        fromSec = nowSec - 30 * 86400;
        break;
      case '3M':
        resolution = 'D';
        fromSec = nowSec - 90 * 86400;
        break;
      case '6M':
        resolution = 'W';
        fromSec = nowSec - 180 * 86400;
        break;
      case '1Y':
        resolution = 'W';
        fromSec = nowSec - 365 * 86400;
        break;
      case '5Y':
        resolution = 'M';
        fromSec = nowSec - 5 * 365 * 86400;
        break;
    }

    const url = `${FINNHUB_CONFIG.BASE_URL}/stock/candle?symbol=${encodeURIComponent(
      symbol
    )}&resolution=${resolution}&from=${fromSec}&to=${nowSec}&token=${apiKey}`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), FINNHUB_CONFIG.TIMEOUT_MS);

    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);

    if (!response.ok) {
      console.warn(`[Finnhub] Candle HTTP error ${response.status} for ${symbol}`);
      return null;
    }

    const data: FinnhubCandleResponse = await response.json();

    if (!data || data.s !== 'ok' || !data.c || data.c.length === 0) {
      return null;
    }

    const points: ChartPoint[] = data.c.map((closePrice, i) => {
      const ts = data.t[i] * 1000;
      const d = new Date(ts);

      let date = '';
      if (period === '1D') {
        const h = d.getHours().toString().padStart(2, '0');
        const m = d.getMinutes().toString().padStart(2, '0');
        date = `${h}:${m}`;
      } else if (period === '1W') {
        date = d.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric' });
      } else if (period === '1M' || period === '3M' || period === '6M') {
        date = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      } else {
        date = d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
      }

      return {
        timestamp: ts,
        date,
        price: Math.round(closePrice * 100) / 100,
      };
    });

    return points;
  } catch (err) {
    console.warn(`[Finnhub] Candle fetch failed for ${symbol}:`, err);
    return null;
  }
}

/**
 * Fetch company profile from Finnhub:
 * https://finnhub.io/api/v1/stock/profile2?symbol=${SYMBOL}&token=${API_KEY}
 */
export async function fetchFinnhubProfile(
  symbol: string,
  apiKey: string
): Promise<FinnhubCompanyProfile | null> {
  try {
    const url = `${FINNHUB_CONFIG.BASE_URL}/stock/profile2?symbol=${encodeURIComponent(
      symbol
    )}&token=${apiKey}`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), FINNHUB_CONFIG.TIMEOUT_MS);

    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);

    if (!response.ok) {
      return null;
    }

    const data: FinnhubCompanyProfile = await response.json();
    if (!data || !data.name) {
      return null;
    }

    return data;
  } catch (err) {
    console.warn(`[Finnhub] Profile fetch failed for ${symbol}:`, err);
    return null;
  }
}

/**
 * Search symbols on Finnhub:
 * https://finnhub.io/api/v1/search?q=${query}&token=${API_KEY}
 */
export async function searchFinnhubSymbols(
  query: string,
  apiKey: string
): Promise<FinnhubSearchResultItem[]> {
  try {
    const url = `${FINNHUB_CONFIG.BASE_URL}/search?q=${encodeURIComponent(query)}&token=${apiKey}`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), FINNHUB_CONFIG.TIMEOUT_MS);

    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);

    if (!response.ok) {
      return [];
    }

    const data = await response.json();
    return data?.result || [];
  } catch (err) {
    console.warn(`[Finnhub] Search failed for ${query}:`, err);
    return [];
  }
}
