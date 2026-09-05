import { MarketIndex, Stock, TimePeriod, ChartPoint } from '../types';

export const mockMarketIndices: MarketIndex[] = [
  {
    symbol: 'NIFTY 50',
    name: 'National Stock Exchange of India',
    currentPrice: 25120.45,
    change: 124.35,
    percentChange: 0.50,
    sparkline: [24980, 25010, 25000, 25060, 25040, 25090, 25120.45],
  },
  {
    symbol: 'SENSEX',
    name: 'Bombay Stock Exchange',
    currentPrice: 82450.20,
    change: 380.25,
    percentChange: 0.46,
    sparkline: [82050, 82140, 82100, 82280, 82340, 82410, 82450.20],
  },
  {
    symbol: 'BANK NIFTY',
    name: 'Nifty Bank Index',
    currentPrice: 51380.60,
    change: -108.40,
    percentChange: -0.21,
    sparkline: [51500, 51420, 51460, 51390, 51410, 51360, 51380.60],
  },
  {
    symbol: 'NIFTY IT',
    name: 'Nifty IT Index',
    currentPrice: 42180.75,
    change: 189.50,
    percentChange: 0.45,
    sparkline: [41950, 42010, 42080, 42120, 42100, 42160, 42180.75],
  },
  {
    symbol: 'NIFTY MIDCAP',
    name: 'Nifty Midcap 50 Index',
    currentPrice: 16420.30,
    change: 119.85,
    percentChange: 0.73,
    sparkline: [16280, 16320, 16310, 16380, 16390, 16410, 16420.30],
  },
];

// Helper to generate realistic historical chart points
function generateHistory(
  basePrice: number,
  period: TimePeriod,
  totalReturnPct: number,
  seed = 1
): ChartPoint[] {
  const points: ChartPoint[] = [];
  let count = 25;

  switch (period) {
    case '1D':
      count = 25;
      break;
    case '1W':
      count = 15;
      break;
    case '1M':
      count = 24;
      break;
    case '3M':
      count = 28;
      break;
    case '6M':
      count = 26;
      break;
    case '1Y':
      count = 32;
      break;
    case '5Y':
      count = 35;
      break;
  }

  const startPrice = basePrice / (1 + totalReturnPct / 100);
  const priceDiff = basePrice - startPrice;

  // Generate a pseudo-random yet deterministic smooth curve
  for (let i = 0; i < count; i++) {
    const progress = i / (count - 1);
    // Add harmonic oscillation for organic stock chart look
    const oscillation =
      Math.sin(progress * Math.PI * 3 + seed) * 0.018 +
      Math.sin(progress * Math.PI * 7 + seed * 2) * 0.009;

    let price = startPrice + priceDiff * progress + basePrice * oscillation;
    // ensure last point is exactly basePrice
    if (i === count - 1) {
      price = basePrice;
    }

    let date = '';
    const now = new Date(2026, 8, 3, 15, 30); // Sep 3, 2026

    if (period === '1D') {
      const minutesFromOpen = Math.round(progress * 375); // 9:15 to 15:30 = 375 mins
      const totalMinutes = 9 * 60 + 15 + minutesFromOpen;
      const h = Math.floor(totalMinutes / 60);
      const m = totalMinutes % 60;
      date = `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
    } else if (period === '1W') {
      const d = new Date(now);
      d.setDate(d.getDate() - (7 - Math.round(progress * 7)));
      date = d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' });
    } else if (period === '1M') {
      const d = new Date(now);
      d.setDate(d.getDate() - (30 - Math.round(progress * 30)));
      date = d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
    } else if (period === '3M' || period === '6M') {
      const days = period === '3M' ? 90 : 180;
      const d = new Date(now);
      d.setDate(d.getDate() - (days - Math.round(progress * days)));
      date = d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
    } else if (period === '1Y') {
      const d = new Date(now);
      d.setMonth(d.getMonth() - (12 - Math.round(progress * 12)));
      date = d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
    } else {
      // 5Y
      const d = new Date(now);
      d.setFullYear(d.getFullYear() - (5 - Math.round(progress * 5)));
      date = d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
    }

    points.push({
      timestamp: Date.now() - (count - i) * 86400000,
      date,
      price: Math.round(price * 100) / 100,
    });
  }

  return points;
}

export const mockStocks: Stock[] = [
  {
    symbol: 'AAPL',
    name: 'Apple Inc.',
    sector: 'Technology',
    currentPrice: 228.45,
    change: 2.15,
    percentChange: 0.95,
    currency: '$',
    metrics: {
      open: 226.80,
      previousClose: 226.30,
      dayHigh: 229.40,
      dayLow: 225.90,
      fiftyTwoWeekHigh: 237.23,
      fiftyTwoWeekLow: 164.08,
      volume: '48.2M',
      marketCap: '$3.45 Trillion',
    },
    historical: {
      '1D': generateHistory(228.45, '1D', 0.95, 11),
      '1W': generateHistory(228.45, '1W', 2.40, 11),
      '1M': generateHistory(228.45, '1M', 5.60, 11),
      '3M': generateHistory(228.45, '3M', 14.80, 11),
      '6M': generateHistory(228.45, '6M', 28.50, 11),
      '1Y': generateHistory(228.45, '1Y', 35.20, 11),
      '5Y': generateHistory(228.45, '5Y', 310.00, 11),
    },
  },
  {
    symbol: 'RELIANCE',
    name: 'Reliance Industries',
    sector: 'Energy & Petrochemicals',
    currentPrice: 1425.50,
    change: 18.30,
    percentChange: 1.30,
    metrics: {
      open: 1412.00,
      previousClose: 1407.20,
      dayHigh: 1438.40,
      dayLow: 1405.00,
      fiftyTwoWeekHigh: 1608.80,
      fiftyTwoWeekLow: 1125.00,
      volume: '8.4M',
      marketCap: '₹19.2 Lakh Cr',
    },
    historical: {
      '1D': generateHistory(1425.50, '1D', 1.30, 1),
      '1W': generateHistory(1425.50, '1W', 2.80, 1),
      '1M': generateHistory(1425.50, '1M', 6.40, 1),
      '3M': generateHistory(1425.50, '3M', 11.20, 1),
      '6M': generateHistory(1425.50, '6M', 14.80, 1),
      '1Y': generateHistory(1425.50, '1Y', 24.50, 1),
      '5Y': generateHistory(1425.50, '5Y', 86.40, 1),
    },
  },
  {
    symbol: 'TCS',
    name: 'Tata Consultancy Services',
    sector: 'Information Technology',
    currentPrice: 3245.50,
    change: 27.25,
    percentChange: 0.85,
    metrics: {
      open: 3220.00,
      previousClose: 3218.25,
      dayHigh: 3280.00,
      dayLow: 3195.00,
      fiftyTwoWeekHigh: 3450.00,
      fiftyTwoWeekLow: 2850.00,
      volume: '2.1M',
      marketCap: '₹11.8 Lakh Cr',
    },
    historical: {
      '1D': generateHistory(3245.50, '1D', 0.85, 2),
      '1W': generateHistory(3245.50, '1W', 1.45, 2),
      '1M': generateHistory(3245.50, '1M', 5.10, 2),
      '3M': generateHistory(3245.50, '3M', 8.90, 2),
      '6M': generateHistory(3245.50, '6M', 10.30, 2),
      '1Y': generateHistory(3245.50, '1Y', 17.80, 2),
      '5Y': generateHistory(3245.50, '5Y', 62.10, 2),
    },
  },
  {
    symbol: 'INFY',
    name: 'Infosys Limited',
    sector: 'Information Technology',
    currentPrice: 1520.40,
    change: -6.40,
    percentChange: -0.42,
    metrics: {
      open: 1530.00,
      previousClose: 1526.80,
      dayHigh: 1534.50,
      dayLow: 1515.00,
      fiftyTwoWeekHigh: 1720.00,
      fiftyTwoWeekLow: 1350.00,
      volume: '4.7M',
      marketCap: '₹6.3 Lakh Cr',
    },
    historical: {
      '1D': generateHistory(1520.40, '1D', -0.42, 3),
      '1W': generateHistory(1520.40, '1W', -1.20, 3),
      '1M': generateHistory(1520.40, '1M', 3.20, 3),
      '3M': generateHistory(1520.40, '3M', 4.80, 3),
      '6M': generateHistory(1520.40, '6M', 7.50, 3),
      '1Y': generateHistory(1520.40, '1Y', 12.30, 3),
      '5Y': generateHistory(1520.40, '5Y', 48.90, 3),
    },
  },
  {
    symbol: 'HDFCBANK',
    name: 'HDFC Bank Limited',
    sector: 'Banking & Financial',
    currentPrice: 1642.10,
    change: -10.25,
    percentChange: -0.62,
    metrics: {
      open: 1655.00,
      previousClose: 1652.35,
      dayHigh: 1660.00,
      dayLow: 1638.00,
      fiftyTwoWeekHigh: 1790.00,
      fiftyTwoWeekLow: 1380.00,
      volume: '11.2M',
      marketCap: '₹12.5 Lakh Cr',
    },
    historical: {
      '1D': generateHistory(1642.10, '1D', -0.62, 4),
      '1W': generateHistory(1642.10, '1W', 0.80, 4),
      '1M': generateHistory(1642.10, '1M', 2.10, 4),
      '3M': generateHistory(1642.10, '3M', 6.50, 4),
      '6M': generateHistory(1642.10, '6M', 9.20, 4),
      '1Y': generateHistory(1642.10, '1Y', 14.10, 4),
      '5Y': generateHistory(1642.10, '5Y', 54.00, 4),
    },
  },
  {
    symbol: 'ICICIBANK',
    name: 'ICICI Bank Limited',
    sector: 'Banking & Financial',
    currentPrice: 1234.80,
    change: 14.10,
    percentChange: 1.15,
    metrics: {
      open: 1222.00,
      previousClose: 1220.70,
      dayHigh: 1241.00,
      dayLow: 1218.00,
      fiftyTwoWeekHigh: 1300.00,
      fiftyTwoWeekLow: 935.00,
      volume: '9.8M',
      marketCap: '₹8.7 Lakh Cr',
    },
    historical: {
      '1D': generateHistory(1234.80, '1D', 1.15, 5),
      '1W': generateHistory(1234.80, '1W', 3.10, 5),
      '1M': generateHistory(1234.80, '1M', 7.80, 5),
      '3M': generateHistory(1234.80, '3M', 13.40, 5),
      '6M': generateHistory(1234.80, '6M', 18.20, 5),
      '1Y': generateHistory(1234.80, '1Y', 29.50, 5),
      '5Y': generateHistory(1234.80, '5Y', 112.40, 5),
    },
  },
  {
    symbol: 'SBIN',
    name: 'State Bank of India',
    sector: 'Public Sector Bank',
    currentPrice: 812.20,
    change: 12.40,
    percentChange: 1.55,
    metrics: {
      open: 802.00,
      previousClose: 799.80,
      dayHigh: 816.50,
      dayLow: 798.00,
      fiftyTwoWeekHigh: 912.00,
      fiftyTwoWeekLow: 560.00,
      volume: '15.6M',
      marketCap: '₹7.2 Lakh Cr',
    },
    historical: {
      '1D': generateHistory(812.20, '1D', 1.55, 6),
      '1W': generateHistory(812.20, '1W', 2.90, 6),
      '1M': generateHistory(812.20, '1M', 8.50, 6),
      '3M': generateHistory(812.20, '3M', 15.20, 6),
      '6M': generateHistory(812.20, '6M', 22.00, 6),
      '1Y': generateHistory(812.20, '1Y', 35.80, 6),
      '5Y': generateHistory(812.20, '5Y', 145.00, 6),
    },
  },
  {
    symbol: 'ITC',
    name: 'ITC Limited',
    sector: 'Consumer Goods & FMCG',
    currentPrice: 492.30,
    change: -4.20,
    percentChange: -0.85,
    metrics: {
      open: 497.00,
      previousClose: 496.50,
      dayHigh: 498.80,
      dayLow: 490.50,
      fiftyTwoWeekHigh: 540.00,
      fiftyTwoWeekLow: 395.00,
      volume: '7.3M',
      marketCap: '₹6.1 Lakh Cr',
    },
    historical: {
      '1D': generateHistory(492.30, '1D', -0.85, 7),
      '1W': generateHistory(492.30, '1W', -0.40, 7),
      '1M': generateHistory(492.30, '1M', 1.80, 7),
      '3M': generateHistory(492.30, '3M', 5.20, 7),
      '6M': generateHistory(492.30, '6M', 8.40, 7),
      '1Y': generateHistory(492.30, '1Y', 15.60, 7),
      '5Y': generateHistory(492.30, '5Y', 78.20, 7),
    },
  },
  {
    symbol: 'BHARTIARTL',
    name: 'Bharti Airtel Limited',
    sector: 'Telecommunications',
    currentPrice: 1585.60,
    change: 32.60,
    percentChange: 2.10,
    metrics: {
      open: 1560.00,
      previousClose: 1553.00,
      dayHigh: 1595.00,
      dayLow: 1555.00,
      fiftyTwoWeekHigh: 1680.00,
      fiftyTwoWeekLow: 1100.00,
      volume: '5.2M',
      marketCap: '₹9.4 Lakh Cr',
    },
    historical: {
      '1D': generateHistory(1585.60, '1D', 2.10, 8),
      '1W': generateHistory(1585.60, '1W', 4.20, 8),
      '1M': generateHistory(1585.60, '1M', 9.50, 8),
      '3M': generateHistory(1585.60, '3M', 18.40, 8),
      '6M': generateHistory(1585.60, '6M', 25.10, 8),
      '1Y': generateHistory(1585.60, '1Y', 41.20, 8),
      '5Y': generateHistory(1585.60, '5Y', 168.00, 8),
    },
  },
  {
    symbol: 'LT',
    name: 'Larsen & Toubro Limited',
    sector: 'Infrastructure & Engineering',
    currentPrice: 3560.00,
    change: 14.20,
    percentChange: 0.40,
    metrics: {
      open: 3550.00,
      previousClose: 3545.80,
      dayHigh: 3585.00,
      dayLow: 3530.00,
      fiftyTwoWeekHigh: 3900.00,
      fiftyTwoWeekLow: 2800.00,
      volume: '1.8M',
      marketCap: '₹4.9 Lakh Cr',
    },
    historical: {
      '1D': generateHistory(3560.00, '1D', 0.40, 9),
      '1W': generateHistory(3560.00, '1W', 1.80, 9),
      '1M': generateHistory(3560.00, '1M', 4.50, 9),
      '3M': generateHistory(3560.00, '3M', 9.10, 9),
      '6M': generateHistory(3560.00, '6M', 12.80, 9),
      '1Y': generateHistory(3560.00, '1Y', 22.40, 9),
      '5Y': generateHistory(3560.00, '5Y', 94.50, 9),
    },
  },
  {
    symbol: 'TATAMOTORS',
    name: 'Tata Motors Limited',
    sector: 'Automotive',
    currentPrice: 980.50,
    change: -10.90,
    percentChange: -1.10,
    metrics: {
      open: 994.00,
      previousClose: 991.40,
      dayHigh: 998.00,
      dayLow: 975.00,
      fiftyTwoWeekHigh: 1180.00,
      fiftyTwoWeekLow: 720.00,
      volume: '13.4M',
      marketCap: '₹3.6 Lakh Cr',
    },
    historical: {
      '1D': generateHistory(980.50, '1D', -1.10, 10),
      '1W': generateHistory(980.50, '1W', -2.10, 10),
      '1M': generateHistory(980.50, '1M', 1.40, 10),
      '3M': generateHistory(980.50, '3M', 7.20, 10),
      '6M': generateHistory(980.50, '6M', 11.50, 10),
      '1Y': generateHistory(980.50, '1Y', 26.00, 10),
      '5Y': generateHistory(980.50, '5Y', 185.00, 10),
    },
  },
];

export const indexStocks: Stock[] = [
  {
    symbol: 'NIFTY 50',
    name: 'NIFTY 50 Benchmark Index',
    sector: 'NSE Benchmark Index',
    currentPrice: 25120.45,
    change: 124.35,
    percentChange: 0.50,
    currency: '₹',
    metrics: {
      open: 24980.00,
      previousClose: 24996.10,
      dayHigh: 25135.20,
      dayLow: 24965.80,
      fiftyTwoWeekHigh: 26277.35,
      fiftyTwoWeekLow: 19670.25,
      volume: '24.5 Cr',
      marketCap: '₹195.4 Lakh Cr',
    },
    historical: {
      '1D': generateHistory(25120.45, '1D', 0.50, 11),
      '1W': generateHistory(25120.45, '1W', 1.25, 11),
      '1M': generateHistory(25120.45, '1M', 2.80, 11),
      '3M': generateHistory(25120.45, '3M', 6.40, 11),
      '6M': generateHistory(25120.45, '6M', 11.20, 11),
      '1Y': generateHistory(25120.45, '1Y', 24.80, 11),
      '5Y': generateHistory(25120.45, '5Y', 122.50, 11),
    },
  },
  {
    symbol: 'SENSEX',
    name: 'BSE SENSEX Benchmark Index',
    sector: 'BSE Benchmark Index',
    currentPrice: 82450.20,
    change: 380.25,
    percentChange: 0.46,
    currency: '₹',
    metrics: {
      open: 82050.00,
      previousClose: 82069.95,
      dayHigh: 82490.50,
      dayLow: 82010.15,
      fiftyTwoWeekHigh: 85978.25,
      fiftyTwoWeekLow: 64831.40,
      volume: '18.2 Cr',
      marketCap: '₹465.8 Lakh Cr',
    },
    historical: {
      '1D': generateHistory(82450.20, '1D', 0.46, 12),
      '1W': generateHistory(82450.20, '1W', 1.15, 12),
      '1M': generateHistory(82450.20, '1M', 2.65, 12),
      '3M': generateHistory(82450.20, '3M', 6.10, 12),
      '6M': generateHistory(82450.20, '6M', 10.80, 12),
      '1Y': generateHistory(82450.20, '1Y', 23.40, 12),
      '5Y': generateHistory(82450.20, '5Y', 118.90, 12),
    },
  },
  {
    symbol: 'BANK NIFTY',
    name: 'Nifty Bank Index',
    sector: 'NSE Banking Benchmark',
    currentPrice: 51380.60,
    change: -108.40,
    percentChange: -0.21,
    currency: '₹',
    metrics: {
      open: 51490.00,
      previousClose: 51489.00,
      dayHigh: 51620.40,
      dayLow: 51290.10,
      fiftyTwoWeekHigh: 53357.70,
      fiftyTwoWeekLow: 43230.90,
      volume: '14.8 Cr',
      marketCap: '₹42.6 Lakh Cr',
    },
    historical: {
      '1D': generateHistory(51380.60, '1D', -0.21, 13),
      '1W': generateHistory(51380.60, '1W', 0.85, 13),
      '1M': generateHistory(51380.60, '1M', 1.95, 13),
      '3M': generateHistory(51380.60, '3M', 4.80, 13),
      '6M': generateHistory(51380.60, '6M', 9.20, 13),
      '1Y': generateHistory(51380.60, '1Y', 18.60, 13),
      '5Y': generateHistory(51380.60, '5Y', 94.20, 13),
    },
  },
  {
    symbol: 'NIFTY IT',
    name: 'Nifty IT Index',
    sector: 'NSE Technology Benchmark',
    currentPrice: 42180.75,
    change: 189.50,
    percentChange: 0.45,
    currency: '₹',
    metrics: {
      open: 41990.00,
      previousClose: 41991.25,
      dayHigh: 42250.00,
      dayLow: 41930.50,
      fiftyTwoWeekHigh: 43400.00,
      fiftyTwoWeekLow: 30450.00,
      volume: '8.4 Cr',
      marketCap: '₹38.2 Lakh Cr',
    },
    historical: {
      '1D': generateHistory(42180.75, '1D', 0.45, 14),
      '1W': generateHistory(42180.75, '1W', 1.40, 14),
      '1M': generateHistory(42180.75, '1M', 3.10, 14),
      '3M': generateHistory(42180.75, '3M', 7.50, 14),
      '6M': generateHistory(42180.75, '6M', 12.80, 14),
      '1Y': generateHistory(42180.75, '1Y', 26.50, 14),
      '5Y': generateHistory(42180.75, '5Y', 145.00, 14),
    },
  },
  {
    symbol: 'NIFTY MIDCAP',
    name: 'Nifty Midcap 50 Index',
    sector: 'NSE Midcap Benchmark',
    currentPrice: 16420.30,
    change: 119.85,
    percentChange: 0.73,
    currency: '₹',
    metrics: {
      open: 16300.00,
      previousClose: 16300.45,
      dayHigh: 16460.00,
      dayLow: 16275.00,
      fiftyTwoWeekHigh: 16900.00,
      fiftyTwoWeekLow: 11200.00,
      volume: '11.6 Cr',
      marketCap: '₹22.5 Lakh Cr',
    },
    historical: {
      '1D': generateHistory(16420.30, '1D', 0.73, 15),
      '1W': generateHistory(16420.30, '1W', 2.10, 15),
      '1M': generateHistory(16420.30, '1M', 4.30, 15),
      '3M': generateHistory(16420.30, '3M', 9.80, 15),
      '6M': generateHistory(16420.30, '6M', 16.40, 15),
      '1Y': generateHistory(16420.30, '1Y', 34.20, 15),
      '5Y': generateHistory(16420.30, '5Y', 178.50, 15),
    },
  },
];

export function getStockBySymbol(symbol: string): Stock | undefined {
  if (!symbol) return undefined;
  const clean = symbol.trim().toUpperCase();

  // 1. Exact match in indexStocks first
  const exactIndex = indexStocks.find((s) => s.symbol.toUpperCase() === clean);
  if (exactIndex) return exactIndex;

  // 2. Exact match in mockStocks
  const exactStock = mockStocks.find((s) => s.symbol.toUpperCase() === clean);
  if (exactStock) return exactStock;

  // 3. Specialized index matching for aliases
  if (clean === 'BANKNIFTY' || clean === 'NIFTY BANK' || (clean.includes('NIFTY') && clean.includes('BANK'))) {
    return indexStocks.find((s) => s.symbol === 'BANK NIFTY');
  }
  if (clean === 'NIFTYIT' || (clean.includes('NIFTY') && clean.includes('IT'))) {
    return indexStocks.find((s) => s.symbol === 'NIFTY IT');
  }
  if (clean === 'MIDCAP' || (clean.includes('NIFTY') && clean.includes('MIDCAP'))) {
    return indexStocks.find((s) => s.symbol === 'NIFTY MIDCAP');
  }
  if (clean === 'NIFTY' || clean === 'NIFTY50' || (clean.includes('NIFTY') && clean.includes('50'))) {
    return indexStocks.find((s) => s.symbol === 'NIFTY 50');
  }
  if (clean.includes('SENSEX')) {
    return indexStocks.find((s) => s.symbol === 'SENSEX');
  }

  // Fallback synthetic stock for any arbitrary Indian stock symbol
  return {
    symbol: clean,
    name: clean,
    sector: 'Indian Equities',
    currentPrice: 100,
    change: 0,
    percentChange: 0,
    currency: '₹',
    historical: {
      '1D': [],
      '1W': [],
      '1M': [],
      '3M': [],
      '6M': [],
      '1Y': [],
      '5Y': [],
    },
    metrics: {
      open: 100,
      previousClose: 100,
      dayHigh: 100,
      dayLow: 100,
      fiftyTwoWeekHigh: 100,
      fiftyTwoWeekLow: 100,
      volume: '0',
      marketCap: '0',
    },
  };
}

export const indianStocks: Stock[] = mockStocks.filter((s) => s.currency !== '$');

export const popularStocks = [
  getStockBySymbol('TCS')!,
  getStockBySymbol('RELIANCE')!,
  getStockBySymbol('INFY')!,
  getStockBySymbol('HDFCBANK')!,
];

export const topGainers = [...indianStocks]
  .filter((s) => s.percentChange > 0)
  .sort((a, b) => b.percentChange - a.percentChange)
  .slice(0, 4);

export const topLosers = [...indianStocks]
  .filter((s) => s.percentChange < 0)
  .sort((a, b) => a.percentChange - b.percentChange)
  .slice(0, 4);
