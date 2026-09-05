import { Platform } from 'react-native';

export const typography = {
  fontFamily: 'Poppins',
  fonts: {
    regular: 'Poppins-Regular',
    medium: 'Poppins-Medium',
    semibold: 'Poppins-SemiBold',
    bold: 'Poppins-Bold',
    extraBold: 'Poppins-ExtraBold',
    light: 'Poppins-Light',
  },

  // Font sizes
  sizes: {
    xs: 11,
    sm: 13,
    base: 15,
    md: 17,
    lg: 20,
    xl: 24,
    xxl: 30,
    huge: 36,
  },

  // Font weights
  weights: {
    regular: '400' as const,
    medium: '500' as const,
    semibold: '600' as const,
    bold: '700' as const,
    heavy: '800' as const,
  },
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  base: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
};

export const radius = {
  sm: 6,
  md: 10,
  lg: 14,
  xl: 18,
  full: 9999,
};

/**
 * Format numbers with dynamic currency symbol (₹, $, etc.)
 * Uses Indian grouping for ₹ and US locale for $.
 */
export function formatCurrency(
  val: number,
  currency: string = '₹',
  options?: { showPlus?: boolean; decimals?: number }
): string {
  const decimals = options?.decimals ?? 2;
  const isNegative = val < 0;
  const absVal = Math.abs(val);

  const isINR = currency === '₹' || currency === 'INR';

  let formatted = absVal.toLocaleString(isINR ? 'en-IN' : 'en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

  const sign = isNegative ? '-' : options?.showPlus && val > 0 ? '+' : '';
  const currSym = currency === 'INR' ? '₹' : currency === 'USD' ? '$' : currency;
  return `${sign}${currSym}${formatted}`;
}

export function formatINR(val: number, options?: { showPlus?: boolean; decimals?: number }): string {
  return formatCurrency(val, '₹', options);
}

export function formatPercent(val: number, showPlus = true): string {
  const isNegative = val < 0;
  const absVal = Math.abs(val).toFixed(2);
  const sign = isNegative ? '-' : showPlus && val > 0 ? '+' : '';
  return `${sign}${absVal}%`;
}
