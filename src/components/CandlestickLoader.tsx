import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  Animated,
  StyleSheet,
  Easing,
  Platform,
  StyleProp,
  ViewStyle,
} from 'react-native';
import { TRADER_ASSETS } from '../assets/loader/traderAssets';

export interface CandlestickLoaderProps {
  /**
   * Loader size variant:
   * - 'small': Compact (50x44), ideal for buttons and inline indicators
   * - 'medium': Standard (76x64), ideal for cards and section loading
   * - 'large': Prominent (104x88), ideal for full-screen loading states
   * - or a custom numeric scale (e.g. 0.85)
   */
  size?: 'small' | 'medium' | 'large' | number;
  /**
   * Color for the candlestick bars and character silhouette.
   * Defaults to '#000000' (solid black as requested).
   */
  color?: string;
  /**
   * Additional container styling
   */
  style?: StyleProp<ViewStyle>;
  /**
   * Optional loading text displayed underneath the loader,
   * with dots natively synchronized to the candlestick jump phases.
   */
  loadingText?: string | boolean;
  /**
   * Optional color for the loading text. Defaults to the loader color.
   */
  textColor?: string;
}

const SCALE_MAP = {
  small: 0.65,
  medium: 1.0,
  large: 1.35,
};

// Candle positions relative to container center (0)
const C1_X = -26;
const C2_X = 0;
const C3_X = 26;

// Candle body heights and tops
const C1_BODY_HEIGHT = 18;
const C1_WICK_HEIGHT = 36;
const C2_BODY_HEIGHT = 28;
const C2_WICK_HEIGHT = 50;
const C3_BODY_HEIGHT = 40;
const C3_WICK_HEIGHT = 64;

// Candle top baseline positions (for trader feet placement)
const C1_TOP = -28;
const C2_TOP = -38;
const C3_TOP = -50;

/**
 * Unified timeline definition ensuring inputRange and outputRange
 * always have identical lengths across all animated channels.
 */
const TIMELINE = [
  // Phase 1: on C1, jump to C2
  { t: 0.00, x: C1_X, y: C1_TOP,      scaleX: 1.00, scaleY: 1.00, rot: '0deg',  stand: 1, run: 0, c1Scale: 1.00, c2Scale: 1.00, c3Scale: 1.00 },
  { t: 0.04, x: C1_X, y: C1_TOP + 2,  scaleX: 1.15, scaleY: 0.85, rot: '2deg',  stand: 1, run: 0, c1Scale: 0.94, c2Scale: 1.00, c3Scale: 1.00 }, // crouch
  { t: 0.09, x: -19,  y: C1_TOP - 10, scaleX: 0.90, scaleY: 1.14, rot: '12deg', stand: 0, run: 1, c1Scale: 1.02, c2Scale: 1.00, c3Scale: 1.00 }, // launch
  { t: 0.16, x: -13,  y: C2_TOP - 16, scaleX: 0.95, scaleY: 1.05, rot: '8deg',  stand: 0, run: 1, c1Scale: 1.00, c2Scale: 1.00, c3Scale: 1.00 }, // apex
  { t: 0.24, x: -5,   y: C2_TOP - 4,  scaleX: 1.00, scaleY: 1.00, rot: '2deg',  stand: 0, run: 1, c1Scale: 1.00, c2Scale: 1.00, c3Scale: 1.00 }, // falling
  { t: 0.28, x: C2_X, y: C2_TOP + 2,  scaleX: 1.16, scaleY: 0.84, rot: '0deg',  stand: 1, run: 0, c1Scale: 1.00, c2Scale: 0.92, c3Scale: 1.00 }, // land impact
  { t: 0.32, x: C2_X, y: C2_TOP,      scaleX: 1.00, scaleY: 1.00, rot: '0deg',  stand: 1, run: 0, c1Scale: 1.00, c2Scale: 1.03, c3Scale: 1.00 }, // settle on C2

  // Phase 2: on C2, jump to C3
  { t: 0.36, x: C2_X, y: C2_TOP + 2,  scaleX: 1.14, scaleY: 0.86, rot: '2deg',  stand: 1, run: 0, c1Scale: 1.00, c2Scale: 0.94, c3Scale: 1.00 }, // crouch
  { t: 0.41, x: 7,    y: C2_TOP - 10, scaleX: 0.90, scaleY: 1.14, rot: '14deg', stand: 0, run: 1, c1Scale: 1.00, c2Scale: 1.02, c3Scale: 1.00 }, // launch
  { t: 0.48, x: 13,   y: C3_TOP - 18, scaleX: 0.95, scaleY: 1.05, rot: '10deg', stand: 0, run: 1, c1Scale: 1.00, c2Scale: 1.00, c3Scale: 1.00 }, // apex
  { t: 0.56, x: 21,   y: C3_TOP - 5,  scaleX: 1.00, scaleY: 1.00, rot: '4deg',  stand: 0, run: 1, c1Scale: 1.00, c2Scale: 1.00, c3Scale: 1.00 }, // falling
  { t: 0.60, x: C3_X, y: C3_TOP + 2,  scaleX: 1.16, scaleY: 0.84, rot: '0deg',  stand: 1, run: 0, c1Scale: 1.00, c2Scale: 1.00, c3Scale: 0.92 }, // land impact
  { t: 0.64, x: C3_X, y: C3_TOP,      scaleX: 1.00, scaleY: 1.00, rot: '0deg',  stand: 1, run: 0, c1Scale: 1.00, c2Scale: 1.00, c3Scale: 1.03 }, // settle on C3

  // Phase 3: Leap from C3 back to C1
  { t: 0.68, x: C3_X, y: C3_TOP + 2,  scaleX: 1.14, scaleY: 0.86, rot: '3deg',  stand: 1, run: 0, c1Scale: 1.00, c2Scale: 1.00, c3Scale: 0.94 }, // crouch
  { t: 0.73, x: 19,   y: C3_TOP - 14, scaleX: 0.88, scaleY: 1.16, rot: '16deg', stand: 0, run: 1, c1Scale: 1.00, c2Scale: 1.00, c3Scale: 1.02 }, // high launch
  { t: 0.81, x: 0,    y: C3_TOP - 24, scaleX: 0.95, scaleY: 1.05, rot: '8deg',  stand: 0, run: 1, c1Scale: 0.96, c2Scale: 0.96, c3Scale: 0.97 }, // grand apex
  { t: 0.88, x: -18,  y: C2_TOP - 16, scaleX: 1.00, scaleY: 1.00, rot: '3deg',  stand: 0, run: 1, c1Scale: 0.92, c2Scale: 1.00, c3Scale: 1.00 }, // descending to C1
  { t: 0.94, x: C1_X, y: C1_TOP + 2,  scaleX: 1.16, scaleY: 0.84, rot: '0deg',  stand: 1, run: 0, c1Scale: 0.92, c2Scale: 1.00, c3Scale: 1.00 }, // land impact C1
  { t: 1.00, x: C1_X, y: C1_TOP,      scaleX: 1.00, scaleY: 1.00, rot: '0deg',  stand: 1, run: 0, c1Scale: 1.00, c2Scale: 1.00, c3Scale: 1.00 }, // settle on C1 (== t=0.00)
];

const inputTimes = TIMELINE.map((k) => k.t);

export const CandlestickLoader: React.FC<CandlestickLoaderProps> = ({
  size = 'medium',
  color = '#000000',
  style,
  loadingText,
  textColor,
}) => {
  const scale = typeof size === 'number' ? size : (SCALE_MAP[size] || 1.0);
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(anim, {
        toValue: 1,
        duration: 2200, // 2.2s for optimal fluid human physics and trading cadence
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    loop.start();
    return () => loop.stop();
  }, [anim]);

  // Derived interpolations — mathematically guaranteed to match inputTimes.length (19)
  const traderX = anim.interpolate({
    inputRange: inputTimes,
    outputRange: TIMELINE.map((k) => k.x),
  });

  const traderY = anim.interpolate({
    inputRange: inputTimes,
    outputRange: TIMELINE.map((k) => k.y),
  });

  const traderScaleX = anim.interpolate({
    inputRange: inputTimes,
    outputRange: TIMELINE.map((k) => k.scaleX),
  });

  const traderScaleY = anim.interpolate({
    inputRange: inputTimes,
    outputRange: TIMELINE.map((k) => k.scaleY),
  });

  const traderRotate = anim.interpolate({
    inputRange: inputTimes,
    outputRange: TIMELINE.map((k) => k.rot),
  });

  const standOpacity = anim.interpolate({
    inputRange: inputTimes,
    outputRange: TIMELINE.map((k) => k.stand),
  });

  const runOpacity = anim.interpolate({
    inputRange: inputTimes,
    outputRange: TIMELINE.map((k) => k.run),
  });

  const candle1ScaleY = anim.interpolate({
    inputRange: inputTimes,
    outputRange: TIMELINE.map((k) => k.c1Scale),
  });

  const candle2ScaleY = anim.interpolate({
    inputRange: inputTimes,
    outputRange: TIMELINE.map((k) => k.c2Scale),
  });

  const candle3ScaleY = anim.interpolate({
    inputRange: inputTimes,
    outputRange: TIMELINE.map((k) => k.c3Scale),
  });

  const dot2Opacity = anim.interpolate({
    inputRange: [0, 0.27, 0.28, 0.93, 0.94, 1],
    outputRange: [0, 0, 1, 1, 0, 0],
  });

  const dot3Opacity = anim.interpolate({
    inputRange: [0, 0.59, 0.60, 0.93, 0.94, 1],
    outputRange: [0, 0, 1, 1, 0, 0],
  });

  const resolvedTextColor = textColor || color;
  const labelText = typeof loadingText === 'string' ? loadingText : 'Loading';

  return (
    <View style={[styles.root, style]}>
      <View
        style={[
          styles.container,
          {
            transform: [{ scale }],
          },
        ]}
      >
      {/* 3 Candlestick Bars */}
      <View style={styles.chartStage}>
        {/* Candle 1 (Left - Lower) */}
        <Animated.View
          style={[
            styles.candleWrapper,
            {
              left: 42 + C1_X - 7,
              height: C1_WICK_HEIGHT,
              transform: [{ scaleY: candle1ScaleY }],
            },
          ]}
        >
          <View style={[styles.wick, { backgroundColor: color, height: C1_WICK_HEIGHT }]} />
          <View
            style={[
              styles.candleBody,
              {
                backgroundColor: color,
                height: C1_BODY_HEIGHT,
                top: (C1_WICK_HEIGHT - C1_BODY_HEIGHT) / 2,
              },
            ]}
          />
        </Animated.View>

        {/* Candle 2 (Center - Medium) */}
        <Animated.View
          style={[
            styles.candleWrapper,
            {
              left: 42 + C2_X - 7,
              height: C2_WICK_HEIGHT,
              transform: [{ scaleY: candle2ScaleY }],
            },
          ]}
        >
          <View style={[styles.wick, { backgroundColor: color, height: C2_WICK_HEIGHT }]} />
          <View
            style={[
              styles.candleBody,
              {
                backgroundColor: color,
                height: C2_BODY_HEIGHT,
                top: (C2_WICK_HEIGHT - C2_BODY_HEIGHT) / 2,
              },
            ]}
          />
        </Animated.View>

        {/* Candle 3 (Right - High) */}
        <Animated.View
          style={[
            styles.candleWrapper,
            {
              left: 42 + C3_X - 7,
              height: C3_WICK_HEIGHT,
              transform: [{ scaleY: candle3ScaleY }],
            },
          ]}
        >
          <View style={[styles.wick, { backgroundColor: color, height: C3_WICK_HEIGHT }]} />
          <View
            style={[
              styles.candleBody,
              {
                backgroundColor: color,
                height: C3_BODY_HEIGHT,
                top: (C3_WICK_HEIGHT - C3_BODY_HEIGHT) / 2,
              },
            ]}
          />
        </Animated.View>

        {/* Animated Trader Character */}
        <Animated.View
          style={[
            styles.traderContainer,
            {
              transform: [
                { translateX: traderX },
                { translateY: traderY },
                { rotate: traderRotate },
                { scaleX: traderScaleX },
                { scaleY: traderScaleY },
              ],
            },
          ]}
        >
          {/* Grounded / Landing Pose */}
          <Animated.Image
            source={{ uri: TRADER_ASSETS.stand }}
            style={[
              styles.traderImage,
              {
                tintColor: color,
                opacity: standOpacity,
              },
            ]}
            resizeMode="contain"
          />

          {/* Airborne / Striding Pose */}
          <Animated.Image
            source={{ uri: TRADER_ASSETS.run }}
            style={[
              styles.traderImage,
              {
                tintColor: color,
                opacity: runOpacity,
              },
            ]}
            resizeMode="contain"
          />
        </Animated.View>
      </View>
    </View>

    {loadingText ? (
      <View style={styles.textRow}>
        <Text style={[styles.loadingText, { color: resolvedTextColor }]}>
          {labelText}
        </Text>
        <View style={styles.dotsRow}>
          <View>
            <Text style={[styles.loadingText, { color: resolvedTextColor }]}>.</Text>
          </View>
          <Animated.View style={{ opacity: dot2Opacity }}>
            <Text style={[styles.loadingText, { color: resolvedTextColor }]}>.</Text>
          </Animated.View>
          <Animated.View style={{ opacity: dot3Opacity }}>
            <Text style={[styles.loadingText, { color: resolvedTextColor }]}>.</Text>
          </Animated.View>
        </View>
      </View>
    ) : null}
  </View>
);
};

const styles = StyleSheet.create({
  root: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  container: {
    width: 84,
    height: 72,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  textRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 14,
    paddingLeft: 6,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  loadingText: {
    fontFamily: Platform.select({
      ios: 'Poppins-Bold',
      android: 'Poppins-Bold',
      default: 'Poppins-Bold',
    }),
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  chartStage: {
    width: 84,
    height: 72,
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 4,
  },
  candleWrapper: {
    width: 14,
    position: 'absolute',
    bottom: 4,
    alignItems: 'center',
    justifyContent: 'center',
    transformOrigin: 'bottom',
  },
  wick: {
    width: 2,
    borderRadius: 1,
    position: 'absolute',
  },
  candleBody: {
    width: 14,
    borderRadius: 2.5,
    position: 'absolute',
  },
  traderContainer: {
    position: 'absolute',
    bottom: 4,
    left: 42 - 9, // Center horizontally on reference candle
    width: 18,
    height: 26,
    alignItems: 'center',
    justifyContent: 'flex-end',
    transformOrigin: 'bottom center',
  },
  traderImage: {
    position: 'absolute',
    width: 18,
    height: 26,
    bottom: 0,
  },
});
