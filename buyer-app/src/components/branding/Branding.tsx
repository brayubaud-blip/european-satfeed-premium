import React, { useEffect, useState } from 'react';
import { Image, Platform, StyleSheet, Text, View } from 'react-native';
import { supabase } from '../../../lib/supabase';
import { C } from '../../theme';

const condensed = Platform.select({
  android: 'sans-serif-condensed',
  ios: 'AvenirNextCondensed-Bold',
  default: 'Arial Narrow',
});

export function BrandLogo({ compact = false }: { compact?: boolean }) {
  const [logoUrl,setLogoUrl]=useState<string|null>(null);
  useEffect(()=>{let active=true;const load=async()=>{const r=await supabase.from('esp_branding').select('logo_path').eq('id',true).maybeSingle();if(!active||r.error||!r.data?.logo_path)return;const url=supabase.storage.from('esp-branding').getPublicUrl(r.data.logo_path).data.publicUrl;setLogoUrl(url)};void load();return()=>{active=false}},[]);
  return (
    <View style={s.logo}>
      <View style={[s.assetPlaceholder, compact && s.assetPlaceholderCompact]} accessibilityLabel="Logo officiel">
        {logoUrl?<Image source={{uri:logoUrl}} style={s.assetImage} resizeMode="contain"/>:null}
      </View>
      <View style={s.wordmark}>
        <Text style={s.name}>EUROPEAN SATFEED</Text>
        <Text style={s.premium}>PREMIUM</Text>
      </View>
    </View>
  );
}

export function BrandHero({
  eyebrow = 'EUROPEAN SATFEED PREMIUM',
  title = 'Download',
  compact = false,
}: {
  eyebrow?: string;
  title?: string;
  compact?: boolean;
}) {
  return (
    <View style={[s.hero, compact && s.heroCompact]}>
      <View style={s.heroAssetPlaceholder} accessibilityLabel="Official Brazil 2006 image not supplied" />
      <View style={s.heroContent}>
        <Text style={s.heroEyebrow}>{eyebrow}</Text>
        <Text style={s.heroTitle}>{title}</Text>
        <Text style={s.heroWordmark}>EUROPEAN SATFEED <Text style={{ color: C.yellow }}>PREMIUM</Text></Text>
      </View>
    </View>
  );
}

export function BrandFooter() {
  return (
    <Text style={s.footer}>
      EUROPEAN SATFEED <Text style={{ color: C.yellow }}>PREMIUM</Text>
    </Text>
  );
}

export function PremiumBadge() {
  return (
    <View style={s.badge}>
      <Text style={s.badgeText}>PREMIUM</Text>
    </View>
  );
}

export function StatusIndicator({ online = true, label }: { online?: boolean; label?: string }) {
  return (
    <View style={s.status}>
      <View style={[s.dot, { backgroundColor: online ? C.green : '#72819A' }]} />
      <Text style={s.statusText}>{label || (online ? 'ONLINE' : 'OFFLINE')}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  logo: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  assetPlaceholder: {
    width: 48, height: 48, borderRadius: 12,
    backgroundColor: '#111D35', borderWidth: 1,
    borderColor: '#40516D', borderStyle: 'dashed',
  },
  assetPlaceholderCompact: { width: 38, height: 38, borderRadius: 10 },
  assetImage:{width:'100%',height:'100%'},
  wordmark: { gap: 1 },
  name: { color: C.text, fontSize: 13, fontWeight: '900', letterSpacing: 0.6, fontFamily: condensed },
  premium: { color: C.yellow, fontSize: 12, fontWeight: '900', letterSpacing: 2.4, fontFamily: condensed },
  hero: { minHeight: 178, width: '100%', overflow: 'hidden', borderRadius: 20, backgroundColor: '#111D35', borderWidth: 1, borderColor: '#2A4163' },
  heroCompact: { minHeight: 130 },
  heroAssetPlaceholder: { height: 66, margin: 14, borderRadius: 12, borderWidth: 1, borderStyle: 'dashed', borderColor: '#40516D', backgroundColor: '#080F20' },
  heroContent: { paddingHorizontal: 18, paddingBottom: 18, gap: 6 },
  heroEyebrow: { color: C.yellow, fontSize: 9, fontWeight: '900', letterSpacing: 2 },
  heroTitle: { color: C.text, fontSize: 21, fontWeight: '900', letterSpacing: -0.5, fontFamily: condensed },
  heroWordmark: { color: C.text, fontSize: 10, fontWeight: '900', letterSpacing: 1.8, fontFamily: condensed },
  footer: { color: '#667895', fontSize: 9, fontWeight: '800', letterSpacing: 1, textAlign: 'center', paddingVertical: 22 },
  badge: { backgroundColor: '#E7FF3820', borderColor: '#E7FF3860', borderWidth: 1, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 20 },
  badgeText: { color: C.yellow, fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  statusText: { color: C.muted, fontSize: 9, fontWeight: '900', letterSpacing: 1 },
});
