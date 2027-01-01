import React, { useEffect, useState } from 'react';
import { ScrollView, View, Text, StyleSheet, TextInput, Pressable, Image } from 'react-native';
import { C } from '../theme';
import { supabase } from '../../lib/supabase';
import { BrandLogo } from '../components/branding/Branding';
import { ActionButton } from '../components/shared/UI';

type AccessState = {
  role?: 'buyer' | 'owner';
  telegram_username?: string;
  verified?: boolean;
  approved?: boolean;
  used?: number | null;
  limit?: number | null;
  remaining?: number | null;
};

type BuyerRequest = {
  id: string;
  content_title?: { en?: string; fr?: string } | string;
  status?: string;
  created_at?: string;
};

export default function Profile({ onSignOut, onDownload, onCatalog, onChannels, onOwner }: { onSignOut: () => void; onDownload: () => void; onCatalog: () => void; onChannels: () => void; onOwner: () => void }) {
  const [access, setAccess] = useState<AccessState | null>(null);
  const [email, setEmail] = useState('');
  const [requests, setRequests] = useState<BuyerRequest[]>([]);
  const [error, setError] = useState('');
  const [editableName,setDisplayName]=useState('');
  const [avatarUrl,setAvatarUrl]=useState('');
  const [profileStatus,setProfileStatus]=useState('');

  useEffect(() => {
    let active = true;
    const load = async () => {
      const session = await supabase.auth.getSession();
      if (!active || session.error || !session.data.session) return;
      setEmail(session.data.session.user.email || '');
      const metadata=session.data.session.user.user_metadata||{};
      setDisplayName(metadata.display_name||metadata.full_name||session.data.session.user.email||'');
      setAvatarUrl(metadata.avatar_url||'');
      const [stateResult, requestResult] = await Promise.all([
        supabase.rpc('buyer_get_my_access_state'),
        supabase.rpc('buyer_get_my_requests'),
      ]);
      if (!active) return;
      if (stateResult.error) { setError('Unable to load membership status.'); return; }
      setAccess(stateResult.data as AccessState);
      if (!requestResult.error) setRequests((requestResult.data || []) as BuyerRequest[]);
    };
    void load();
    return () => { active = false; };
  }, []);

  const saveProfile=async()=>{
    setProfileStatus('');
    if(avatarUrl&&!avatarUrl.startsWith('https://')){setProfileStatus('Use a secure image address beginning with https://.');return;}
    const result=await supabase.auth.updateUser({data:{display_name:editableName.trim(),avatar_url:avatarUrl.trim()||null}});
    setProfileStatus(result.error?'Unable to save profile.':'Profile saved.');
  };
  const isOwner = access?.role === 'owner';
  const displayName = editableName || (access?.telegram_username ? '@' + access.telegram_username.replace(/^@/, '') : email);

  return (
    <ScrollView style={s.root} contentContainerStyle={s.content}>
      <View style={s.header}>
        <BrandLogo compact />
        <View style={[s.badge, isOwner && s.ownerBadge]}>
          <Text style={[s.badgeText, isOwner && s.ownerBadgeText]}>{isOwner ? 'OWNER' : 'PREMIUM'}</Text>
        </View>
      </View>

      <View style={s.card}>
        <Text style={s.eyebrow}>MEMBER PROFILE</Text>
        {!!avatarUrl&&<Image source={{uri:avatarUrl}} style={s.profileAvatar} />}
        <Text style={s.label}>DISPLAY NAME</Text>
        <TextInput value={editableName} onChangeText={setDisplayName} placeholder="Your display name" placeholderTextColor={C.muted} maxLength={40} style={s.profileInput}/>
        <Text style={s.label}>PROFILE PHOTO · IMAGE ADDRESS</Text>
        <TextInput value={avatarUrl} onChangeText={setAvatarUrl} placeholder="https://…" placeholderTextColor={C.muted} autoCapitalize="none" keyboardType="url" style={s.profileInput}/>
        <Pressable onPress={()=>void saveProfile()} style={s.saveProfile}><Text style={s.saveProfileText}>SAVE PROFILE</Text></Pressable>
        {!!profileStatus&&<Text style={s.muted}>{profileStatus}</Text>}
        <Text style={s.name}>{displayName || 'Verified member'}</Text>
        <Text style={s.email}>{email}</Text>
        <View style={s.rule} />
        <Text style={s.label}>ACCESS</Text>
        <Text style={s.value}>{isOwner ? 'OWNER · VERIFIED' : access?.approved ? 'APPROVED MEMBER' : 'ACCESS NOT VERIFIED'}</Text>
        <Text style={s.label}>DAILY REQUESTS</Text>
        <Text style={s.quota}>{isOwner ? 'UNLIMITED' : (access?.remaining ?? 0) + ' / ' + (access?.limit ?? 3)}</Text>
      </View>

      <View style={s.card}>
        <Text style={s.eyebrow}>RECENT REQUESTS</Text>
        {requests.length ? requests.slice(0, 5).map(item => {
          const title = typeof item.content_title === 'string'
            ? item.content_title
            : item.content_title?.en || item.content_title?.fr || 'Premium content';
          return <View key={item.id} style={s.requestRow}>
            <Text style={s.requestTitle}>{title}</Text>
            <Text style={s.requestStatus}>{(item.status || 'submitted').replace(/_/g, ' ').toUpperCase()}</Text>
          </View>;
        }) : <Text style={s.muted}>No requests yet.</Text>}
      </View>

      {!!error && <Text style={s.error}>{error}</Text>}
      <ActionButton title="CATALOGUE / FOLDERS" onPress={onCatalog} />
      <ActionButton title="CHAT / SALONS" secondary onPress={onChannels} />
      {isOwner && <ActionButton title="OWNER · CATEGORIES & CHANNELS" secondary onPress={onOwner} />}
      <ActionButton title="DOWNLOAD" onPress={onDownload} />
      <ActionButton title="SIGN OUT" secondary onPress={onSignOut} />
      <Text style={s.footer}>EUROPEAN SATFEED PREMIUM</Text>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  content: { padding: 18, paddingTop: 20, paddingBottom: 36, width: '100%', maxWidth: 760, alignSelf: 'center', gap: 14 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  badge: { backgroundColor: '#55A9FF18', borderWidth: 1, borderColor: '#55A9FF55', borderRadius: 30, paddingHorizontal: 11, paddingVertical: 7 },
  badgeText: { color: C.blue, fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  ownerBadge: { backgroundColor: C.yellow, borderColor: C.yellow },
  ownerBadgeText: { color: C.bg },
  card: { backgroundColor: C.surface, borderColor: C.line, borderWidth: 1, borderRadius: 18, padding: 18 },
  eyebrow: { color: C.yellow, fontSize: 9, fontWeight: '900', letterSpacing: 1.6, marginBottom: 12 },
  name: { color: C.text, fontSize: 22, fontWeight: '900' },
  profileAvatar:{width:72,height:72,borderRadius:36,backgroundColor:C.soft,marginBottom:8},
  profileInput:{backgroundColor:C.bg,borderWidth:1,borderColor:C.line,borderRadius:10,padding:12,color:C.text,fontSize:12,marginTop:8},
  saveProfile:{backgroundColor:C.yellow,borderRadius:10,padding:13,alignItems:'center',marginTop:12},
  saveProfileText:{color:C.bg,fontSize:9,fontWeight:'900',letterSpacing:1},
  email: { color: C.muted, fontSize: 11, marginTop: 5 },
  rule: { height: 1, backgroundColor: C.line, marginVertical: 15 },
  label: { color: C.muted, fontSize: 8, fontWeight: '900', letterSpacing: 1.2, marginTop: 9 },
  value: { color: C.text, fontSize: 12, fontWeight: '800', marginTop: 5 },
  quota: { color: C.yellow, fontSize: 23, fontWeight: '900', marginTop: 5 },
  requestRow: { paddingVertical: 11, borderTopWidth: 1, borderTopColor: C.line, gap: 5 },
  requestTitle: { color: C.text, fontSize: 11, fontWeight: '800' },
  requestStatus: { color: C.blue, fontSize: 8, fontWeight: '900', letterSpacing: 1 },
  muted: { color: C.muted, fontSize: 11 },
  error: { color: '#FF8B8B', fontSize: 11 },
  footer: { color: '#64738C', fontSize: 8, letterSpacing: 1, textAlign: 'center', marginTop: 8 },
});
