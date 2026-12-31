import React, { useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, Text, View } from 'react-native';
import { BrandLogo } from '../components/branding/Branding';
import { ActionButton } from '../components/shared/UI';
import { C } from '../theme';

const PORTAL_URL = 'https://european-satfeed-premium.satfeed.workers.dev/app-download/?native=1';

export default function Login({ busy = false }: { busy?: boolean }) {
  const [opening, setOpening] = useState(false);
  const [message, setMessage] = useState('');

  const continueWithTelegram = async () => {
    if (opening || busy) return;
    setOpening(true);
    setMessage('');
    try {
      await Linking.openURL(PORTAL_URL);
    } catch {
      setMessage('The secure sign-in page could not be opened.');
    } finally {
      setOpening(false);
    }
  };

  return (
    <View style={s.root}>
      <BrandLogo />
      <View style={s.card}>
        <Text style={s.eyebrow}>MEMBER ACCESS</Text>
        <Text style={s.title}>Sign in</Text>
        <Text style={s.copy}>Verify your Telegram identity and confirmed Gmail in the secure member portal. Your verified session will return to this app.</Text>
        <ActionButton title="CONTINUE WITH TELEGRAM →" onPress={continueWithTelegram} busy={opening || busy} />
        {opening && <ActivityIndicator color={C.blue} style={{ marginTop: 16 }} />}
        {!!message && <Text style={s.error}>{message}</Text>}
      </View>
      <Text style={s.footer}>EUROPEAN SATFEED PREMIUM</Text>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, justifyContent: 'center', padding: 22, gap: 30, width: '100%', maxWidth: 560, alignSelf: 'center' },
  card: { backgroundColor: C.surface, borderColor: C.line, borderWidth: 1, borderRadius: 22, padding: 22 },
  eyebrow: { color: C.yellow, fontSize: 9, fontWeight: '900', letterSpacing: 1.8, marginBottom: 12 },
  title: { color: C.text, fontSize: 28, fontWeight: '900' },
  copy: { color: C.muted, fontSize: 12, lineHeight: 19, marginTop: 10, marginBottom: 22 },
  error: { color: '#FF8B8B', fontSize: 11, marginTop: 14 },
  footer: { color: '#71819C', textAlign: 'center', fontSize: 9, letterSpacing: 1.4 },
});
