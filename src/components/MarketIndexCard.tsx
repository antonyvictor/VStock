import React, { useMemo } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import Svg, { Path, Defs, LinearGradient, Stop, Circle } from 'react-native-svg';
import { MarketIndex } from '../types';
import { PriceChange } from './PriceChange';
import { colors, darkColors } from '../theme/colors';
import { typography, radius, spacing } from '../theme';
import { useApp } from '../context/AppContext';
import { useNavigation } from '../navigation/NavigationContext';

interface MarketIndexCardProps {
  index: MarketIndex;
  /**
   * Data zoom magnification (defaults to 5 for 5x zoom on latest price action)
   */
  zoom?: number;
  /**
   * Optional custom click handler (defaults to navigating to stock details screen)
   */
  onPress?: () => void;
}

/**
 * Converts an array of (x, y) coordinates into a smooth Catmull-Rom cubic Bézier curve SVG path.
 * Tension is calibrated to 0.45 to capture real peaks and valleys accurately without overshooting.
 */
function pointsToSplinePath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x.toFixed(1)},${points[0].y.toFixed(1)}`;
  if (points.length === 2) {
    return `M ${points[0].x.toFixed(1)},${points[0].y.toFixed(1)} L ${points[1].x.toFixed(1)},${points[1].y.toFixed(1)}`;
  }

  const tension = 0.45;
  let d = `M ${points[0].x.toFixed(1)},${points[0].y.toFixed(1)}`;

  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i === 0 ? i : i - 1];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] || p2;

    const cp1x = p1.x + ((p2.x - p0.x) / 6) * tension;
    const cp1y = p1.y + ((p2.y - p0.y) / 6) * tension;
    const cp2x = p2.x - ((p3.x - p1.x) / 6) * tension;
    const cp2y = p2.y - ((p3.y - p1.y) / 6) * tension;

    d += ` C ${cp1x.toFixed(1)},${cp1y.toFixed(1)} ${cp2x.toFixed(1)},${cp2y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
  }

  return d;
}

export const MarketIndexCard: React.FC<MarketIndexCardProps> = ({
  index,
  zoom = 5,
  onPress,
}) => {
  const { isDarkMode } = useApp();
  const { navigateToStock } = useNavigation();
  const theme = isDarkMode ? darkColors : colors;

  const handlePress = () => {
    if (onPress) {
      onPress();
    } else {
      navigateToStock(index.symbol);
    }
  };

  const formattedPrice = index.currentPrice.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  // Dimensions for the mini financial waveform graph
  const waveWidth = 80;
  const waveHeight = 34;

  const gradId = `area_grad_${index.symbol.replace(/[^a-zA-Z0-9]/g, '_')}`;
  const strokeGradId = `stroke_grad_${index.symbol.replace(/[^a-zA-Z0-9]/g, '_')}`;

  // Process data points with 5x zoom: focus on the latest 20% window of price movements
  const { linePath, areaPath, lastPoint } = useMemo(() => {
    let rawData = index.sparkline && index.sparkline.length > 0 ? [...index.sparkline] : [];
    if (rawData.length === 0) {
      const base = index.currentPrice || 1000;
      rawData = [base * 0.99, base * 1.005, base * 0.998, base * 1.01, base];
    } else if (rawData.length === 1) {
      rawData = [rawData[0] * 0.998, rawData[0]];
    }

    // Ensure last point reflects current live price
    if (index.currentPrice && Math.abs(rawData[rawData.length - 1] - index.currentPrice) > 0.01) {
      rawData[rawData.length - 1] = index.currentPrice;
    }

    // 5x Zoom: Focus on the latest 20% window of data points (start: 80%, end: 100%)
    // to prominently magnify recent peaks, dips, and micro-movements
    const zoomRatio = Math.max(1, zoom);
    const windowPoints = Math.max(8, Math.ceil(rawData.length / zoomRatio));
    const data = rawData.length > windowPoints
      ? rawData.slice(rawData.length - windowPoints)
      : rawData;

    const min = Math.min(...data);
    const max = Math.max(...data);
    const diff = max - min;
    const range = diff === 0 ? 1 : diff;

    const padTop = 3;
    const padBottom = 3;
    const padLeft = 2;
    const padRight = 5; // Buffer for live endpoint dot
    const usableW = waveWidth - padLeft - padRight;
    const usableH = waveHeight - padTop - padBottom;

    const points = data.map((val, i) => {
      const x = padLeft + (i / (data.length - 1)) * usableW;
      const y = padTop + (1 - (val - min) / range) * usableH;
      return { x, y };
    });

    const line = pointsToSplinePath(points);
    const firstX = points[0].x.toFixed(1);
    const lastX = points[points.length - 1].x.toFixed(1);
    const area = `${line} L ${lastX},${waveHeight} L ${firstX},${waveHeight} Z`;

    return {
      linePath: line,
      areaPath: area,
      lastPoint: points[points.length - 1],
    };
  }, [index.sparkline, index.currentPrice, waveWidth, waveHeight, zoom]);

  return (
    <TouchableOpacity
      activeOpacity={0.75}
      onPress={handlePress}
      style={[
        styles.card,
        {
          backgroundColor: theme.surface,
          borderColor: theme.border,
        },
      ]}
      accessibilityRole="button"
      accessibilityLabel={`View ${index.symbol} details`}
    >
      <View style={styles.topRow}>
        <Text style={[styles.symbol, { color: theme.textPrimary }]}>
          {index.symbol}
        </Text>

        {/* Real Data Waveform Graph with Green Line & Linear Gradient Fill */}
        <View style={styles.waveContainer}>
          <Svg width={waveWidth} height={waveHeight} viewBox={`0 0 ${waveWidth} ${waveHeight}`}>
            <Defs>
              {/* Vibrant Green Stroke Gradient */}
              <LinearGradient id={strokeGradId} x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0%" stopColor="#34D399" />
                <Stop offset="100%" stopColor="#10B981" />
              </LinearGradient>

              {/* Linear Gradient Fill below Waveform */}
              <LinearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0%" stopColor="#10B981" stopOpacity="0.38" />
                <Stop offset="100%" stopColor="#10B981" stopOpacity="0.0" />
              </LinearGradient>
            </Defs>

            {/* Linear Gradient Area below the waveform */}
            <Path d={areaPath} fill={`url(#${gradId})`} />

            {/* Vibrant Green Waveform Line going up and down according to data */}
            <Path
              d={linePath}
              fill="none"
              stroke={`url(#${strokeGradId})`}
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Glowing Live Tick Dot at Wave End */}
            {lastPoint && (
              <>
                <Circle
                  cx={lastPoint.x}
                  cy={lastPoint.y}
                  r="3.8"
                  fill="#10B981"
                  opacity="0.25"
                />
                <Circle
                  cx={lastPoint.x}
                  cy={lastPoint.y}
                  r="2.2"
                  fill="#10B981"
                />
              </>
            )}
          </Svg>
        </View>
      </View>

      <Text style={[styles.price, { color: theme.textPrimary }]}>
        {formattedPrice}
      </Text>

      <View style={styles.bottomRow}>
        <PriceChange
          change={index.change}
          percentChange={index.percentChange}
          showAmount={true}
          size="sm"
        />
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    flex: 1,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  symbol: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.bold,
    letterSpacing: 0.3,
  },
  waveContainer: {
    width: 80,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  price: {
    fontSize: typography.sizes.lg,
    fontWeight: typography.weights.bold,
    marginVertical: 4,
  },
  bottomRow: {
    marginTop: 2,
  },
});
