import React, { useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { C } from '../theme';
import { BrandFooter, BrandHero, BrandLogo } from '../components/branding/Branding';
import { ActionButton } from '../components/shared/UI';
import { supabase } from '../../lib/supabase';

type PlatformName = 'Windows' | 'macOS' | 'iOS' | 'Android';

const platforms: PlatformName[] = ['Windows', 'macOS', 'iOS', 'Android'];

function PackageCard({
  title,
  subtitle,
  fileName,
  size,
  format,
}: {
  title: string;
  subtitle: string;
  fileName: string;
  size: string;
  format: string;
}) {
  return (
    <View style={s.packageCard}>
      <View style={s.packageTop}>
        <View style={s.fileIcon}>
          <Text style={s.fileIconText}>↓</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.packageTitle}>{title}</Text>
          <Text style={s.packageSubtitle}>{subtitle}</Text>
        </View>
        <View style={s.formatPill}>
          <Text style={s.formatText}>{format}</Text>
        </View>
      </View>
      <View style={s.fileMeta}>
        <Text style={s.fileName}>{fileName}</Text>
        <Text style={s.fileSize}>{size}</Text>
      </View>
      <View
        accessibilityRole="text"
        accessibilityLabel="Installer not published"
        style={[s.downloadButton, { opacity: 0.55 }]}
      >
        <Text style={s.downloadButtonText}>COMING SOON</Text>
      </View>
      <Text style={s.pending}>NO INSTALLER LINK · PRIVATE ACCESS ONLY</Text>
    </View>
  );
}

function PlatformPlaceholder({
  platform,
  title,
  detail,
  action,
}: {
  platform: string;
  title: string;
  detail: string;
  action: string;
}) {
  return (
    <View style={s.packageCard}>
      <View style={s.packageTop}>
        <View style={s.fileIcon}>
          <Text style={s.fileIconText}>↓</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.packageTitle}>{title}</Text>
          <Text style={s.packageSubtitle}>{platform}</Text>
        </View>
        <View style={s.comingPill}>
          <Text style={s.comingText}>COMING SOON</Text>
        </View>
      </View>
      <Text style={s.placeholderDetail}>{detail}</Text>
      <View style={s.placeholderAction}>
        <Text style={s.placeholderActionText}>{action}</Text>
      </View>
    </View>
  );
}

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
  const isOwner = role === 'owner';
  const isMember = accessState === 'approved';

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
          linked?: boolean;
          verified?: boolean;
          approved?: boolean;
          gmail_approved?: boolean;
          role?: 'buyer' | 'owner';
          is_owner?: boolean;
        } | null;
        const owner = !result.error && (state?.role === 'owner' || state?.is_owner === true);
        const approved = !result.error
          && state?.linked === true
          && state?.verified === true
          && (owner || (state?.approved === true && state?.gmail_approved === true));
        if (active) {
          setRole(owner ? 'owner' : 'buyer');
          setAccessState(approved ? 'approved' : 'locked');
        }
      } catch {
        if (active) setAccessState('locked');
      }
    };
    void verifyAccess();
    return () => { active = false; };
  }, []);

  return (
    <ScrollView
      style={s.root}
      contentContainerStyle={s.content}
      keyboardShouldPersistTaps="handled"
    >
      <View style={s.topBar}>
        <Pressable onPress={onBack} style={s.backButton}>
          <Text style={s.backText}>←</Text>
        </Pressable>
        <BrandLogo compact />
        <View style={s.memberPill}>
          <Text style={s.memberPillText}>{isOwner ? 'OWNER' : 'PREMIUM'}</Text>
        </View>
      </View>

      <View style={s.headingRow}>
        <View style={s.headingLeft}>
          <View style={s.headingIcon}>
            <Text style={s.headingIconText}>↓</Text>
          </View>
          <View>
            <Text style={s.heading}>Download</Text>
            <Text style={s.headingSub}>EUROPEAN SATFEED PREMIUM APP</Text>
          </View>
        </View>
        <View style={s.platformLabel}>
          <Text style={s.platformLabelText}>PLATFORM</Text>
          <Text style={s.platformValue}>{platform}⌄</Text>
        </View>
      </View>

      <View style={s.platforms}>
        {platforms.map((item) => (
          <Pressable
            key={item}
            onPress={() => setPlatform(item)}
            style={[s.platformChip, platform === item && s.platformChipActive]}
          >
            <Text
              style={[
                s.platformChipText,
                platform === item && s.platformChipTextActive,
              ]}
            >
              {item}
            </Text>
          </Pressable>
        ))}
      </View>

      <BrandHero
        eyebrow="THE LEGENDS. THE GAME. YOUR WORKSPACE."
        title="ONE PREMIUM SPACE. EVERY PLATFORM."
      />

      <View style={s.accessHeader}>
        <View>
          <Text style={s.accessEyebrow}>MEMBERS ONLY</Text>
          <Text style={s.accessTitle}>Premium downloads</Text>
        </View>
        <View style={s.securePill}>
          <Text style={s.secureText}>{isOwner && isMember ? 'OWNER ACCESS' : isMember ? 'VERIFIED MEMBER' : 'LOCKED'}</Text>
        </View>
      </View>

      {!isMember ? (
        <View style={s.lockedCard}>
          <Text style={s.lockIcon}>⌑</Text>
          <Text style={s.lockTitle}>
            {accessState === 'checking' ? 'Vérification de ton accès…' : 'Accès réservé aux membres Premium'}
          </Text>
          <Text style={s.lockBody}>
            {accessState === 'checking'
              ? 'Vérification de la session, du compte Telegram et du Gmail confirmé.'
              : 'Il faut une connexion valide, un Telegram vérifié, un statut Premium approved et un Gmail @gmail.com confirmé.'}
          </Text>
          <ActionButton
            title="CONTINUE WITH TELEGRAM →"
            onPress={onContinueWithTelegram}
          />
          <Text style={s.demoNote}>
            AUCUN TÉLÉCHARGEMENT N’EST EXPOSÉ SANS LES 3 VALIDATIONS SERVEUR.
          </Text>
        </View>
      ) : (
        <View>
          <View style={s.verifiedCard}>
            <Text style={s.verifiedDot}>●</Text>
            <View style={{ flex: 1 }}>
              <Text style={s.verifiedTitle}>Premium member access</Text>
              <Text style={s.verifiedBody}>
                {isOwner ? 'Owner identity verified by the server. Buyer approval and daily quota checks are bypassed. Protected installer delivery is still being prepared.' : 'Your Telegram identity, approved membership and confirmed Gmail are verified. Packages are coming soon.'}
              </Text>
            </View>
          </View>

          {platform === 'Windows' && (
            <>
              <PackageCard
                title="Windows · x64 · MSI"
                subtitle="Windows Installer package"
                fileName="EuropeanSatfeedPremium-Setup-x64.msi"
                size="Size pending"
                format=".MSI"
              />
              <PackageCard
                title="Windows · x64 · NSIS"
                subtitle="Windows executable installer"
                fileName="EuropeanSatfeedPremium-Setup-x64.exe"
                size="Size pending"
                format=".EXE"
              />
            </>
          )}
          {platform === 'macOS' && (
            <PlatformPlaceholder
              platform="macOS"
              title="European Satfeed Premium for macOS"
              detail="DMG / universal build · Apple Silicon and Intel compatibility to be confirmed."
              action="macOS PACKAGE · COMING SOON"
            />
          )}
          {platform === 'iOS' && (
            <PlatformPlaceholder
              platform="iOS"
              title="European Satfeed Premium for iPhone"
              detail="TestFlight first, with App Store distribution considered for a later release."
              action="TESTFLIGHT / EXPO GO · COMING SOON"
            />
          )}
          {platform === 'Android' && (
            <PlatformPlaceholder
              platform="Android"
              title="European Satfeed Premium for Android"
              detail="Direct APK package first, with Google Play distribution planned later."
              action="APK / PLAY STORE · COMING SOON"
            />
          )}
        </View>
      )}

      <View style={s.bottomNav}>
        <Pressable onPress={onBack}>
          <Text style={s.bottomNavText}>← PROFILE</Text>
        </Pressable>
        <Text style={s.bottomNavBrand}>EUROPEAN SATFEED PREMIUM</Text>
      </View>
      <BrandFooter />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  content: {
    padding: 18,
    paddingTop: 20,
    paddingBottom: 34,
    width: '100%',
    maxWidth: 820,
    alignSelf: 'center',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 24,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backText: { color: C.text, fontSize: 19, fontWeight: '800' },
  memberPill: {
    marginLeft: 'auto',
    backgroundColor: '#E7FF3818',
    borderWidth: 1,
    borderColor: '#E7FF3855',
    borderRadius: 30,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  memberPillText: { color: C.yellow, fontSize: 8, fontWeight: '900', letterSpacing: 1 },
  headingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    marginBottom: 14,
  },
  headingLeft: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  headingIcon: {
    width: 43,
    height: 43,
    borderRadius: 13,
    backgroundColor: C.yellow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headingIconText: { color: C.bg, fontSize: 25, fontWeight: '900' },
  heading: { color: C.text, fontSize: 23, fontWeight: '900', letterSpacing: -0.5 },
  headingSub: { color: C.muted, fontSize: 8, fontWeight: '800', letterSpacing: 1, marginTop: 4 },
  platformLabel: {
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    minWidth: 100,
  },
  platformLabelText: { color: C.muted, fontSize: 7, fontWeight: '900', letterSpacing: 1.2 },
  platformValue: { color: C.text, fontSize: 11, fontWeight: '800', marginTop: 4 },
  platforms: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginBottom: 18 },
  platformChip: {
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 10,
    paddingHorizontal: 13,
    paddingVertical: 9,
  },
  platformChipActive: { backgroundColor: C.yellow, borderColor: C.yellow },
  platformChipText: { color: C.muted, fontSize: 10, fontWeight: '800' },
  platformChipTextActive: { color: C.bg },
  accessHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 24,
    marginBottom: 13,
  },
  accessEyebrow: { color: C.yellow, fontSize: 8, fontWeight: '900', letterSpacing: 1.8 },
  accessTitle: { color: C.text, fontSize: 19, fontWeight: '900', marginTop: 4 },
  securePill: {
    borderRadius: 20,
    backgroundColor: C.soft,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  secureText: { color: C.blue, fontSize: 8, fontWeight: '900', letterSpacing: 1 },
  lockedCard: {
    backgroundColor: C.surface,
    borderColor: C.line,
    borderWidth: 1,
    borderRadius: 18,
    padding: 20,
    alignItems: 'center',
  },
  lockIcon: { color: C.yellow, fontSize: 32, marginBottom: 9 },
  lockTitle: { color: C.text, fontSize: 16, fontWeight: '900', textAlign: 'center' },
  lockBody: { color: C.muted, fontSize: 11, lineHeight: 18, textAlign: 'center', marginTop: 9, marginBottom: 18, maxWidth: 390 },
  demoNote: { color: '#70809B', fontSize: 7, fontWeight: '900', letterSpacing: 0.8, marginTop: 13, textAlign: 'center' },
  verifiedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    borderRadius: 14,
    backgroundColor: '#35D49A12',
    borderWidth: 1,
    borderColor: '#35D49A55',
    marginBottom: 13,
  },
  verifiedDot: { color: C.green, fontSize: 14 },
  verifiedTitle: { color: C.text, fontSize: 11, fontWeight: '900' },
  verifiedBody: { color: C.muted, fontSize: 9, marginTop: 4 },
  packageCard: {
    backgroundColor: C.surface,
    borderColor: C.line,
    borderWidth: 1,
    borderRadius: 17,
    padding: 15,
    marginBottom: 12,
  },
  packageTop: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  fileIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#55A9FF18',
    borderWidth: 1,
    borderColor: '#55A9FF45',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fileIconText: { color: C.blue, fontSize: 22, fontWeight: '900' },
  packageTitle: { color: C.text, fontSize: 12, fontWeight: '900' },
  packageSubtitle: { color: C.muted, fontSize: 9, marginTop: 4 },
  formatPill: { backgroundColor: '#E7FF3818', borderRadius: 7, paddingHorizontal: 8, paddingVertical: 5 },
  formatText: { color: C.yellow, fontSize: 8, fontWeight: '900' },
  fileMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    paddingVertical: 13,
    marginTop: 13,
    borderTopWidth: 1,
    borderTopColor: C.line,
  },
  fileName: { color: '#C4CEE0', fontSize: 9, fontWeight: '700' },
  fileSize: { color: C.muted, fontSize: 9 },
  downloadButton: {
    minHeight: 43,
    backgroundColor: C.yellow,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  downloadButtonText: { color: C.bg, fontSize: 10, fontWeight: '900', letterSpacing: 0.7 },
  pending: { color: '#74839D', fontSize: 7, fontWeight: '800', letterSpacing: 0.8, marginTop: 9, textAlign: 'center' },
  comingPill: { backgroundColor: '#55A9FF18', borderRadius: 7, paddingHorizontal: 8, paddingVertical: 5 },
  comingText: { color: C.blue, fontSize: 7, fontWeight: '900' },
  placeholderDetail: { color: C.muted, fontSize: 10, lineHeight: 17, marginTop: 15 },
  placeholderAction: { borderWidth: 1, borderColor: C.line, borderRadius: 10, padding: 12, marginTop: 14 },
  placeholderActionText: { color: C.blue, fontSize: 9, fontWeight: '900', textAlign: 'center', letterSpacing: 0.8 },
  bottomNav: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 23, paddingTop: 16, borderTopWidth: 1, borderTopColor: C.line },
  bottomNavText: { color: C.blue, fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  bottomNavBrand: { color: C.muted, fontSize: 7, fontWeight: '900', letterSpacing: 0.8 },
});