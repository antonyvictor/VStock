import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from '@env';

const supabaseUrl = (SUPABASE_URL || '').trim();
const supabasePublishableKey = (SUPABASE_PUBLISHABLE_KEY || '').trim();

if (!supabaseUrl || !supabasePublishableKey) {
  console.warn(
    '[Supabase] Warning: SUPABASE_URL or SUPABASE_PUBLISHABLE_KEY is not defined in .env!'
  );
}

/**
 * Production-ready Supabase Client for React Native CLI.
 * Configured with persistent sessions stored in AsyncStorage,
 * auto-refreshing JWT tokens, and disabled browser URL detection.
 */
export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
