import React, { useState } from 'react';
import {
  View,
  Text,
  Modal,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import { useApp } from '../context/AppContext';
import { colors, darkColors } from '../theme/colors';
import { typography, radius, spacing } from '../theme';
import { CloseIcon } from './Icons';
import { fetchFinnhubQuote } from '../services/finnhubApi';

interface ApiKeyModalProps {
  visible: boolean;
  onClose: () => void;
}

export const ApiKeyModal: React.FC<ApiKeyModalProps> = ({ visible, onClose }) => {
  const { isDarkMode, apiKey, setApiKey, isLiveMode, refreshAllLiveQuotes } = useApp();
  const theme = isDarkMode ? darkColors : colors;

  const [inputKey, setInputKey] = useState(apiKey);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    success: boolean;
    message: string;
  } | null>(null);

  React.useEffect(() => {
    if (visible) {
      setInputKey(apiKey);
      setTestResult(null);
    }
  }, [visible, apiKey]);

  const handleSave = async () => {
    const trimmed = inputKey.trim();
    setApiKey(trimmed);
    if (trimmed && trimmed !== 'YOUR_FREE_FINNHUB_KEY') {
      await refreshAllLiveQuotes();
    }
    onClose();
  };

  const handleTestConnection = async () => {
    const keyToTest = inputKey.trim();
    if (!keyToTest || keyToTest === 'YOUR_FREE_FINNHUB_KEY') {
      setTestResult({
        success: false,
        message: 'Please enter a valid Finnhub API key to test.',
      });
      return;
    }

    setTesting(true);
    setTestResult(null);

    const quote = await fetchFinnhubQuote('AAPL', keyToTest);
    setTesting(false);

    if (quote && quote.c > 0) {
      setTestResult({
        success: true,
        message: `Connection successful! AAPL Live Price: $${quote.c.toFixed(2)} (${quote.dp >= 0 ? '+' : ''}${quote.dp.toFixed(2)}%)`,
      });
    } else {
      setTestResult({
        success: false,
        message: 'Could not fetch quote from Finnhub. Please verify your API key or check your connection.',
      });
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent={true}
      statusBarTranslucent={true}
      onRequestClose={onClose}
    >
      <View style={[styles.backdrop, { backgroundColor: theme.overlay }]}>
        <View
          style={[
            styles.modalCard,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
            },
          ]}
        >
          {/* Header */}
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: theme.textPrimary }]}>
                Finnhub API Settings
              </Text>
              <Text style={[styles.subtitle, { color: theme.textMuted }]}>
                Connect to live real-time stock quotes
              </Text>
            </View>
            <TouchableOpacity
              style={[styles.closeBtn, { backgroundColor: theme.surfaceSubtle }]}
              onPress={onClose}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              accessibilityRole="button"
              accessibilityLabel="Close settings"
            >
              <CloseIcon color={theme.textPrimary} size={16} />
            </TouchableOpacity>
          </View>

          {/* Status Badge */}
          <View
            style={[
              styles.statusBanner,
              {
                backgroundColor: isLiveMode ? theme.positiveBg : theme.surfaceSubtle,
                borderColor: isLiveMode ? theme.positiveBorder : theme.border,
              },
            ]}
          >
            <Text
              style={[
                styles.statusText,
                { color: isLiveMode ? theme.positive : theme.textMuted },
              ]}
            >
              Status: {isLiveMode ? '🟢 LIVE (Finnhub Connected)' : '⚪ DEMO / OFFLINE MODE'}
            </Text>
          </View>

          {/* API Info */}
          <View style={[styles.infoBox, { backgroundColor: theme.surfaceSubtle }]}>
            <Text style={[styles.infoTitle, { color: theme.textSecondary }]}>
              Endpoint Format:
            </Text>
            <Text style={[styles.infoCode, { color: theme.accent }]}>
              https://finnhub.io/api/v1/quote?symbol=AAPL&token=...
            </Text>
          </View>

          {/* Key Input */}
          <Text style={[styles.label, { color: theme.textPrimary }]}>
            Finnhub API Key
          </Text>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: theme.surfaceSubtle,
                borderColor: theme.border,
                color: theme.textPrimary,
              },
            ]}
            value={inputKey}
            onChangeText={(text) => {
              setInputKey(text);
              setTestResult(null);
            }}
            placeholder="Paste your Finnhub API Key here"
            placeholderTextColor={theme.textMuted}
            autoCapitalize="none"
            autoCorrect={false}
          />

          {/* Test result message */}
          {testResult && (
            <View
              style={[
                styles.resultBox,
                {
                  backgroundColor: testResult.success
                    ? theme.positiveBg
                    : theme.negativeBg,
                  borderColor: testResult.success
                    ? theme.positiveBorder
                    : theme.negativeBorder,
                },
              ]}
            >
              <Text
                style={[
                  styles.resultText,
                  {
                    color: testResult.success ? theme.positive : theme.negative,
                  },
                ]}
              >
                {testResult.message}
              </Text>
            </View>
          )}

          {/* Action buttons */}
          <View style={styles.btnRow}>
            <TouchableOpacity
              style={[
                styles.testBtn,
                { borderColor: theme.border, backgroundColor: theme.surfaceSubtle },
              ]}
              onPress={handleTestConnection}
              disabled={testing}
              activeOpacity={0.7}
            >
              {testing ? (
                <ActivityIndicator size="small" color={theme.accent} />
              ) : (
                <Text style={[styles.testBtnText, { color: theme.accent }]}>
                  Test with AAPL
                </Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.saveBtn, { backgroundColor: theme.primary }]}
              onPress={handleSave}
              activeOpacity={0.8}
            >
              <Text style={[styles.saveBtnText, { color: theme.textInverse }]}>
                Save Key
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.base,
  },
  modalCard: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: spacing.lg,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.md,
  },
  title: {
    fontSize: typography.sizes.lg,
    fontWeight: typography.weights.bold,
  },
  subtitle: {
    fontSize: typography.sizes.xs,
    marginTop: 2,
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusBanner: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    marginBottom: spacing.md,
  },
  statusText: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.bold,
  },
  infoBox: {
    padding: spacing.sm,
    borderRadius: radius.md,
    marginBottom: spacing.md,
  },
  infoTitle: {
    fontSize: 10,
    fontWeight: typography.weights.semibold,
    marginBottom: 2,
  },
  infoCode: {
    fontSize: 10,
    fontFamily: 'monospace',
  },
  label: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.bold,
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  input: {
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    height: 46,
    fontSize: typography.sizes.sm,
    marginBottom: spacing.md,
  },
  resultBox: {
    padding: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    marginBottom: spacing.md,
  },
  resultText: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.semibold,
  },
  btnRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: spacing.xs,
  },
  testBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: radius.md,
    borderWidth: 1,
    marginRight: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 120,
  },
  testBtnText: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.bold,
  },
  saveBtn: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.bold,
  },
});
