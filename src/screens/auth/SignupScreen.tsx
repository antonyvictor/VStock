import React, { useState, useRef } from 'react';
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
import { useToast } from '../../context/ToastContext';
import { useAppInsets } from '../../hooks/useAppInsets';
import { colors, darkColors } from '../../theme/colors';
import { typography, radius, spacing } from '../../theme';

interface SignupScreenProps {
  onNavigateLogin: () => void;
}

export const SignupScreen: React.FC<SignupScreenProps> = ({ onNavigateLogin }) => {
  const { headerPaddingTop, safeBottom } = useAppInsets();
  const { isDarkMode } = useApp();
  const theme = isDarkMode ? darkColors : colors;
  const { signUp } = useAuth();
  const { showToast } = useToast();

  // Step 1 or 2
  const [step, setStep] = useState<1 | 2>(1);

  // Step 1 fields
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');

  // Step 2 fields
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // State
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSuccessConfirmation, setIsSuccessConfirmation] = useState(false);
  const isSubmittingRef = useRef<boolean>(false);

  // Validate Step 1
  const validateStep1 = (): boolean => {
    const cleanFirst = firstName.trim();
    if (!cleanFirst) {
      setErrorMessage('Please enter your first name');
      return false;
    }

    const cleanLast = lastName.trim();
    if (!cleanLast) {
      setErrorMessage('Please enter your last name');
      return false;
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setErrorMessage('Please enter your email');
      return false;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      setErrorMessage('Please enter a valid email address');
      return false;
    }

    return true;
  };

  // Validate Step 2
  const validateStep2 = (): boolean => {
    if (!password) {
      setErrorMessage('Please enter your new password');
      return false;
    }

    if (password.length < 6) {
      setErrorMessage('Password must be at least 6 characters long.');
      return false;
    }

    if (!confirmPassword) {
      setErrorMessage('Please confirm your password');
      return false;
    }

    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match');
      return false;
    }

    return true;
  };

  // Next button handler (Step 1 -> Step 2)
  const handleNext = () => {
    if (validateStep1()) {
      setErrorMessage(null);
      setStep(2);
    }
  };

  // Previous button handler (Step 2 -> Step 1)
  const handlePrevious = () => {
    setErrorMessage(null);
    setStep(1);
  };

  // Submit handler (Step 2 "Create Account")
  const handleCreateAccount = async () => {
    if (isLoading || isSubmittingRef.current) return;
    if (!validateStep2()) return;

    isSubmittingRef.current = true;
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const result = await signUp(
        email.trim(),
        password,
        firstName.trim(),
        lastName.trim()
      );

      if (!result.success) {
        setErrorMessage(result.error || 'Failed to create account. Please try again.');
      } else {
        // Show success toast
        showToast({
          type: 'success',
          message: 'Account created successfully',
          duration: 3500,
        });

        if (result.needsEmailConfirmation) {
          setIsSuccessConfirmation(true);
        } else {
          // Immediately redirect specifically to Login screen
          onNavigateLogin();
        }
      }
    } finally {
      isSubmittingRef.current = false;
      setIsLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: theme.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={0}
    >
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: headerPaddingTop + spacing.base,
            paddingBottom: safeBottom + spacing.xl,
          },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Brand Header */}
        <View style={styles.brandContainer}>
          <Image
            source={require('../../assets/vstock_logo.png')}
            style={styles.brandLogo}
            resizeMode="contain"
          />
          <Text style={[styles.brandTitle, { color: theme.textPrimary }]}>VStock</Text>
          <Text style={[styles.brandSubtitle, { color: theme.textMuted }]}>
            Create your account
          </Text>
        </View>

        {/* Success Confirmation Card (if email verification is required) */}
        {isSuccessConfirmation ? (
          <View
            style={[
              styles.card,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
              },
            ]}
          >
            <View style={styles.successIconContainer}>
              <Text style={{ fontSize: 40 }}>✉️</Text>
            </View>
            <Text
              style={[
                styles.cardTitle,
                { color: theme.textPrimary, textAlign: 'center', marginTop: spacing.sm },
              ]}
            >
              Check Your Email
            </Text>
            <Text
              style={[
                styles.cardSubtitle,
                { color: theme.textMuted, textAlign: 'center', marginVertical: spacing.md },
              ]}
            >
              Account created successfully! Please check your email inbox at{' '}
              <Text style={{ fontWeight: 'bold', color: theme.textPrimary }}>
                {email.trim()}
              </Text>{' '}
              to confirm your account before logging in.
            </Text>

            <TouchableOpacity
              style={[styles.primaryBtn, { backgroundColor: theme.accent }]}
              onPress={onNavigateLogin}
              activeOpacity={0.8}
            >
              <Text style={styles.primaryBtnText}>Back to Log In</Text>
            </TouchableOpacity>
          </View>
        ) : (
          /* 2-Step Sign Up Card */
          <View
            style={[
              styles.card,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
              },
            ]}
          >
            {/* Step Progress Indicator */}
            <View style={styles.stepperContainer}>
              <View style={styles.stepperHeader}>
                <Text style={[styles.stepperStepText, { color: theme.accent }]}>
                  Step {step} of 2
                </Text>
                <Text style={[styles.stepperTitleText, { color: theme.textSecondary }]}>
                  {step === 1 ? 'Personal Information' : 'Create Password'}
                </Text>
              </View>

              {/* Progress Bar */}
              <View
                style={[
                  styles.progressBarBackground,
                  { backgroundColor: isDarkMode ? '#1E293B' : '#E2E8F0' },
                ]}
              >
                <View
                  style={[
                    styles.progressBarFill,
                    {
                      backgroundColor: theme.accent,
                      width: step === 1 ? '50%' : '100%',
                    },
                  ]}
                />
              </View>
            </View>

            {/* Title & Subtitle */}
            <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
              {step === 1 ? 'Get Started' : 'Create your password'}
            </Text>
            <Text style={[styles.cardSubtitle, { color: theme.textMuted }]}>
              {step === 1
                ? 'Enter your personal details to begin setting up your account'
                : 'Set up a secure password to protect your VStock account'}
            </Text>

            {/* Error Banner */}
            {errorMessage && (
              <View style={[styles.errorBanner, { backgroundColor: theme.negativeBg }]}>
                <Text style={[styles.errorText, { color: theme.negative }]}>
                  {errorMessage}
                </Text>
              </View>
            )}

            {/* STEP 1: PERSONAL INFORMATION */}
            {step === 1 && (
              <View>
                {/* First Name Field */}
                <View style={styles.inputGroup}>
                  <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>
                    First Name
                  </Text>
                  <TextInput
                    style={[
                      styles.textInput,
                      {
                        backgroundColor: theme.surfaceSubtle,
                        borderColor: theme.border,
                        color: theme.textPrimary,
                      },
                    ]}
                    placeholder="Please enter your first name"
                    placeholderTextColor={theme.textMuted}
                    value={firstName}
                    onChangeText={(text) => {
                      setFirstName(text);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    autoCapitalize="words"
                    autoCorrect={false}
                    cursorColor={theme.accent}
                    selectionColor={theme.accent + '33'}
                  />
                </View>

                {/* Last Name Field */}
                <View style={styles.inputGroup}>
                  <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>
                    Last Name
                  </Text>
                  <TextInput
                    style={[
                      styles.textInput,
                      {
                        backgroundColor: theme.surfaceSubtle,
                        borderColor: theme.border,
                        color: theme.textPrimary,
                      },
                    ]}
                    placeholder="Please enter your last name"
                    placeholderTextColor={theme.textMuted}
                    value={lastName}
                    onChangeText={(text) => {
                      setLastName(text);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    autoCapitalize="words"
                    autoCorrect={false}
                    cursorColor={theme.accent}
                    selectionColor={theme.accent + '33'}
                  />
                </View>

                {/* Email Field */}
                <View style={styles.inputGroup}>
                  <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>
                    Email
                  </Text>
                  <TextInput
                    style={[
                      styles.textInput,
                      {
                        backgroundColor: theme.surfaceSubtle,
                        borderColor: theme.border,
                        color: theme.textPrimary,
                      },
                    ]}
                    placeholder="Please enter your email"
                    placeholderTextColor={theme.textMuted}
                    value={email}
                    onChangeText={(text) => {
                      setEmail(text);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="email-address"
                    cursorColor={theme.accent}
                    selectionColor={theme.accent + '33'}
                  />
                </View>

                {/* Next Button */}
                <TouchableOpacity
                  style={[
                    styles.primaryBtn,
                    {
                      backgroundColor: theme.accent,
                    },
                  ]}
                  onPress={handleNext}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityLabel="Next step"
                >
                  <Text style={styles.primaryBtnText}>Next</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* STEP 2: PASSWORD CREATION */}
            {step === 2 && (
              <View>
                {/* Password Field */}
                <View style={styles.inputGroup}>
                  <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>
                    Password (min 6 chars)
                  </Text>
                  <View
                    style={[
                      styles.passwordInputContainer,
                      {
                        backgroundColor: theme.surfaceSubtle,
                        borderColor: theme.border,
                      },
                    ]}
                  >
                    <TextInput
                      style={[
                        styles.passwordTextInput,
                        {
                          color: theme.textPrimary,
                        },
                      ]}
                      placeholder="Please enter your new password"
                      placeholderTextColor={theme.textMuted}
                      value={password}
                      onChangeText={(text) => {
                        setPassword(text);
                        if (errorMessage) setErrorMessage(null);
                      }}
                      secureTextEntry={!showPassword}
                      autoCapitalize="none"
                      autoCorrect={false}
                      editable={!isLoading}
                      cursorColor={theme.accent}
                      selectionColor={theme.accent + '33'}
                    />
                    <TouchableOpacity
                      style={styles.eyeBtn}
                      onPress={() => setShowPassword(!showPassword)}
                      activeOpacity={0.7}
                    >
                      <Text style={styles.eyeIcon}>{showPassword ? '👁️' : '🔒'}</Text>
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Confirm Password Field */}
                <View style={styles.inputGroup}>
                  <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>
                    Confirm Password
                  </Text>
                  <View
                    style={[
                      styles.passwordInputContainer,
                      {
                        backgroundColor: theme.surfaceSubtle,
                        borderColor: theme.border,
                      },
                    ]}
                  >
                    <TextInput
                      style={[
                        styles.passwordTextInput,
                        {
                          color: theme.textPrimary,
                        },
                      ]}
                      placeholder="Please confirm your password"
                      placeholderTextColor={theme.textMuted}
                      value={confirmPassword}
                      onChangeText={(text) => {
                        setConfirmPassword(text);
                        if (errorMessage) setErrorMessage(null);
                      }}
                      secureTextEntry={!showConfirmPassword}
                      autoCapitalize="none"
                      autoCorrect={false}
                      editable={!isLoading}
                      cursorColor={theme.accent}
                      selectionColor={theme.accent + '33'}
                    />
                    <TouchableOpacity
                      style={styles.eyeBtn}
                      onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                      activeOpacity={0.7}
                    >
                      <Text style={styles.eyeIcon}>
                        {showConfirmPassword ? '👁️' : '🔒'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Action Buttons: Previous & Create Account */}
                <View style={styles.buttonRow}>
                  <TouchableOpacity
                    style={[
                      styles.previousBtn,
                      {
                        backgroundColor: theme.surfaceSubtle,
                        borderColor: theme.border,
                      },
                    ]}
                    onPress={handlePrevious}
                    disabled={isLoading}
                    activeOpacity={0.7}
                    accessibilityRole="button"
                    accessibilityLabel="Return to previous step"
                  >
                    <Text style={[styles.previousBtnText, { color: theme.textPrimary }]}>
                      Previous
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.createAccountBtn,
                      {
                        backgroundColor: theme.accent,
                        opacity: isLoading ? 0.7 : 1,
                      },
                    ]}
                    onPress={handleCreateAccount}
                    disabled={isLoading}
                    activeOpacity={0.8}
                    accessibilityRole="button"
                    accessibilityLabel="Create account"
                  >
                    {isLoading ? (
                      <ActivityIndicator color="#FFFFFF" size="small" />
                    ) : (
                      <Text style={styles.primaryBtnText}>Create Account</Text>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>
        )}

        {/* Footer Navigation to Log In */}
        {!isSuccessConfirmation && (
          <View style={styles.footerRow}>
            <Text style={[styles.footerText, { color: theme.textMuted }]}>
              Already have an account?{' '}
            </Text>
            <TouchableOpacity
              onPress={onNavigateLogin}
              activeOpacity={0.7}
              disabled={isLoading}
            >
              <Text style={[styles.footerLink, { color: theme.accent }]}>Log In</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: spacing.base,
    justifyContent: 'center',
  },
  brandContainer: {
    alignItems: 'center',
    marginBottom: spacing.base,
  },
  brandLogo: {
    width: 76,
    height: 76,
    borderRadius: 38,
    marginBottom: spacing.xs,
    overflow: 'hidden',
  },
  brandTitle: {
    fontSize: typography.sizes.xxl,
    fontWeight: typography.weights.heavy,
    letterSpacing: -0.5,
  },
  brandSubtitle: {
    fontSize: typography.sizes.sm,
    marginTop: 2,
    textAlign: 'center',
  },
  card: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: spacing.lg,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
  },
  stepperContainer: {
    marginBottom: spacing.md,
  },
  stepperHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  stepperStepText: {
    fontSize: typography.sizes.xs,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  stepperTitleText: {
    fontSize: typography.sizes.xs,
    fontWeight: '500',
  },
  progressBarBackground: {
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
    width: '100%',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 2,
  },
  cardTitle: {
    fontSize: typography.sizes.lg,
    fontWeight: typography.weights.bold,
  },
  cardSubtitle: {
    fontSize: typography.sizes.xs,
    marginTop: 4,
    marginBottom: spacing.base,
  },
  successIconContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.sm,
  },
  errorBanner: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    marginBottom: spacing.md,
  },
  errorText: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.medium,
  },
  inputGroup: {
    marginBottom: spacing.md,
  },
  inputLabel: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.semibold,
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  textInput: {
    height: 48,
    borderRadius: radius.lg,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    fontSize: typography.sizes.base,
    textAlignVertical: 'center',
    includeFontPadding: false,
  },
  passwordInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    borderRadius: radius.lg,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
  },
  passwordTextInput: {
    flex: 1,
    height: '100%',
    fontSize: typography.sizes.base,
    paddingVertical: 0,
    textAlignVertical: 'center',
    includeFontPadding: false,
  },
  eyeBtn: {
    padding: spacing.xs,
  },
  eyeIcon: {
    fontSize: 16,
  },
  primaryBtn: {
    height: 48,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.sm,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.bold,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  previousBtn: {
    flex: 1,
    height: 48,
    borderRadius: radius.lg,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previousBtnText: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.semibold,
  },
  createAccountBtn: {
    flex: 2,
    height: 48,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: spacing.lg,
  },
  footerText: {
    fontSize: typography.sizes.sm,
  },
  footerLink: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.bold,
  },
});
