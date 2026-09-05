import './src/theme/initFonts';
import React, { useState } from 'react';
import { StatusBar, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';
import { AppProvider, useApp } from './src/context/AppContext';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { NavigationProvider } from './src/navigation/NavigationContext';
import { AppNavigator } from './src/navigation/AppNavigator';
import { AuthNavigator } from './src/screens/auth/AuthNavigator';
import { SplashScreen } from './src/components/SplashScreen';
import { CandlestickLoader } from './src/components/CandlestickLoader';

import { ToastProvider } from './src/context/ToastContext';

function MainApp() {
  const { isDarkMode } = useApp();
  const { user, loading: isAuthLoading } = useAuth();
  const [isSplashVisible, setIsSplashVisible] = useState(true);
  const [isInitialLoading, setIsInitialLoading] = useState(false);

  const handleSplashFinish = () => {
    setIsSplashVisible(false);
    setIsInitialLoading(true);
    setTimeout(() => {
      setIsInitialLoading(false);
    }, 2200); // 2.2s smooth entrance transition matching full Candlestick jump & dot loops
  };

  if (isSplashVisible) {
    return <SplashScreen onFinish={handleSplashFinish} />;
  }

  if (isInitialLoading || isAuthLoading) {
    return (
      <View
        style={[
          styles.loaderContainer,
          { backgroundColor: isDarkMode ? '#0F172A' : '#F8FAFC' },
        ]}
      >
        <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} />
        <CandlestickLoader
          size="medium"
          color={isDarkMode ? '#FFFFFF' : '#000000'}
          loadingText="Loading"
          textColor={isDarkMode ? '#94A3B8' : '#64748B'}
        />
      </View>
    );
  }

  // Unauthenticated: Show Login / Signup / Forgot Password flow
  if (!user) {
    return (
      <View style={styles.container}>
        <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} />
        <AuthNavigator />
      </View>
    );
  }

  // Authenticated: Show full existing VStock app
  return (
    <View style={styles.container}>
      <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} />
      <AppNavigator />
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <ToastProvider>
        <AuthProvider>
          <AppProvider>
            <NavigationProvider>
              <MainApp />
            </NavigationProvider>
          </AppProvider>
        </AuthProvider>
      </ToastProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loaderContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

