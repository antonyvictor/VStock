import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  ScrollView,
  Platform,
  StyleSheet,
  ActivityIndicator,
  Image,
} from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';
import { useAppInsets } from '../../hooks/useAppInsets';
import { colors, darkColors } from '../../theme/colors';
import { typography, radius, spacing } from '../../theme';

interface ForgotPasswordScreenProps {
  onNavigateLogin: () => void;
}

export const ForgotPasswordScreen: React.FC<ForgotPasswordScreenProps> = ({
  onNavigateLogin,
}) => {
  const { headerPaddingTop, safeBottom } = useAppInsets();
  const { isDarkMode } = useApp();
  const theme = isDarkMode ? darkColors : colors;
  const { resetPassword } = useAuth();

  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);

  const handleResetPassword = async () => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setErrorMessage('Please enter your email address.');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);

    const result = await resetPassword(trimmedEmail);
    setIsLoading(false);

    if (result.success) {
      setIsSuccess(true);
    } else {
      setErrorMessage(result.error || 'Failed to send reset email. Please try again.');
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <KeyboardAvoidingView
        style={styles.keyboardAvoid}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingTop: headerPaddingTop + 24, paddingBottom: safeBottom + 24 },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Back button */}
          <TouchableOpacity
            style={[styles.backButton, { backgroundColor: isDarkMode ? '#1E293B' : '#F1F5F9' }]}
            onPress={onNavigateLogin}
            activeOpacity={0.7}
          >
            <Text style={[styles.backButtonText, { color: theme.textPrimary }]}>← Back</Text>
          </TouchableOpacity>

          {/* Header & Branding */}
          <View style={styles.brandContainer}>
            <Image
              source={require('../../assets/vstock_logo.png')}
              style={styles.brandLogo}
              resizeMode="contain"
            />
            <Text style={[styles.title, { color: theme.textPrimary }]}>Reset Password</Text>
            <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
              Enter your registered email and we will send you instructions to reset your password.
            </Text>
          </View>

          {/* Success State */}
          {isSuccess ? (
            <View
              style={[
                styles.successCard,
                {
                  backgroundColor: isDarkMode ? '#064E3B' : '#ECFDF5',
                  borderColor: isDarkMode ? '#059669' : '#10B981',
                },
              ]}
            >
              <Text style={styles.successIcon}>✉️</Text>
              <Text style={[styles.successTitle, { color: isDarkMode ? '#A7F3D0' : '#065F46' }]}>
                Check Your Email
              </Text>
              <Text style={[styles.successBody, { color: isDarkMode ? '#D1FAE5' : '#047857' }]}>
                We have sent password reset instructions to:
              </Text>
              <Text
                style={[styles.successEmail, { color: isDarkMode ? '#FFFFFF' : '#065F46' }]}
                numberOfLines={1}
              >
                {email.trim()}
              </Text>
              <Text style={[styles.successSubtext, { color: isDarkMode ? '#A7F3D0' : '#047857' }]}>
                Follow the link in that email to set a new password. If you don't see it within a few minutes, check your spam folder.
              </Text>

              <TouchableOpacity
                style={[styles.primaryButton, { backgroundColor: theme.accent, marginTop: spacing.md }]}
                onPress={onNavigateLogin}
                activeOpacity={0.8}
              >
                <Text style={styles.primaryButtonText}>Back to Log In</Text>
              </TouchableOpacity>
            </View>
          ) : (
            /* Input Card */
            <View
              style={[
                styles.formCard,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                },
              ]}
            >
              {/* Error Message */}
              {errorMessage && (
                <View
                  style={[
                    styles.errorBanner,
                    {
                      backgroundColor: isDarkMode ? '#450A0A' : '#FEF2F2',
                      borderColor: isDarkMode ? '#991B1B' : '#FCA5A5',
                    },
                  ]}
                >
                  <Text style={styles.errorIcon}>⚠️</Text>
                  <Text style={[styles.errorText, { color: isDarkMode ? '#FCA5A5' : '#DC2626' }]}>
                    {errorMessage}
                  </Text>
                </View>
              )}

              {/* Email Input */}
              <View style={styles.inputGroup}>
                <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>Email Address</Text>
                <View
                  style={[
                    styles.inputWrapper,
                    {
                      backgroundColor: isDarkMode ? '#0F172A' : '#F8FAFC',
                      borderColor: theme.border,
                    },
                  ]}
                >
                  <TextInput
                    style={[styles.textInput, { color: theme.textPrimary }]}
                    placeholder="name@example.com"
                    placeholderTextColor={theme.textMuted}
                    value={email}
                    onChangeText={(val) => {
                      setEmail(val);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    autoCorrect={false}
                    editable={!isLoading}
                  />
                </View>
              </View>

              {/* Reset Button */}
              <TouchableOpacity
                style={[
                  styles.primaryButton,
                  { backgroundColor: theme.accent },
                  isLoading && styles.buttonDisabled,
                ]}
                onPress={handleResetPassword}
                disabled={isLoading}
                activeOpacity={0.8}
              >
                {isLoading ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.primaryButtonText}>Send Reset Instructions</Text>
                )}
              </TouchableOpacity>

              {/* Back to Login Link */}
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={onNavigateLogin}
                disabled={isLoading}
                activeOpacity={0.7}
              >
                <Text style={[styles.cancelButtonText, { color: theme.textSecondary }]}>
                  Remember your password?{' '}
                  <Text style={{ color: theme.accent, fontFamily: typography.fonts.bold }}>
                    Log In
                  </Text>
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  keyboardAvoid: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
  },
  backButton: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.full,
    marginBottom: spacing.md,
  },
  backButtonText: {
    fontFamily: typography.fonts.medium,
    fontSize: typography.sizes.sm,
  },
  brandContainer: {
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  brandLogo: {
    width: 80,
    height: 80,
    borderRadius: 40,
    marginBottom: spacing.sm,
    overflow: 'hidden',
  },
  title: {
    fontFamily: typography.fonts.bold,
    fontSize: typography.sizes.xl,
    marginBottom: spacing.xs,
    textAlign: 'center',
  },
  subtitle: {
    fontFamily: typography.fonts.regular,
    fontSize: typography.sizes.sm,
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: spacing.sm,
  },
  formCard: {
    borderRadius: radius.xl,
    padding: spacing.lg,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    marginBottom: spacing.md,
  },
  errorIcon: {
    fontSize: 16,
    marginRight: spacing.xs,
  },
  errorText: {
    flex: 1,
    fontFamily: typography.fonts.medium,
    fontSize: typography.sizes.xs,
    lineHeight: 18,
  },
  inputGroup: {
    marginBottom: spacing.lg,
  },
  inputLabel: {
    fontFamily: typography.fonts.medium,
    fontSize: typography.sizes.xs,
    marginBottom: 6,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    height: 48,
  },
  textInput: {
    flex: 1,
    fontFamily: typography.fonts.regular,
    fontSize: typography.sizes.sm,
    paddingVertical: 0,
  },
  primaryButton: {
    height: 48,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.xs,
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 3,
  },
  buttonDisabled: {
    opacity: 0.65,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontFamily: typography.fonts.bold,
    fontSize: typography.sizes.sm,
  },
  cancelButton: {
    marginTop: spacing.md,
    paddingVertical: spacing.xs,
    alignItems: 'center',
  },
  cancelButtonText: {
    fontFamily: typography.fonts.regular,
    fontSize: typography.sizes.xs,
  },
  successCard: {
    borderRadius: radius.xl,
    padding: spacing.xl,
    borderWidth: 1,
    alignItems: 'center',
  },
  successIcon: {
    fontSize: 48,
    marginBottom: spacing.md,
  },
  successTitle: {
    fontFamily: typography.fonts.bold,
    fontSize: typography.sizes.lg,
    marginBottom: spacing.xs,
    textAlign: 'center',
  },
  successBody: {
    fontFamily: typography.fonts.regular,
    fontSize: typography.sizes.sm,
    textAlign: 'center',
    marginBottom: 4,
  },
  successEmail: {
    fontFamily: typography.fonts.bold,
    fontSize: typography.sizes.sm,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  successSubtext: {
    fontFamily: typography.fonts.regular,
    fontSize: typography.sizes.xs,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: spacing.md,
  },
});
