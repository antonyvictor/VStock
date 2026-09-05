import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useNavigation } from './NavigationContext';
import { BottomNavBar } from './BottomNavBar';
import { HomeScreen } from '../screens/HomeScreen';
import { SearchScreen } from '../screens/SearchScreen';
import { CompareScreen } from '../screens/CompareScreen';
import { WatchlistScreen } from '../screens/WatchlistScreen';
import { StockDetailsScreen } from '../screens/StockDetailsScreen';
import { VStockAIScreen } from '../screens/VStockAIScreen';
import { useApp } from '../context/AppContext';
import { colors, darkColors } from '../theme/colors';

export const AppNavigator: React.FC = () => {
  const { screen, activeTab } = useNavigation();
  const { isDarkMode } = useApp();
  const theme = isDarkMode ? darkColors : colors;

  if (screen === 'StockDetails') {
    return (
      <View style={[styles.container, { backgroundColor: theme.background }]}>
        <StockDetailsScreen />
      </View>
    );
  }

  const renderCurrentTab = () => {
    switch (activeTab) {
      case 'home':
        return <HomeScreen />;
      case 'search':
        return <SearchScreen />;
      case 'ai':
        return <VStockAIScreen />;
      case 'compare':
        return <CompareScreen />;
      case 'watchlist':
        return <WatchlistScreen />;
      default:
        return <HomeScreen />;
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <View style={styles.screenContent}>{renderCurrentTab()}</View>
      <BottomNavBar />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  screenContent: {
    flex: 1,
  },
});
