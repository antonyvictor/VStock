import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  Platform,
  StyleProp,
  TextStyle,
  ViewStyle,
  View,
} from 'react-native';

export interface LoadingDotsTextProps {
  /**
   * Base text label displayed before the looping dots.
   * Defaults to "Loading"
   */
  label?: string;
  /**
   * Font color for the text and dots.
   */
  color?: string;
  /**
   * Additional style for the text.
   */
  style?: StyleProp<TextStyle>;
  /**
   * Additional style for the outer container.
   */
  containerStyle?: StyleProp<ViewStyle>;
  /**
   * Interval in milliseconds for each dot transition.
   * Defaults to 300ms for a lively looping rhythm (. -> .. -> ... -> . -> .. -> ...).
   */
  intervalMs?: number;
}

/**
 * Animated Loading Text with looping dots (. -> .. -> ... -> . -> .. -> ...)
 * Explicitly styled with Poppins font and anchored layout to eliminate horizontal jitter.
 */
export const LoadingDotsText: React.FC<LoadingDotsTextProps> = ({
  label = 'Loading',
  color = '#64748B',
  style,
  containerStyle,
  intervalMs = 300,
}) => {
  const [dots, setDots] = useState<string>('.');

  useEffect(() => {
    let count = 1;
    const timer = setInterval(() => {
      count = (count % 3) + 1;
      setDots('.'.repeat(count));
    }, intervalMs);

    return () => clearInterval(timer);
  }, [intervalMs]);

  return (
    <View style={[styles.container, containerStyle]}>
      <View style={styles.textRow}>
        <Text style={[styles.text, { color }, style]}>
          {label}
        </Text>
        <View style={styles.dotsBox}>
          <Text style={[styles.text, { color }, style]}>
            {dots}
          </Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 14,
  },
  textRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 10, // Optically centers "Loading..." under the candlestick loader
  },
  dotsBox: {
    width: 20,
    alignItems: 'flex-start',
  },
  text: {
    fontFamily: Platform.select({
      ios: 'Poppins-Bold',
      android: 'Poppins-Bold',
      default: 'Poppins-Bold',
    }),
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
});
