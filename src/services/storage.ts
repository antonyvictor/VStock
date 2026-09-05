import AsyncStorage from '@react-native-async-storage/async-storage';

// In-memory fallback in case AsyncStorage encounters any runtime native issue
const memoryStorage: Record<string, string> = {};

export const STORAGE_KEYS = {
  ACCESS_TOKEN: '@stockcompare_fyers_token',
  WATCHLIST: '@stockcompare_watchlist',
  COMPARE: '@stockcompare_compare',
  LAST_AUTH_TIME: '@stockcompare_last_auth_time',
  AI_CHAT_HISTORY: '@stockcompare_ai_chat_history',
  THEME_MODE: '@stockcompare_theme_mode',
  getUserWatchlistKey: (userId: string) => `@stockcompare_watchlist_${userId}`,
  getUserCompareKey: (userId: string) => `@stockcompare_compare_${userId}`,
};

export const storage = {
  async getItem(key: string): Promise<string | null> {
    try {
      const val = await AsyncStorage.getItem(key);
      if (val !== null) {
        memoryStorage[key] = val;
        return val;
      }
    } catch {
      // Fallback to memory
    }
    return memoryStorage[key] ?? null;
  },

  async setItem(key: string, value: string): Promise<void> {
    memoryStorage[key] = value;
    try {
      await AsyncStorage.setItem(key, value);
    } catch {
      // Retained in memory storage
    }
  },

  async removeItem(key: string): Promise<void> {
    delete memoryStorage[key];
    try {
      await AsyncStorage.removeItem(key);
    } catch {
      // Removed from memory storage
    }
  },

  async getJSON<T>(key: string, defaultValue: T): Promise<T> {
    try {
      const raw = await this.getItem(key);
      if (!raw) return defaultValue;
      return JSON.parse(raw) as T;
    } catch {
      return defaultValue;
    }
  },

  async setJSON<T>(key: string, value: T): Promise<void> {
    try {
      const raw = JSON.stringify(value);
      await this.setItem(key, raw);
    } catch {
      // Ignore serialization error
    }
  },
};
