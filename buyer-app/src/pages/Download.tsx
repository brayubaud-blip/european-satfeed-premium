import React, { useEffect, useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { C } from '../theme';
import { BrandFooter, BrandHero, BrandLogo } from '../components/branding/Branding';
import { ActionButton } from '../components/shared/UI';
import { supabase } from '../../lib/supabase';

type PlatformName = 'Windows' | 'macOS' | 'iOS' | 'Android';
type PackageStatus = 'coming_soon' | 'published' | 'disabled';
type DownloadPackage = {
  id: string;
  platform: PlatformName;
  title: string;
  version: string;
  file_name: string | null;
  status: PackageStatus;
};

const platforms: PlatformName[] = ['Windows', 'macOS', 'iOS', 'Android'];

export default function Download({
  onContinueWithTelegram,
  onBack,
}: {
  onContinueWithTelegram: () => void;
  onBack: () => void;
}) {
  const [platform, setPlatform] = useState<PlatformName>('Windows');
  const [accessState, setAccessState] = useState<'checking' | 'locked' | 'approved'>('checking');
  const [role, setRole] = useState<'buyer' | 'owner'>('buyer');
  const [packages, setPackages] = useState<DownloadPackage[]>([]);
  const [loadingPackages, setLoadingPackages] = useState(false);
  const [busyPackage, setBusyPackage] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const isOwner = role === 'owner';
  const visiblePackages = useMemo(() => packages.filter(pkg =>
    pkg.platform === platform && (isOwner || pkg.status === 'published')
  ), [packages, platform, isOwner]);

  const loadPackages = async (owner: boolean) => {
    setLoadingPackages(true);
    const result = await supabase.rpc(owner ? 'buyer_owner_list_download_packages' : 'buyer_list_download_packages');
    setLoadingPackages(false);
    if (result.error) {
      setMessage('Unable to load packages.');
      return;
    }
    setPackages((result.data || []) as DownloadPackage[]);
  };

  useEffect(() => {
    let active = true;
    const verifyAccess = async () => {
      setAccessState('checking');
      try {
        const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
        if (sessionError || !sessionData.session) {
          if (active) setAccessState('locked');
          return;
        }
        const gmail = await supabase.rpc('buyer_sync_verified_gmail');
        if (gmail.error || gmail.data !== true) {
          if (active) setAccessState('locked');
          return;
        }
        const result = await supabase.rpc('buyer_get_my_access_state');
        const state = result.data as {
          linked?: boolean; verified?: boolean; approved?: boolean;
          gmail_approved?: boolean; role?: 'buyer' | 'owner'; is_owner?: boolean;
        } | null;
        const owner = !result.error && (state?.role === 'owner' || state?.is_owner === true);
        const approved = !result.error && state?.linked === true && state?.verified === true &&
          (owner ? state?.gmail_approved === true : state?.approved === true && state?.gmail_approved === true);
        if (!active) return;
        setRole(owner ? 'owner' : 'buyer');
        setAccessState(approved ? 'approved' : 'locked');
        if (approved) await loadPackages(owner);
      } catch {
        if (active) setAccessState('locked');
      }
    };
    void verifyAccess();
    return () => { active = false; };
  }, []);

  const download = async (pkg: DownloadPackage) => {
    setBusyPackage(pkg.id);
    setMessage('');
    try {
      const result = await supabase.functions.invoke('buyer-package-download', {
        body: { package_id: pkg.id },
      });
      const signedUrl = (result.data as { signed_url?: string } | null)?.signed_url;
      if (result.error || !signedUrl) throw new Error('Secure download is unavailable.');
      await Linking.openURL(signedUrl);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Secure download is unavailable.');
    } finally {
      setBusyPackage(null);
    }
  };

  return (
    <ScrollView style={s.root} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
      <View style={s.topBar}>
        <Pressable onPress={onBack} style={s.backButton}><Text style={s.backText}>←</Text></Pressable>
        <BrandLogo compact />
        <View style={[s.memberPill, isOwner && s.ownerPill]}>
          <Text style={[s.memberPillText, isOwner && s.ownerPillText]}>{isOwner ? 'OWNER' : 'PREMIUM'}</Text>
        </View>
      </View>

      <BrandHero eyebrow="EUROPEAN SATFEED PREMIUM" title="Downloads" compact />

      <View style={s.accessHeader}>
        <View>
          <Text style={s.accessEyebrow}>MEMBERS ONLY</Text>
          <Text style={s.accessTitle}>Available packages</Text>
        </View>
        <View style={s.securePill}>
          <Text style={s.secureText}>{accessState === 'approved' ? (isOwner ? 'OWNER ACCESS' : 'VERIFIED MEMBER') : accessState === 'checking' ? 'CHECKING' : 'LOCKED'}</Text>
        </View>
      </View>

      {accessState !== 'approved' ? (
        <View style={s.lockedCard}>
          <Text style={s.lockTitle}>{accessState === 'checking' ? 'Checking access…' : 'Premium access required'}</Text>
          <Text style={s.lockBody}>Sign in with Telegram and confirm the Gmail address linked to your membership.</Text>
          <ActionButton title="CONTINUE WITH TELEGRAM →" onPress={onContinueWithTelegram} />
        </View>
      ) : (
        <>
          <View style={s.platforms}>
            {platforms.map(item => (
              <Pressable key={item} onPress={() => setPlatform(item)} style={[s.platformChip, platform === item && s.platformChipActive]}>
                <Text style={[s.platformChipText, platform === item && s.platformChipTextActive]}>{item}</Text>
              </Pressable>
            ))}
          </View>
          {loadingPackages ? <Text style={s.muted}>Loading packages…</Text> : null}
          {!loadingPackages && visiblePackages.length === 0 ? (
            <View style={s.lockedCard}>
              <Text style={s.lockTitle}>{isOwner ? 'No packages for this platform' : 'No published packages yet'}</Text>
              <Text style={s.lockBody}>{isOwner ? 'Upload and manage installers in the secure Download portal.' : 'Published installers will appear here when available.'}</Text>
            </View>
          ) : null}
          {visiblePackages.map(pkg => (
            <View key={pkg.id} style={s.packageCard}>
              <View style={s.packageTop}>
                <View style={{ flex: 1 }}>
                  <Text style={s.packageTitle}>{pkg.title}</Text>
                  <Text style={s.packageSubtitle}>{pkg.version}{pkg.file_name ? ' · ' + pkg.file_name : ''}</Text>
                </View>
                <View style={[s.statusPill, pkg.status === 'published' && s.publishedPill]}>
                  <Text style={[s.statusText, pkg.status === 'published' && s.publishedText]}>
                    {pkg.status === 'published' ? 'PUBLISHED' : 'COMING SOON'}
                  </Text>
                </View>
              </View>
              {pkg.status === 'published' ? (
                <Pressable disabled={busyPackage === pkg.id} onPress={() => void download(pkg)} style={s.downloadButton}>
                  <Text style={s.downloadButtonText}>{busyPackage === pkg.id ? 'PREPARING LINK…' : 'DOWNLOAD'}</Text>
                </Pressable>
              ) : null}
            </View>
          ))}
        </>
      )}

      {!!message && <Text style={s.error}>{message}</Text>}
      <View style={s.bottomNav}>
        <Pressable onPress={onBack}><Text style={s.bottomNavText}>← PROFILE</Text></Pressable>
        <Text style={s.bottomNavBrand}>EUROPEAN SATFEED PREMIUM</Text>
      </View>
      <BrandFooter />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  content: { padding: 18, paddingTop: 20, paddingBottom: 34, width: '100%', maxWidth: 820, alignSelf: 'center', gap: 12 },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  backButton: { width: 36, height: 36, borderRadius: 11, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  backText: { color: C.text, fontSize: 19, fontWeight: '800' },
  memberPill: { marginLeft: 'auto', backgroundColor: '#55A9FF18', borderWidth: 1, borderColor: '#55A9FF55', borderRadius: 30, paddingHorizontal: 10, paddingVertical: 7 },
  memberPillText: { color: C.blue, fontSize: 8, fontWeight: '900', letterSpacing: 1 },
  ownerPill: { backgroundColor: C.yellow, borderColor: C.yellow },
  ownerPillText: { color: C.bg },
  accessHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, marginBottom: 4 },
  accessEyebrow: { color: C.yellow, fontSize: 8, fontWeight: '900', letterSpacing: 1.8 },
  accessTitle: { color: C.text, fontSize: 19, fontWeight: '900', marginTop: 4 },
  securePill: { borderRadius: 20, backgroundColor: C.soft, paddingHorizontal: 10, paddingVertical: 7 },
  secureText: { color: C.blue, fontSize: 8, fontWeight: '900', letterSpacing: 1 },
  lockedCard: { backgroundColor: C.surface, borderColor: C.line, borderWidth: 1, borderRadius: 18, padding: 20, alignItems: 'center', gap: 10 },
  lockTitle: { color: C.text, fontSize: 16, fontWeight: '900', textAlign: 'center' },
  lockBody: { color: C.muted, fontSize: 11, lineHeight: 18, textAlign: 'center', maxWidth: 390 },
  platforms: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginVertical: 8 },
  platformChip: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, borderRadius: 10, paddingHorizontal: 13, paddingVertical: 9 },
  platformChipActive: { backgroundColor: C.yellow, borderColor: C.yellow },
  platformChipText: { color: C.muted, fontSize: 10, fontWeight: '800' },
  platformChipTextActive: { color: C.bg },
  packageCard: { backgroundColor: C.surface, borderColor: C.line, borderWidth: 1, borderRadius: 17, padding: 15, marginBottom: 10, gap: 14 },
  packageTop: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  packageTitle: { color: C.text, fontSize: 12, fontWeight: '900' },
  packageSubtitle: { color: C.muted, fontSize: 9, marginTop: 4 },
  statusPill: { backgroundColor: '#55A9FF18', borderRadius: 7, paddingHorizontal: 8, paddingVertical: 5 },
  statusText: { color: C.blue, fontSize: 8, fontWeight: '900' },
  publishedPill: { backgroundColor: '#E7FF3818' },
  publishedText: { color: C.yellow },
  downloadButton: { minHeight: 43, backgroundColor: C.yellow, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  downloadButtonText: { color: C.bg, fontSize: 10, fontWeight: '900', letterSpacing: 0.7 },
  muted: { color: C.muted, fontSize: 11 },
  error: { color: '#FF8B8B', fontSize: 11 },
  bottomNav: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 18, paddingTop: 16, borderTopWidth: 1, borderTopColor: C.line },
  bottomNavText: { color: C.blue, fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  bottomNavBrand: { color: C.muted, fontSize: 7, fontWeight: '900', letterSpacing: 0.8 },
});
