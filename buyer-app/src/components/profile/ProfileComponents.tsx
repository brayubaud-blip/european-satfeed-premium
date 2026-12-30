import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { C } from '../../theme';
import { BrandHero, PremiumBadge, StatusIndicator } from '../branding/Branding';

export function ProfileBanner() {
  return (
    <BrandHero
      eyebrow="BRAZIL 2006 · FOOTBALL LEGENDS"
      title="EUROPEAN SATFEED PREMIUM"
      compact
    />
  );
}

export function ProfileAvatar({ avatar }: { avatar: string }) {
  return (
    <View style={s.avatarOuter}>
      <View style={s.avatarInner}>
        <Text style={{ fontSize: 38 }}>{avatar}</Text>
      </View>
      <View style={s.onlineDot} />
    </View>
  );
}

export function ProfileIdentity({
  username,
  bio,
  player,
  team,
}: {
  username: string;
  bio: string;
  player: string;
  team: string;
}) {
  return (
    <View style={{ flex: 1, paddingTop: 10 }}>
      <Text style={s.name}>
        {username}
        <Text style={{ color: C.blue }}> ✓</Text>
      </Text>
      <Text style={s.handle}>@{username.toLowerCase()}</Text>
      <Text style={s.bio}>{bio}</Text>
      <View style={s.favs}>
        <Text style={s.fav}>★ {player}</Text>
        <Text style={s.fav}>⌂ {team}</Text>
      </View>
    </View>
  );
}

export function ProfileBadges() {
  return (
    <View style={s.badges}>
      <PremiumBadge />
      {['PSG', '50 FPS', 'NEYMAR'].map((tag) => (
        <View key={tag} style={s.tag}>
          <Text style={s.tagText}>{tag}</Text>
        </View>
      ))}
      <View style={{ marginLeft: 'auto' }}>
        <StatusIndicator />
      </View>
    </View>
  );
}

export type Tab = 'Overview' | 'Requests' | 'Account' | 'Security';

export function ProfileTabs({
  active,
  onChange,
}: {
  active: Tab;
  onChange: (value: Tab) => void;
}) {
  return (
    <View style={s.tabs}>
      {(['Overview', 'Requests', 'Account', 'Security'] as Tab[]).map((tab) => (
        <Pressable
          key={tab}
          onPress={() => onChange(tab)}
          style={[s.tab, active === tab && s.tabActive]}
        >
          <Text style={[s.tabText, active === tab && { color: C.bg }]}>
            {tab}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

export function MobileConnection() {
  return (
    <View style={s.connection}>
      <View style={s.connectionTop}>
        <Text style={s.panelTitle}>CURRENT SESSION</Text>
        <StatusIndicator />
      </View>
      <Text style={s.device}>◉  Android · Current device</Text>
      <Text style={s.muted}>Last active: Just now · Session ID: DEMO-7F2A</Text>
    </View>
  );
}

export function ProfilePanel({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <View style={s.panel}>
      <Text style={s.panelTitle}>{title}</Text>
      {children}
    </View>
  );
}

const s = StyleSheet.create({
  avatarOuter: {
    width: 88,
    height: 88,
    borderRadius: 25,
    padding: 4,
    backgroundColor: C.bg,
    marginTop: -45,
  },
  avatarInner: {
    flex: 1,
    borderRadius: 21,
    backgroundColor: '#243957',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#496384',
  },
  onlineDot: {
    position: 'absolute',
    width: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: C.green,
    borderWidth: 3,
    borderColor: C.bg,
    right: 2,
    bottom: 1,
  },
  name: { color: C.text, fontSize: 21, fontWeight: '900' },
  handle: { color: C.muted, fontSize: 11, marginTop: 2 },
  bio: { color: '#C4CEE0', fontSize: 11, lineHeight: 17, marginTop: 10 },
  favs: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 9 },
  fav: {
    color: C.blue,
    fontSize: 9,
    fontWeight: '800',
    backgroundColor: '#55A9FF15',
    padding: 7,
    borderRadius: 8,
  },
  badges: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 7,
    marginTop: 14,
  },
  tag: {
    paddingHorizontal: 9,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: C.soft,
    borderWidth: 1,
    borderColor: C.line,
  },
  tagText: { color: C.text, fontSize: 8, fontWeight: '900' },
  tabs: {
    flexDirection: 'row',
    backgroundColor: '#0D192E',
    borderRadius: 13,
    padding: 4,
    marginTop: 20,
    marginBottom: 17,
    gap: 2,
  },
  tab: { flex: 1, paddingVertical: 11, borderRadius: 10, alignItems: 'center' },
  tabActive: { backgroundColor: C.yellow },
  tabText: { color: C.muted, fontSize: 10, fontWeight: '800' },
  panel: {
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  panelTitle: {
    color: C.muted,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1.4,
    marginBottom: 13,
  },
  connection: {
    backgroundColor: '#0D192E',
    borderColor: C.line,
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    marginBottom: 14,
  },
  connectionTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  device: { color: C.text, fontSize: 12, fontWeight: '800', marginTop: 13 },
  muted: { color: C.muted, fontSize: 10, marginTop: 6 },
});