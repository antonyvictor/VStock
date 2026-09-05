import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { colors, darkColors } from '../theme/colors';
import { typography, radius, spacing } from '../theme';
import { useApp } from '../context/AppContext';

interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title = 'Unable to load market data',
  message = 'Please check your internet connection and try again.',
  onRetry,
}) => {
  const { isDarkMode } = useApp();
  const theme = isDarkMode ? darkColors : colors;

  return (
    <View style={styles.container}>
      <View style={[styles.iconCircle, { backgroundColor: theme.negativeBg }]}>
        <Text style={[styles.icon, { color: theme.negative }]}>⚠️</Text>
      </View>

      <Text style={[styles.title, { color: theme.textPrimary }]}>{title}</Text>

      <Text style={[styles.message, { color: theme.textMuted }]}>{message}</Text>

      {onRetry && (
        <TouchableOpacity
          style={[styles.retryBtn, { backgroundColor: theme.primary }]}
          onPress={onRetry}
          activeOpacity={0.8}
        >
          <Text style={[styles.retryText, { color: theme.textInverse }]}>Retry</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.xl,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.base,
  },
  icon: {
    fontSize: 28,
  },
  title: {
    fontSize: typography.sizes.md,
    fontWeight: typography.weights.bold,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  message: {
    fontSize: typography.sizes.sm,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: spacing.lg,
    maxWidth: 280,
  },
  retryBtn: {
    paddingVertical: 10,
    paddingHorizontal: 28,
    borderRadius: radius.md,
    elevation: 2,
  },
  retryText: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.bold,
  },
});
