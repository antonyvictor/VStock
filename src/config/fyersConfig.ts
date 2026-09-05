import { sha256 } from 'js-sha256';

export const FYERS_CONFIG = {
  APP_ID: '8R7GVQK0CT-100',
  SECRET_ID: '62GILEUR85',
  REDIRECT_URI: 'https://trade.fyers.in/api-login/redirect-uri/index.html',
  BASE_URL: 'https://api-t1.fyers.in',
  DATA_URL: 'https://api-t1.fyers.in/data',
  AUTH_URL: 'https://api-t1.fyers.in/api/v3',
  WS_URL: 'wss://socket.fyers.in/hsm/v1-5/prod',
  DATA_SOCK_URL: 'wss://api-t1.fyers.in/socket/v3/dataSock',
  VERSION: '3.0',
};

/**
 * Generates the SHA-256 appIdHash required for validate-authcode.
 * Formula: SHA256(app_id + ":" + secret_id)
 */
export function generateAppIdHash(
  appId: string = FYERS_CONFIG.APP_ID,
  secretId: string = FYERS_CONFIG.SECRET_ID
): string {
  return sha256(`${appId}:${secretId}`);
}

/**
 * Converts a friendly symbol (e.g. "TCS", "NIFTY 50", "SENSEX") into FYERS standard symbol.
 */
export function toFyersSymbol(symbol: string): string {
  if (!symbol) return '';
  const clean = symbol.trim().toUpperCase();

  if (clean.includes(':')) {
    return clean;
  }

  if (clean === 'NIFTY' || clean === 'NIFTY 50' || clean === 'NIFTY50') {
    return 'NSE:NIFTY50-INDEX';
  }
  if (clean === 'SENSEX' || clean === 'BSE:SENSEX') {
    return 'BSE:SENSEX-INDEX';
  }
  if (clean === 'BANKNIFTY' || clean === 'NIFTY BANK' || clean === 'BANK NIFTY') {
    return 'NSE:NIFTYBANK-INDEX';
  }
  if (clean === 'NIFTY IT' || clean === 'NIFTYIT') {
    return 'NSE:NIFTYIT-INDEX';
  }
  if (clean === 'NIFTY MIDCAP' || clean === 'NIFTY MIDCAP 50' || clean === 'NIFTYMIDCAP50' || clean === 'MIDCAP') {
    return 'NSE:NIFTYMIDCAP50-INDEX';
  }

  // Equities default to NSE equity series
  return `NSE:${clean}-EQ`;
}

/**
 * Extracts a human-readable clean symbol/ticker from FYERS format.
 * e.g. "NSE:TCS-EQ" -> "TCS", "NSE:NIFTY50-INDEX" -> "NIFTY 50"
 */
export function fromFyersSymbol(fyersSymbol: string): string {
  if (!fyersSymbol) return '';
  if (fyersSymbol === 'NSE:NIFTY50-INDEX') return 'NIFTY 50';
  if (fyersSymbol === 'BSE:SENSEX-INDEX') return 'SENSEX';
  if (fyersSymbol === 'NSE:NIFTYBANK-INDEX') return 'BANK NIFTY';
  if (fyersSymbol === 'NSE:NIFTYIT-INDEX') return 'NIFTY IT';
  if (fyersSymbol === 'NSE:NIFTYMIDCAP50-INDEX') return 'NIFTY MIDCAP';

  const parts = fyersSymbol.split(':');
  const tag = parts.length > 1 ? parts[1] : parts[0];
  return tag.replace(/-EQ$/, '').replace(/-INDEX$/, '');
}

/**
 * Checks if current time is within Indian Stock Market trading hours.
 * Market Hours: 09:15 to 15:30 IST, Monday to Friday.
 */
export function getIndianMarketStatus(): {
  isOpen: boolean;
  statusText: 'Market Open' | 'Market Closed';
  nextEvent: string;
} {
  // Current UTC time + 5 hours 30 minutes
  const now = new Date();
  const utc = now.getTime() + now.getTimezoneOffset() * 60000;
  const ist = new Date(utc + 3600000 * 5.5);

  const day = ist.getDay(); // 0 is Sunday, 6 is Saturday
  const hours = ist.getHours();
  const minutes = ist.getMinutes();
  const totalMinutes = hours * 60 + minutes;

  const marketOpenMinutes = 9 * 60 + 15; // 09:15 IST
  const marketCloseMinutes = 15 * 60 + 30; // 15:30 IST

  const isWeekday = day >= 1 && day <= 5;
  const isOpen = isWeekday && totalMinutes >= marketOpenMinutes && totalMinutes <= marketCloseMinutes;

  return {
    isOpen,
    statusText: isOpen ? 'Market Open' : 'Market Closed',
    nextEvent: isOpen ? 'Closes at 3:30 PM IST' : 'Opens Mon-Fri at 9:15 AM IST',
  };
}

export const POPULAR_INDIAN_SYMBOLS = [
  'NSE:TCS-EQ',
  'NSE:INFY-EQ',
  'NSE:RELIANCE-EQ',
  'NSE:HDFCBANK-EQ',
  'NSE:ICICIBANK-EQ',
  'NSE:SBIN-EQ',
  'NSE:BHARTIARTL-EQ',
  'NSE:ITC-EQ',
  'NSE:LT-EQ',
  'NSE:TATAMOTORS-EQ',
];

export const POPULAR_INDICES = [
  'NSE:NIFTY50-INDEX',
  'BSE:SENSEX-INDEX',
  'NSE:NIFTYBANK-INDEX',
  'NSE:NIFTYIT-INDEX',
  'NSE:NIFTYMIDCAP50-INDEX',
];
