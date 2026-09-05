import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Keyboard, Platform } from 'react-native';
import { useAppInsets } from '../hooks/useAppInsets';
import { TabName } from '../types';
import { useNavigation } from './NavigationContext';
import { useApp } from '../context/AppContext';
import { HomeIcon, SearchIcon, CompareIcon, StarIcon, AIIcon } from '../components/Icons';
import { colors, darkColors, typography } from '../theme';

export const BottomNavBar: React.FC = () => {
  const { bottomBarPadding } = useAppInsets();
  const { activeTab, switchTab } = useNavigation();
  const { watchlist, comparisonStocks, isDarkMode } = useApp();
  const theme = isDarkMode ? darkColors : colors;

  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, () => setIsKeyboardVisible(true));
    const hideSub = Keyboard.addListener(hideEvent, () => setIsKeyboardVisible(false));

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  if (isKeyboardVisible) {
    return null;
  }

  const tabs: { key: TabName; label: string; renderIcon: (active: boolean) => React.ReactNode; badge?: string | number }[] = [
    {
      key: 'home',
      label: 'Home',
      renderIcon: (active) => (
        <HomeIcon color={active ? theme.accent : theme.textMuted} size={22} focused={active} />
      ),
    },
    {
      key: 'search',
      label: 'Search',
      renderIcon: (active) => (
        <SearchIcon color={active ? theme.accent : theme.textMuted} size={22} focused={active} />
      ),
    },
    {
      key: 'ai',
      label: 'VStock AI',
      renderIcon: (active) => (
        <AIIcon color={active ? theme.accent : theme.textMuted} size={22} focused={active} />
      ),
    },
    {
      key: 'compare',
      label: 'Compare',
      badge: comparisonStocks.length > 0 ? comparisonStocks.length : undefined,
      renderIcon: (active) => (
        <CompareIcon color={active ? theme.accent : theme.textMuted} size={22} focused={active} />
      ),
    },
    {
      key: 'watchlist',
      label: 'Watchlist',
      badge: watchlist.length > 0 ? watchlist.length : undefined,
      renderIcon: (active) => (
        <StarIcon
          color={active ? theme.accent : theme.textMuted}
          size={22}
          filled={active}
        />
      ),
    },
  ];

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: theme.surface,
          borderTopColor: theme.border,
          paddingBottom: bottomBarPadding,
        },
      ]}
    >
      {tabs.map((tab) => {
        const isActive = activeTab === tab.key;
        return (
          <TouchableOpacity
            key={tab.key}
            style={styles.tabItem}
            onPress={() => switchTab(tab.key)}
            activeOpacity={0.7}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            accessibilityLabel={tab.label}
          >
            <View style={styles.iconWrapper}>
              {tab.renderIcon(isActive)}
              {tab.badge !== undefined && (
                <View
                  style={[
                    styles.badge,
                    {
                      backgroundColor: isActive ? theme.accent : theme.primaryMuted,
                    },
                  ]}
                >
                  <Text style={styles.badgeText}>{tab.badge}</Text>
                </View>
              )}
            </View>
            <Text
              style={[
                styles.tabLabel,
                {
                  color: isActive ? theme.accent : theme.textMuted,
                  fontWeight: isActive ? typography.weights.bold : typography.weights.medium,
                },
              ]}
            >
              {tab.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingTop: 8,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  iconWrapper: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  tabLabel: {
    fontSize: typography.sizes.xs,
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -8,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '700',
  },
});
