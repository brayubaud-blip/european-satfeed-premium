import React, { useEffect, useState } from 'react';
import { ScrollView, View, Text, StyleSheet, Alert, Pressable } from 'react-native';
import { C } from '../theme';
import { supabase } from '../../lib/supabase';
import { BrandLogo } from '../components/branding/Branding';
import { ActionButton } from '../components/shared/UI';
import {
  ProfileBanner,
  ProfileAvatar,
  ProfileIdentity,
  ProfileBadges,
  ProfileTabs,
  ProfilePanel,
  MobileConnection,
  Tab,
} from '../components/profile/ProfileComponents';

const demo = {
  username: 'Brayan',
  avatar: '⚡',
  bio: 'Football editor. Neymar energy. 50 FPS always.',
  player: 'Neymar Jr',
  team: 'Paris Saint-Germain',
};

export default function Profile({
  onSignOut,
  onDownload,
}: {
  onSignOut: () => void;
  onDownload: () => void;
}) {
  const [tab, setTab] = useState<Tab>('Overview');
  const [isOwner, setIsOwner] = useState(false);
  useEffect(() => {
    let active = true;
    supabase.rpc('buyer_get_my_access_state').then(({ data, error }) => {
      if (!active || error) return;
      const state = data as { role?: string; is_owner?: boolean } | null;
      setIsOwner(state?.role === 'owner' || state?.is_owner === true);
    });
    return () => { active = false; };
  }, []);

  return (
    <ScrollView
      style={s.root}
      contentContainerStyle={s.content}
    >
      <View style={s.header}>
        <BrandLogo compact />
        {isOwner && <View style={s.ownerBadge}><Text style={s.ownerBadgeText}>OWNER</Text></View>}
        <Pressable onPress={onDownload} style={s.downloadLink}>
          <Text style={s.downloadLinkText}>↓  DOWNLOAD</Text>
        </Pressable>
      </View>
      <ProfileBanner />
      <View style={s.identity}>
        <ProfileAvatar avatar={demo.avatar} />
        <ProfileIdentity
          username={demo.username}
          bio={demo.bio}
          player={demo.player}
          team={demo.team}
        />
      </View>
      <ProfileBadges />
      <View style={s.stats}>
        <Stat value={isOwner ? "∞" : "3/3"} label={isOwner ? "OWNER ACCESS" : "DAILY QUOTA"} />
        <View style={s.divider} />
        <Stat value="0" label="USED TODAY" />
        <View style={s.divider} />
        <Stat value="01" label="ACTIVE BONUS" />
      </View>
      <ProfileTabs active={tab} onChange={setTab} />
      {tab === 'Overview' && (
        <>
          <ProfilePanel title="YOUR ACTIVITY">
            <Text style={s.activity}>◈   You're all set</Text>
            <Text style={s.body}>
              Your member dashboard is ready. Explore new comps and folders soon.
            </Text>
          </ProfilePanel>
          <ProfilePanel title="QUOTA STATUS">
            <Text style={s.quota}>
              {isOwner ? "UNLIMITED" : "3"} <Text style={{ fontSize: 13, color: C.muted }}>{isOwner ? "owner requests · no daily quota" : "/ 3 available today"}</Text>
            </Text>
            <View style={s.bar}>
              <View style={s.barFill} />
            </View>
          </ProfilePanel>
        </>
      )}
      {tab === 'Requests' && (
        <ProfilePanel title="RECENT REQUESTS">
          <Text style={s.body}>No requests yet. Your access history will appear here.</Text>
        </ProfilePanel>
      )}
      {tab === 'Account' && (
        <ProfilePanel title="ACCOUNT DETAILS">
          <Text style={s.body}>Username  ·  @brayan</Text>
          <Text style={s.body}>Gmail  ·  brayan.demo@gmail.com</Text>
          <Text style={s.body}>Favorite player  ·  Neymar Jr</Text>
          <Text style={s.body}>Favorite team  ·  Paris Saint-Germain</Text>
        </ProfilePanel>
      )}
      {tab === 'Security' && (
        <ProfilePanel title="SECURITY CENTER">
          <MobileConnection />
          <Text style={s.body}>Device: Android · Expo Go</Text>
          <Text style={s.body}>Session started: Today · Demo</Text>
          <View style={{ gap: 9, marginTop: 12 }}>
            <ActionButton
              title="COPY SESSION ID"
              secondary
              onPress={() => Alert.alert('Demo mode', 'Session ID copy will be wired later.')}
            />
            <ActionButton
              title="NEW PASSWORD"
              secondary
              onPress={() => Alert.alert('Not connected', 'Password management will use Supabase Auth only after integration.')}
            />
            <ActionButton
              title="SIGN OUT OTHER SESSIONS"
              secondary
              onPress={() => Alert.alert('Demo mode', 'Session revocation will use Supabase Auth later.')}
            />
          </View>
          <Text style={s.securityNote}>
            Password updates and session revocation will be performed through Supabase Auth only after integration.
          </Text>
        </ProfilePanel>
      )}
      <View style={{ marginTop: 8 }}>
        <ActionButton title="SIGN OUT" secondary onPress={onSignOut} />
      </View>
      <Text style={s.footer}>EUROPEAN SATFEED PREMIUM · PROFILE PREVIEW</Text>
    </ScrollView>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={s.stat}>
      <Text style={s.statValue}>{value}</Text>
      <Text style={s.statLabel}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  ownerBadge: { backgroundColor: C.yellow, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6 },
  ownerBadgeText: { color: '#080F20', fontSize: 9, fontWeight: '900', letterSpacing: 1.2 },
  root: { flex: 1, backgroundColor: C.bg },
  content: {
    padding: 18,
    paddingTop: 20,
    paddingBottom: 36,
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  downloadLink: {
    backgroundColor: C.yellow,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  downloadLinkText: { color: C.bg, fontSize: 9, fontWeight: '900', letterSpacing: 0.8 },
  identity: { flexDirection: 'row', gap: 13, alignItems: 'flex-start' },
  stats: {
    flexDirection: 'row',
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 15,
    padding: 15,
    justifyContent: 'space-around',
    marginTop: 18,
    alignItems: 'center',
  },
  stat: { alignItems: 'center', flex: 1 },
  statValue: { color: C.yellow, fontSize: 20, fontWeight: '900' },
  statLabel: { color: C.muted, fontSize: 8, fontWeight: '900', letterSpacing: 0.7, marginTop: 5 },
  divider: { height: 30, width: 1, backgroundColor: C.line },
  activity: { color: C.text, fontWeight: '800', fontSize: 13, marginBottom: 7 },
  body: { color: '#B8C5D9', fontSize: 11, lineHeight: 18, marginBottom: 5 },
  quota: { color: C.yellow, fontSize: 26, fontWeight: '900' },
  bar: { height: 6, borderRadius: 4, backgroundColor: '#263754', marginTop: 12, overflow: 'hidden' },
  barFill: { width: '100%', height: '100%', backgroundColor: C.green },
  securityNote: { color: C.muted, fontSize: 9, lineHeight: 15, marginTop: 12 },
  footer: { color: '#64738C', fontSize: 8, letterSpacing: 1, textAlign: 'center', marginTop: 24 },
});