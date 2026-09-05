import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { BackHandler } from 'react-native';
import { TabName, RootScreen } from '../types';

interface NavigationContextType {
  activeTab: TabName;
  screen: RootScreen;
  selectedStockSymbol: string | null;
  switchTab: (tab: TabName) => void;
  navigateToStock: (symbol: string) => void;
  goBack: () => boolean;
}

const NavigationContext = createContext<NavigationContextType | undefined>(undefined);

export const NavigationProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [activeTab, setActiveTab] = useState<TabName>('home');
  const [screen, setScreen] = useState<RootScreen>('MainTabs');
  const [selectedStockSymbol, setSelectedStockSymbol] = useState<string | null>(null);

  const screenRef = React.useRef(screen);
  screenRef.current = screen;
  const activeTabRef = React.useRef(activeTab);
  activeTabRef.current = activeTab;

  const switchTab = useCallback((tab: TabName) => {
    setActiveTab(tab);
    setScreen('MainTabs');
  }, []);

  const navigateToStock = useCallback((symbol: string) => {
    setSelectedStockSymbol(symbol.toUpperCase());
    setScreen('StockDetails');
  }, []);

  const goBack = useCallback((): boolean => {
    if (screenRef.current === 'StockDetails') {
      setScreen('MainTabs');
      return true; // handled
    }
    if (activeTabRef.current !== 'home') {
      setActiveTab('home');
      return true; // handled
    }
    return false; // let system exit
  }, []);

  // Android hardware back button handler
  useEffect(() => {
    const onBackPress = () => {
      return goBack();
    };

    const subscription = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => subscription.remove();
  }, [goBack]);

  return (
    <NavigationContext.Provider
      value={{
        activeTab,
        screen,
        selectedStockSymbol,
        switchTab,
        navigateToStock,
        goBack,
      }}
    >
      {children}
    </NavigationContext.Provider>
  );
};

export function useNavigation(): NavigationContextType {
  const context = useContext(NavigationContext);
  if (!context) {
    throw new Error('useNavigation must be used within a NavigationProvider');
  }
  return context;
}
