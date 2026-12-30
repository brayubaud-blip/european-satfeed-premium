import React from 'react';
import {
  Image,
  ImageBackground,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { C } from '../../theme';

// Reuse the exact public image currently configured as the main site's logo.
// No replacement artwork is generated or substituted.
export const BRAND_IMAGE_URL =
  'https://afipejmgjkigcbohsxkt.supabase.co/storage/v1/object/public/covers/site/1793576961749-d6f805f0-d913-4396-a51a-0da7ee2e382e.jpg';

const condensed = Platform.select({
  android: 'sans-serif-condensed',
  ios: 'AvenirNextCondensed-Bold',
  default: 'Arial Narrow',
});

export function BrandLogo({ compact = false }: { compact?: boolean }) {
  return (
    <View style={s.logo}>
      <Image
        source={{ uri: BRAND_IMAGE_URL }}
        style={[s.logoImage, compact && s.logoImageCompact]}
        resizeMode="cover"
        accessibilityLabel="European Satfeed Premium Brazil legends identity"
      />
      <View style={s.wordmark}>
        <Text style={s.name}>EUROPEAN SATFEED</Text>
        <Text style={s.premium}>PREMIUM</Text>
      </View>
    </View>
  );
}

export function BrandHero({
  eyebrow = 'EUROPEAN SATFEED PREMIUM',
  title = 'THE BEAUTIFUL GAME. FRAME BY FRAME.',
  compact = false,
}: {
  eyebrow?: string;
  title?: string;
  compact?: boolean;
}) {
  return (
    <ImageBackground
      source={{ uri: BRAND_IMAGE_URL }}
      resizeMode="cover"
      imageStyle={s.heroImage}
      style={[s.hero, compact && s.heroCompact]}
    >
      <View style={s.heroShade} />
      <View style={s.heroContent}>
        <Text style={s.heroEyebrow}>{eyebrow}</Text>
        <Text style={s.heroTitle}>{title}</Text>
        <Text style={s.heroWordmark}>
          EUROPEAN SATFEED <Text style={{ color: C.yellow }}>PREMIUM</Text>
        </Text>
      </View>
    </ImageBackground>
  );
}

export function BrandFooter() {
  return (
    <Text style={s.footer}>
      EUROPEAN SATFEED <Text style={{ color: C.yellow }}>PREMIUM</Text>
      {'  ·  '}BUILT FOR EDITORS
    </Text>
  );
}

export function PremiumBadge() {
  return (
    <View style={s.badge}>
      <Text style={s.star}>✦</Text>
      <Text style={s.badgeText}>PREMIUM</Text>
    </View>
  );
}

export function StatusIndicator({
  online = true,
  label,
}: {
  online?: boolean;
  label?: string;
}) {
  return (
    <View style={s.status}>
      <View
        style={[
          s.dot,
          { backgroundColor: online ? C.green : '#72819A' },
        ]}
      />
      <Text style={s.statusText}>
        {label || (online ? 'ONLINE' : 'OFFLINE')}
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  logo: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  logoImage: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: C.soft,
    borderWidth: 1,
    borderColor: '#E7FF3860',
  },
  logoImageCompact: { width: 38, height: 38, borderRadius: 10 },
  wordmark: { gap: 1 },
  name: {
    color: C.text,
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.6,
    fontFamily: condensed,
  },
  premium: {
    color: C.yellow,
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 2.4,
    fontFamily: condensed,
  },
  hero: {
    minHeight: 178,
    width: '100%',
    justifyContent: 'flex-end',
    overflow: 'hidden',
    borderRadius: 20,
    backgroundColor: '#142747',
    borderWidth: 1,
    borderColor: '#2A4163',
  },
  heroCompact: { minHeight: 130 },
  heroImage: { borderRadius: 20 },
  heroShade: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(5, 12, 27, 0.58)',
  },
  heroContent: { padding: 18, gap: 6 },
  heroEyebrow: {
    color: C.yellow,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 2,
  },
  heroTitle: {
    color: C.text,
    fontSize: 21,
    fontWeight: '900',
    letterSpacing: -0.5,
    fontFamily: condensed,
  },
  heroWordmark: {
    color: C.text,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.8,
    fontFamily: condensed,
  },
  footer: {
    color: '#667895',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1,
    textAlign: 'center',
    paddingVertical: 22,
  },
  badge: {
    flexDirection: 'row',
    gap: 5,
    alignItems: 'center',
    backgroundColor: '#E7FF3820',
    borderColor: '#E7FF3860',
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
  },
  star: { color: C.yellow },
  badgeText: {
    color: C.yellow,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1,
  },
  status: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  statusText: {
    color: C.muted,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1,
  },
});