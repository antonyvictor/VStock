import React, { useEffect, useRef } from 'react';
import { View, Animated, StyleSheet } from 'react-native';
import { colors, darkColors } from '../theme/colors';
import { radius, spacing } from '../theme';
import { useApp } from '../context/AppContext';

import { CandlestickLoader } from './CandlestickLoader';

interface SkeletonLoaderProps {
  type?: 'card' | 'graph' | 'index' | 'listItem' | 'text' | 'candlestick';
  height?: number;
  width?: number | string;
}

export const SkeletonLoader: React.FC<SkeletonLoaderProps> = ({
  type = 'card',
  height,
  width,
}) => {
  const { isDarkMode } = useApp();
  const theme = isDarkMode ? darkColors : colors;
  const pulseAnim = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 0.8,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0.3,
          duration: 800,
          useNativeDriver: true,
        }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, [pulseAnim]);

  const baseStyle = {
    backgroundColor: theme.skeletonBase,
    opacity: pulseAnim,
  };

  if (type === 'candlestick') {
    return (
      <View
        style={{
          height: height || 120,
          width: width || '100%',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: 'transparent',
        }}
      >
        <CandlestickLoader size="medium" color={isDarkMode ? '#FFFFFF' : '#000000'} />
      </View>
    );
  }

  if (type === 'graph') {
    return (
      <View
        style={[
          styles.graphContainer,
          {
            height: height || 220,
            backgroundColor: theme.surface,
            borderColor: theme.border,
          },
        ]}
      >
        <Animated.View
          style={[
            baseStyle,
            {
              width: '40%',
              height: 18,
              borderRadius: radius.sm,
              marginBottom: spacing.md,
            },
          ]}
        />
        <Animated.View
          style={[
            baseStyle,
            {
              width: '100%',
              height: '65%',
              borderRadius: radius.md,
            },
          ]}
        />
      </View>
    );
  }

  if (type === 'index') {
    return (
      <View
        style={[
          styles.indexContainer,
          {
            backgroundColor: theme.surface,
            borderColor: theme.border,
          },
        ]}
      >
        <Animated.View
          style={[baseStyle, { width: 70, height: 16, borderRadius: radius.sm }]}
        />
        <Animated.View
          style={[
            baseStyle,
            { width: 110, height: 24, borderRadius: radius.sm, marginVertical: 8 },
          ]}
        />
        <Animated.View
          style={[baseStyle, { width: 90, height: 14, borderRadius: radius.sm }]}
        />
      </View>
    );
  }

  if (type === 'listItem') {
    return (
      <View
        style={[
          styles.listItemContainer,
          {
            backgroundColor: theme.surface,
            borderBottomColor: theme.border,
          },
        ]}
      >
        <View style={{ flex: 1 }}>
          <Animated.View
            style={[baseStyle, { width: 90, height: 16, borderRadius: radius.sm }]}
          />
          <Animated.View
            style={[
              baseStyle,
              { width: 140, height: 12, borderRadius: radius.sm, marginTop: 6 },
            ]}
          />
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Animated.View
            style={[baseStyle, { width: 70, height: 16, borderRadius: radius.sm }]}
          />
          <Animated.View
            style={[
              baseStyle,
              { width: 50, height: 18, borderRadius: radius.sm, marginTop: 6 },
            ]}
          />
        </View>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.cardContainer,
        {
          width: (width as any) || 160,
          height: height || 120,
          backgroundColor: theme.surface,
          borderColor: theme.border,
        },
      ]}
    >
      <Animated.View
        style={[baseStyle, { width: 70, height: 16, borderRadius: radius.sm }]}
      />
      <Animated.View
        style={[
          baseStyle,
          { width: 100, height: 12, borderRadius: radius.sm, marginTop: 4 },
        ]}
      />
      <Animated.View
        style={[
          baseStyle,
          { width: 80, height: 20, borderRadius: radius.sm, marginTop: 20 },
        ]}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  graphContainer: {
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    justifyContent: 'space-between',
  },
  indexContainer: {
    flex: 1,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    marginHorizontal: 4,
  },
  listItemContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.base,
    borderBottomWidth: 1,
  },
  cardContainer: {
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    marginRight: spacing.md,
  },
});
