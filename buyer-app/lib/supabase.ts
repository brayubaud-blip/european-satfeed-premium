import 'react-native-url-polyfill/auto';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState, Platform } from 'react-native';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Missing EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_ANON_KEY. Copy .env.example to .env and configure both values.',
  );
}

const webLocalStorage =
  Platform.OS === 'web' && typeof window !== 'undefined'
    ? window.localStorage
    : undefined;

// Supabase expects an async storage adapter. Wrap browser localStorage so the
// same client configuration works on web and on native platforms.
const webStorage = {
  getItem: async (key: string) => webLocalStorage?.getItem(key) ?? null,
  setItem: async (key: string, value: string) => {
    webLocalStorage?.setItem(key, value);
  },
  removeItem: async (key: string) => {
    webLocalStorage?.removeItem(key);
  },
};

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: Platform.OS === 'web' ? webStorage : AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// Native apps should refresh tokens only while foregrounded.
// Register this listener once for the lifetime of the app process.
if (Platform.OS !== 'web') {
  if (AppState.currentState === 'active') {
    supabase.auth.startAutoRefresh();
  }

  AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      supabase.auth.startAutoRefresh();
    } else {
      supabase.auth.stopAutoRefresh();
    }
  });
}
