import 'react-native-url-polyfill/auto';

import * as SecureStore from 'expo-secure-store';
import { AppState, Platform } from 'react-native';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://afipejmgjkigcbohsxkt.supabase.co';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'sb_publishable_MWi4yR-uw_TfrxJJrKdS1Q_783VTF6Z';

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Missing EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_ANON_KEY. Copy .env.example to .env and configure both values.',
  );
}

const webLocalStorage =
  Platform.OS === 'web' && typeof window !== 'undefined'
    ? window.localStorage
    : undefined;

// Keep browser sessions in localStorage and native sessions in the OS secure store.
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
    storage: Platform.OS === 'web' ? webStorage : {
      getItem: (key: string) => SecureStore.getItemAsync(key),
      setItem: (key: string, value: string) => SecureStore.setItemAsync(key, value),
      removeItem: (key: string) => SecureStore.deleteItemAsync(key),
    },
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
