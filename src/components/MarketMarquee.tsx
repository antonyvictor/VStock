import React, { useRef, useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  Animated,
  PanResponder,
  TouchableOpacity,
  StyleSheet,
  Easing,
  LayoutChangeEvent,
} from 'react-native';
import { useApp } from '../context/AppContext';
import { colors, darkColors } from '../theme/colors';
import { typography, radius, spacing } from '../theme';

export interface MarketMarqueeItem {
  symbol: string;
  name: string;
  currentPrice: number;
  change: number;
  percentChange: number;
}

export interface MarketMarqueeProps {
  markets: MarketMarqueeItem[];
  isLoading?: boolean;
  isMarketOpen?: boolean;
  onSelectMarket?: (symbol: string) => void;
}

const PIXELS_PER_SECOND = 34; // Comfortable, professional reading speed

export const MarketMarquee: React.FC<MarketMarqueeProps> = ({
  markets = [],
  isLoading = false,
  isMarketOpen = true,
  onSelectMarket,
}) => {
  const { isDarkMode } = useApp();
  const theme = isDarkMode ? darkColors : colors;

  const [singleSetWidth, setSingleSetWidth] = useState(0);
  const singleSetWidthRef = useRef(0);
  singleSetWidthRef.current = singleSetWidth;

  const translateX = useRef(new Animated.Value(0)).current;
  const currentOffsetRef = useRef(0);
  const isPausedRef = useRef(false);
  const animRef = useRef<Animated.CompositeAnimation | null>(null);

  // Subtle pulsing animation for skeleton state
  const skeletonOpacity = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    if (isLoading) {
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(skeletonOpacity, {
            toValue: 0.8,
            duration: 750,
            useNativeDriver: true,
          }),
          Animated.timing(skeletonOpacity, {
            toValue: 0.35,
            duration: 750,
            useNativeDriver: true,
          }),
        ])
      );
      pulse.start();
      return () => pulse.stop();
    }
  }, [isLoading, skeletonOpacity]);

  // Keep track of current animated translation value
  useEffect(() => {
    const listenerId = translateX.addListener(({ value }) => {
      currentOffsetRef.current = value;
    });
    return () => {
      translateX.removeListener(listenerId);
    };
  }, [translateX]);

  // Animation runner
  const startMarquee = useCallback(() => {
    if (singleSetWidthRef.current <= 0 || isPausedRef.current) return;

    const setW = singleSetWidthRef.current;
    const currentPos = currentOffsetRef.current;

    // Remaining distance to reach -setW
    const remainingDistance = Math.abs(-setW - currentPos);
    const duration = Math.max(100, (remainingDistance / PIXELS_PER_SECOND) * 1000);

    if (animRef.current) {
      animRef.current.stop();
    }

    animRef.current = Animated.timing(translateX, {
      toValue: -setW,
      duration,
      easing: Easing.linear,
      useNativeDriver: true,
    });

    animRef.current.start(({ finished }) => {
      if (finished) {
        // Seamlessly reset translation to 0 (Set 1 aligns identically where Set 0 was)
        translateX.setValue(0);
        currentOffsetRef.current = 0;
        startMarquee();
      }
    });
  }, [translateX]);

  const pauseMarquee = useCallback(() => {
    isPausedRef.current = true;
    if (animRef.current) {
      animRef.current.stop();
      animRef.current = null;
    }
  }, []);

  const resumeMarquee = useCallback(() => {
    isPausedRef.current = false;
    startMarquee();
  }, [startMarquee]);

  // Handle measurement of single set
  const onSetLayout = useCallback(
    (e: LayoutChangeEvent) => {
      const width = Math.round(e.nativeEvent.layout.width);
      if (width > 0 && Math.abs(width - singleSetWidthRef.current) > 2) {
        setSingleSetWidth(width);
        singleSetWidthRef.current = width;
      }
    },
    []
  );

  // When singleSetWidth is measured and markets are ready, trigger animation
  useEffect(() => {
    if (singleSetWidth > 0 && !isLoading && markets.length > 0) {
      resumeMarquee();
    }
    return () => {
      if (animRef.current) {
        animRef.current.stop();
      }
    };
  }, [singleSetWidth, isLoading, markets.length, resumeMarquee]);

  // Touch gesture responder for horizontal manual swipe
  const panStartOffset = useRef(0);
  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onStartShouldSetPanResponderCapture: () => false,

        // Only capture horizontal drag when it strictly exceeds vertical drag (never block vertical scroll)
        onMoveShouldSetPanResponder: (_, gesture) => {
          return Math.abs(gesture.dx) > 10 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.5;
        },
        onMoveShouldSetPanResponderCapture: (_, gesture) => {
          return Math.abs(gesture.dx) > 10 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.5;
        },

        onPanResponderGrant: () => {
          pauseMarquee();
          panStartOffset.current = currentOffsetRef.current;
        },

        onPanResponderMove: (_, gesture) => {
          const setW = singleSetWidthRef.current;
          if (setW <= 0) return;

          let targetX = panStartOffset.current + gesture.dx;
          // Constrain within loop boundaries
          if (targetX > 0) {
            targetX = -setW + (targetX % setW);
          } else if (targetX < -setW) {
            targetX = targetX % setW;
          }

          translateX.setValue(targetX);
          currentOffsetRef.current = targetX;
        },

        onPanResponderRelease: () => {
          resumeMarquee();
        },
        onPanResponderTerminate: () => {
          resumeMarquee();
        },
      }),
    [pauseMarquee, resumeMarquee, translateX]
  );

  // Render individual market item
  const renderItem = (item: MarketMarqueeItem, index: number, setIdx: number) => {
    const isPositive = item.percentChange > 0;
    const isNegative = item.percentChange < 0;

    const changeColor = isPositive
      ? theme.positive
      : isNegative
      ? theme.negative
      : theme.textMuted;

    const sign = isPositive ? '+' : '';
    const arrow = isPositive ? '▲ ' : isNegative ? '▼ ' : '— ';
    const formattedPrice = item.currentPrice
      ? `₹${item.currentPrice.toLocaleString('en-IN', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}`
      : '—';

    const accessibilityLabel = `${item.name || item.symbol}, ${formattedPrice}, ${
      isPositive ? 'up' : isNegative ? 'down' : 'unchanged'
    } ${Math.abs(item.percentChange).toFixed(2)} percent`;

    return (
      <View key={`${setIdx}_${item.symbol}_${index}`} style={styles.itemRow}>
        <TouchableOpacity
          activeOpacity={0.65}
          onPress={() => onSelectMarket?.(item.symbol)}
          onPressIn={pauseMarquee}
          onPressOut={resumeMarquee}
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel}
          style={styles.itemTouch}
        >
          {/* Market / Index Name */}
          <Text style={[styles.symbolText, { color: theme.textPrimary }]}>
            {item.symbol}
          </Text>

          {/* Current Value */}
          <Text style={[styles.priceText, { color: theme.textPrimary }]}>
            {formattedPrice}
          </Text>

          {/* Daily Change & Percentage */}
          <View style={styles.changeRow}>
            <Text style={[styles.changeText, { color: changeColor }]}>
              {arrow}
              {sign}
              {item.percentChange.toFixed(2)}%
            </Text>
          </View>
        </TouchableOpacity>

        {/* Separator dot */}
        <Text style={[styles.separator, { color: theme.textMuted }]}>•</Text>
      </View>
    );
  };

  // Loading skeleton state
  if (isLoading) {
    return (
      <View
        style={[
          styles.container,
          {
            backgroundColor: theme.surface,
            borderColor: theme.border,
          },
        ]}
      >
        {/* Subtle Status Pill */}
        <View
          style={[
            styles.statusBadge,
            { backgroundColor: theme.surfaceSubtle, borderRightColor: theme.border },
          ]}
        >
          <View style={[styles.statusDot, { backgroundColor: theme.textMuted }]} />
          <Text style={[styles.statusText, { color: theme.textMuted }]}>
            {isMarketOpen ? 'OPEN' : 'CLOSED'}
          </Text>
        </View>

        {/* Skeleton items */}
        <Animated.View style={[styles.skeletonRow, { opacity: skeletonOpacity }]}>
          {[1, 2, 3, 4].map((key) => (
            <View key={key} style={styles.skeletonItem}>
              <View
                style={[
                  styles.skeletonBox,
                  { width: 50, height: 12, backgroundColor: theme.surfaceSubtle },
                ]}
              />
              <View
                style={[
                  styles.skeletonBox,
                  { width: 60, height: 12, backgroundColor: theme.surfaceSubtle },
                ]}
              />
              <View
                style={[
                  styles.skeletonBox,
                  { width: 42, height: 12, backgroundColor: theme.surfaceSubtle },
                ]}
              />
              <Text style={[styles.separator, { color: theme.textMuted }]}>•</Text>
            </View>
          ))}
        </Animated.View>
      </View>
    );
  }

  // Offline / Empty state
  if (markets.length === 0) {
    return (
      <View
        style={[
          styles.container,
          {
            backgroundColor: theme.surface,
            borderColor: theme.border,
          },
        ]}
      >
        <View
          style={[
            styles.statusBadge,
            { backgroundColor: theme.surfaceSubtle, borderRightColor: theme.border },
          ]}
        >
          <View style={[styles.statusDot, { backgroundColor: theme.textMuted }]} />
          <Text style={[styles.statusText, { color: theme.textMuted }]}>
            {isMarketOpen ? 'OPEN' : 'CLOSED'}
          </Text>
        </View>
        <View style={styles.emptyContainer}>
          <Text style={[styles.emptyText, { color: theme.textMuted }]}>
            Market data unavailable
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: theme.surface,
          borderColor: theme.border,
        },
      ]}
      {...panResponder.panHandlers}
    >
      {/* Pinned Market Status Indicator */}
      <View
        style={[
          styles.statusBadge,
          { backgroundColor: theme.surfaceSubtle, borderRightColor: theme.border },
        ]}
      >
        <View
          style={[
            styles.statusDot,
            { backgroundColor: isMarketOpen ? theme.positive : theme.textMuted },
          ]}
        />
        <Text
          style={[
            styles.statusText,
            { color: isMarketOpen ? theme.positive : theme.textMuted },
          ]}
        >
          {isMarketOpen ? 'LIVE' : 'CLOSED'}
        </Text>
      </View>

      {/* Marquee Track Overflow Hidden Container */}
      <View style={styles.trackContainer}>
        <Animated.View
          style={[
            styles.track,
            {
              transform: [{ translateX }],
            },
          ]}
        >
          {/* Set 0: measured dynamically */}
          <View onLayout={onSetLayout} style={styles.setRow}>
            {markets.map((item, idx) => renderItem(item, idx, 0))}
          </View>

          {/* Set 1: duplicated for seamless continuous scroll */}
          <View style={styles.setRow}>
            {markets.map((item, idx) => renderItem(item, idx, 1))}
          </View>

          {/* Set 2: safety duplicate for wide screens and tablets */}
          <View style={styles.setRow}>
            {markets.map((item, idx) => renderItem(item, idx, 2))}
          </View>
        </Animated.View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    height: 38,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.md,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: spacing.md,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    height: '100%',
    borderRightWidth: 1,
    zIndex: 2,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 5,
  },
  statusText: {
    fontSize: 9,
    fontWeight: typography.weights.bold,
    letterSpacing: 0.4,
  },
  trackContainer: {
    flex: 1,
    height: '100%',
    overflow: 'hidden',
    justifyContent: 'center',
  },
  track: {
    flexDirection: 'row',
    alignItems: 'center',
    height: '100%',
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: '100%',
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: '100%',
  },
  itemTouch: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    height: '100%',
  },
  symbolText: {
    fontSize: 11,
    fontWeight: typography.weights.bold,
    letterSpacing: 0.2,
    marginRight: 6,
  },
  priceText: {
    fontSize: 11,
    fontWeight: typography.weights.semibold,
    marginRight: 6,
  },
  changeRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  changeText: {
    fontSize: 10,
    fontWeight: typography.weights.bold,
  },
  separator: {
    fontSize: 10,
    marginHorizontal: 8,
    opacity: 0.35,
  },
  skeletonRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  skeletonItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  skeletonBox: {
    borderRadius: 4,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  emptyText: {
    fontSize: 11,
    fontWeight: typography.weights.medium,
  },
});
