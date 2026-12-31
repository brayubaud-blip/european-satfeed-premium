import React, { useEffect, useState } from 'react';
import { Alert, Linking, SafeAreaView, StatusBar, StyleSheet } from 'react-native';
import Login from './src/pages/Login';
import Profile from './src/pages/Profile';
import Download from './src/pages/Download';
import { supabase } from './lib/supabase';

type Screen = 'login' | 'profile' | 'download';

export default function App() {
  const [screen, setScreen] = useState<Screen>('login');
  const [authBusy, setAuthBusy] = useState(false);

  const acceptHandoff = async (url: string) => {
    if (authBusy) return;
    let ticket: string | null = null;
    try {
      ticket = new URL(url).searchParams.get('ticket');
    } catch {
      return;
    }
    if (!ticket) return;

    setAuthBusy(true);
    try {
      const redeemed = await supabase.functions.invoke('buyer-native-handoff', {
        body: { action: 'redeem', ticket },
      });
      const tokenHash = (redeemed.data as { token_hash?: string } | null)?.token_hash;
      if (redeemed.error || !tokenHash) throw new Error('The secure app handoff expired. Sign in again.');

      const verified = await supabase.auth.verifyOtp({
        token_hash: tokenHash,
        type: 'magiclink',
      });
      if (verified.error || !verified.data.session) throw new Error('The secure sign-in could not be completed.');

      const access = await supabase.rpc('buyer_get_my_access_state');
      const state = access.data as {
        linked?: boolean; verified?: boolean; approved?: boolean;
        gmail_approved?: boolean; role?: string;
      } | null;
      const owner = state?.role === 'owner';
      if (access.error || state?.linked !== true || state?.verified !== true ||
          (!owner && (state?.approved !== true || state?.gmail_approved !== true)) ||
          (owner && state?.gmail_approved !== true)) {
        await supabase.auth.signOut();
        throw new Error('This account is not approved for Buyer App access.');
      }
      setScreen('profile');
    } catch (error) {
      Alert.alert('Sign-in failed', error instanceof Error ? error.message : 'Please try again.');
      setScreen('login');
    } finally {
      setAuthBusy(false);
    }
  };

  useEffect(() => {
    let active = true;
    const restoreSession = async () => {
      const { data } = await supabase.auth.getSession();
      if (!active || !data.session) return;
      const access = await supabase.rpc('buyer_get_my_access_state');
      const state = access.data as {
        linked?: boolean; verified?: boolean; approved?: boolean;
        gmail_approved?: boolean; role?: string;
      } | null;
      const owner = state?.role === 'owner';
      if (!access.error && state?.linked === true && state?.verified === true &&
          (owner ? state?.gmail_approved === true : state?.approved === true && state?.gmail_approved === true)) {
        if (active) setScreen('profile');
      } else {
        await supabase.auth.signOut();
      }
    };
    const subscription = Linking.addEventListener('url', ({ url }) => { void acceptHandoff(url); });
    Linking.getInitialURL().then(url => {
      if (url) return acceptHandoff(url);
      return restoreSession();
    }).catch(() => restoreSession());
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
    setScreen('login');
  };

  return (
    <SafeAreaView style={s.root}>
      <StatusBar barStyle="light-content" />
      {screen === 'login' && <Login busy={authBusy} />}
      {screen === 'profile' && (
        <Profile onSignOut={signOut} onDownload={() => setScreen('download')} />
      )}
      {screen === 'download' && (
        <Download onContinueWithTelegram={() => setScreen('login')} onBack={() => setScreen('profile')} />
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({ root: { flex: 1, backgroundColor: '#080F20' } });
