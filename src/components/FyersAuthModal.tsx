import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Modal,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Linking,
  Alert,
} from 'react-native';
import { colors, darkColors } from '../theme/colors';
import { typography, radius, spacing } from '../theme';
import { useApp } from '../context/AppContext';
import { fyersAuth } from '../services/fyersAuth';
import { fyersApi } from '../services/fyersApi';
import { fyersWebSocket } from '../services/fyersWebSocket';

interface FyersAuthModalProps {
  visible: boolean;
  onClose: () => void;
}

export const FyersAuthModal: React.FC<FyersAuthModalProps> = ({ visible, onClose }) => {
  const { isDarkMode, isFyersConnected, setFyersConnected, refreshFyersQuotes } = useApp();
  const theme = isDarkMode ? darkColors : colors;

  const [inputCode, setInputCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [testResult, setTestResult] = useState<{
    success?: boolean;
    message?: string;
  } | null>(null);

  useEffect(() => {
    if (visible) {
      setTestResult(null);
      fyersAuth.getAccessToken().then((token) => {
        if (token) {
          setInputCode(token);
        }
      });
    }
  }, [visible]);

  const handleOpenLogin = async () => {
    const url = fyersAuth.getLoginUrl();
    try {
      await Linking.openURL(url);
      setTestResult({
        message: 'Browser opened. Log in, copy the auth code from the redirect URL, and paste it below.',
      });
    } catch (err: any) {
      console.warn('Direct openURL error:', err);
      try {
        const supported = await Linking.canOpenURL(url);
        if (supported) {
          await Linking.openURL(url);
          return;
        }
      } catch {}
      Alert.alert(
        'Unable to Open Browser',
        'Could not open the browser automatically. Please open this link in Chrome or your web browser:\n\n' + url,
        [{ text: 'OK' }]
      );
    }
  };

  const handleConnect = async () => {
    let code = inputCode.trim();
    if (!code) {
      setTestResult({ success: false, message: 'Please enter an auth code or access token.' });
      return;
    }

    // Auto-extract auth_code if user pasted a full redirect URL
    if (code.includes('auth_code=')) {
      const match = code.match(/[?&]auth_code=([^&]+)/);
      if (match && match[1]) {
        code = decodeURIComponent(match[1]);
        setInputCode(code);
      }
    }

    setLoading(true);
    setTestResult(null);

    try {
      let finalAccessToken: string | null = null;

      // 1. First attempt to exchange as authorization code
      // FYERS auth codes are single-use tokens that exchange for a 24-hour access token
      const authRes = await fyersAuth.validateAuthCode(code);
      if (authRes.success && authRes.token) {
        finalAccessToken = authRes.token;
      } else {
        // 2. If validateAuthCode failed, check if it is already a direct 24h access token
        await fyersAuth.setAccessToken(code);
        const testQuotes = await fyersApi.getQuotes(['NSE:TCS-EQ']);
        if (testQuotes['NSE:TCS-EQ']?.v) {
          finalAccessToken = code;
        } else {
          // Both failed -> Invalid or expired
          await fyersAuth.clearAccessToken();
          setFyersConnected(false);
          setTestResult({
            success: false,
            message:
              authRes.error ||
              'Invalid or expired auth code / token. Please tap Step 1 to login and get a fresh auth code.',
          });
          setLoading(false);
          return;
        }
      }

      // Save valid access token
      await fyersAuth.setAccessToken(finalAccessToken);

      // 3. Verify real-time quote reception
      const quotes = await fyersApi.getQuotes(['NSE:TCS-EQ', 'NSE:NIFTY50-INDEX', 'BSE:SENSEX-INDEX']);
      const tcsQuote = quotes['NSE:TCS-EQ'];

      if (tcsQuote && tcsQuote.v) {
        setFyersConnected(true);
        await refreshFyersQuotes();
        fyersWebSocket.connect();
        setTestResult({
          success: true,
          message: `Connected! Live TCS: ₹${tcsQuote.v.lp.toFixed(2)} (${tcsQuote.v.chp >= 0 ? '+' : ''}${tcsQuote.v.chp.toFixed(2)}%)`,
        });
      } else {
        setFyersConnected(false);
        setTestResult({
          success: false,
          message: 'Connected to FYERS, but unable to retrieve live quote data. Check market hours or permissions.',
        });
      }
    } catch (err: any) {
      setFyersConnected(false);
      setTestResult({
        success: false,
        message: err.message || 'Connection test failed. Verify credentials.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleDisconnect = async () => {
    await fyersAuth.clearAccessToken();
    setFyersConnected(false);
    setInputCode('');
    setTestResult({ success: false, message: 'Disconnected. Falling back to Demo Data.' });
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent={true}
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          activeOpacity={1}
          onPress={onClose}
        />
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
            <View>
              <Text style={[styles.title, { color: theme.textPrimary }]}>
                FYERS API v3 Integration
              </Text>
              <Text style={[styles.subtitle, { color: theme.textMuted }]}>
                Connect for real-time Indian market prices
              </Text>
            </View>
            <TouchableOpacity
              style={[styles.closeBtn, { backgroundColor: theme.surfaceSubtle }]}
              onPress={onClose}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            >
              <Text style={[styles.closeBtnText, { color: theme.textSecondary }]}>✕</Text>
            </TouchableOpacity>
          </View>

          {/* Connection Status Badge */}
          <View
            style={[
              styles.statusBanner,
              {
                backgroundColor: isFyersConnected ? theme.positiveBg : theme.surfaceSubtle,
                borderColor: isFyersConnected ? theme.positiveBorder : theme.border,
              },
            ]}
          >
            <View
              style={[
                styles.statusDot,
                { backgroundColor: isFyersConnected ? theme.positive : theme.textMuted },
              ]}
            />
            <Text
              style={[
                styles.statusText,
                { color: isFyersConnected ? theme.positive : theme.textMuted },
              ]}
            >
              {isFyersConnected ? '🟢 FYERS LIVE (Authenticated)' : '○ DEMO DATA (Mock Fallback)'}
            </Text>
          </View>

          {/* Step 1: Open Login */}
          <TouchableOpacity
            style={[styles.loginButton, { backgroundColor: theme.accent }]}
            onPress={handleOpenLogin}
            activeOpacity={0.8}
          >
            <Text style={styles.loginButtonText}>1. Open FYERS Login URL ↗</Text>
          </TouchableOpacity>

          {/* Step 2: Paste Code or Token */}
          <View style={styles.inputContainer}>
            <View style={styles.inputLabelRow}>
              <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>
                2. Paste Auth Code from Browser:
              </Text>
              {inputCode.length > 0 && (
                <TouchableOpacity
                  onPress={() => {
                    setInputCode('');
                    setTestResult(null);
                  }}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Text style={[styles.clearText, { color: theme.negative }]}>
                    Clear ✕
                  </Text>
                </TouchableOpacity>
              )}
            </View>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: theme.background,
                  borderColor: theme.border,
                  color: theme.textPrimary,
                },
              ]}
              placeholder="Paste auth_code or eyJ..."
              placeholderTextColor={theme.textMuted}
              value={inputCode}
              onChangeText={setInputCode}
              autoCapitalize="none"
              autoCorrect={false}
              multiline
            />
          </View>

          {/* Test/Status Result Message */}
          {testResult && (
            <View
              style={[
                styles.resultCard,
                {
                  backgroundColor: testResult.success ? theme.positiveBg : theme.negativeBg,
                  borderColor: testResult.success ? theme.positiveBorder : theme.negativeBorder,
                },
              ]}
            >
              <Text
                style={[
                  styles.resultText,
                  { color: testResult.success ? theme.positive : theme.negative },
                ]}
              >
                {testResult.message}
              </Text>
            </View>
          )}

          {/* Action Buttons */}
          <View style={styles.buttonRow}>
            {isFyersConnected ? (
              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: theme.surfaceSubtle, borderColor: theme.border, borderWidth: 1 }]}
                onPress={handleDisconnect}
                activeOpacity={0.7}
              >
                <Text style={[styles.actionBtnText, { color: theme.negative }]}>Disconnect</Text>
              </TouchableOpacity>
            ) : null}

            <TouchableOpacity
              style={[styles.actionBtn, styles.primaryBtn, { backgroundColor: theme.primary }]}
              onPress={handleConnect}
              disabled={loading}
              activeOpacity={0.8}
            >
              {loading ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryBtnText}>Connect & Test</Text>
              )}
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
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    borderRadius: radius.xl,
    padding: spacing.lg,
    borderWidth: 1,
    elevation: 8,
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
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    marginBottom: spacing.md,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: spacing.sm,
  },
  statusText: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.bold,
  },
  loginButton: {
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  loginButtonText: {
    color: '#FFFFFF',
    fontWeight: typography.weights.bold,
    fontSize: typography.sizes.sm,
  },
  inputContainer: {
    marginBottom: spacing.md,
  },
  inputLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  inputLabel: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.semibold,
  },
  clearText: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.bold,
  },
  input: {
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
    fontSize: typography.sizes.sm,
    minHeight: 70,
    textAlignVertical: 'top',
  },
  resultCard: {
    padding: spacing.sm,
    borderRadius: radius.sm,
    borderWidth: 1,
    marginBottom: spacing.md,
  },
  resultText: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.medium,
  },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
  },
  actionBtn: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnText: {
    fontWeight: typography.weights.bold,
    fontSize: typography.sizes.sm,
  },
  primaryBtn: {
    flex: 1,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontWeight: typography.weights.bold,
    fontSize: typography.sizes.sm,
  },
});
