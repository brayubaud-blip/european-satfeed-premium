import React, { useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { BrandLogo } from '../components/branding/Branding';
import { ActionButton } from '../components/shared/UI';
import { C } from '../theme';

const PORTAL_URL = 'https://european-satfeed-premium.satfeed.workers.dev/app-download/?native=1';
const COPY = {
  en: {
    eyebrow: 'MEMBER ACCESS', title: 'Sign in',
    copy: 'Continue with your verified Telegram account. Your secure session will return to this app.',
    button: 'CONTINUE WITH TELEGRAM →', opening: 'Opening secure sign-in…',
    error: 'The secure sign-in page could not be opened.',
    footer: 'EUROPEAN SATFEED PREMIUM'
  },
  fr: {
    eyebrow: 'ACCÈS MEMBRE', title: 'Connexion',
    copy: 'Continue avec ton compte Telegram vérifié. Tu reviendras ici après la connexion sécurisée.',
    button: 'CONTINUER AVEC TELEGRAM →', opening: 'Ouverture de la connexion sécurisée…',
    error: 'Impossible d’ouvrir la page de connexion sécurisée.',
    footer: 'EUROPEAN SATFEED PREMIUM'
  }
};

export default function Login({ busy = false }: { busy?: boolean }) {
  const [opening, setOpening] = useState(false);
  const [message, setMessage] = useState('');
  const [language, setLanguage] = useState<'en' | 'fr'>('en');
  const t = COPY[language];

  const continueWithTelegram = async () => {
    if (opening || busy) return;
    setOpening(true); setMessage('');
    try { await Linking.openURL(PORTAL_URL); }
    catch { setMessage(t.error); }
    finally { setOpening(false); }
  };

  return (
    <View style={s.root}>
      <View style={s.top}><Text style={s.topLabel}>{t.eyebrow}</Text><View style={s.lang}><Pressable onPress={() => setLanguage('fr')} style={[s.langButton, language === 'fr' && s.langActive]}><Text style={[s.langText, language === 'fr' && s.langTextActive]}>FR</Text></Pressable><Pressable onPress={() => setLanguage('en')} style={[s.langButton, language === 'en' && s.langActive]}><Text style={[s.langText, language === 'en' && s.langTextActive]}>EN</Text></Pressable></View></View>
      <BrandLogo />
      <View style={s.card}>
        <Text style={s.eyebrow}>{t.eyebrow}</Text>
        <Text style={s.title}>{t.title}</Text>
        <Text style={s.copy}>{t.copy}</Text>
        <ActionButton title={t.button} onPress={continueWithTelegram} busy={opening || busy} />
        {opening && <ActivityIndicator color={C.blue} style={{ marginTop: 16 }} />}
        {!!message && <Text style={s.error}>{message}</Text>}
      </View>
      <Text style={s.footer}>{t.footer}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, justifyContent: 'center', padding: 22, gap: 25, width: '100%', maxWidth: 560, alignSelf: 'center' },
  top: { position: 'absolute', top: 12, right: 22, left: 22, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  topLabel: { color: '#8FA4C4', fontSize: 9, fontWeight: '800', letterSpacing: 1.5 },
  lang: { flexDirection: 'row', padding: 3, borderRadius: 30, backgroundColor: '#0B172B', borderWidth: 1, borderColor: C.line },
  langButton: { paddingVertical: 6, paddingHorizontal: 9, borderRadius: 20 },
  langActive: { backgroundColor: '#203554' },
  langText: { color: C.muted, fontSize: 9, fontWeight: '900' },
  langTextActive: { color: C.text },
  card: { backgroundColor: C.surface, borderColor: C.line, borderWidth: 1, borderRadius: 22, padding: 22 },
  eyebrow: { color: C.yellow, fontSize: 9, fontWeight: '900', letterSpacing: 1.8, marginBottom: 12 },
  title: { color: C.text, fontSize: 30, fontWeight: '900', letterSpacing: -0.8 },
  copy: { color: C.muted, fontSize: 13, lineHeight: 20, marginTop: 12, marginBottom: 23 },
  error: { color: '#FF8B8B', fontSize: 11, marginTop: 14 },
  footer: { color: '#71819C', textAlign: 'center', fontSize: 9, letterSpacing: 1.4 },
});