import React,{useEffect,useState} from 'react';
import {isTauri} from '@tauri-apps/api/core';
import {getCurrent,onOpenUrl} from '@tauri-apps/plugin-deep-link';
import {Alert,AppState,Linking,Platform,Modal,Pressable,SafeAreaView,StatusBar,StyleSheet,Text,View} from 'react-native';
import * as Application from 'expo-application';
import * as FileSystem from 'expo-file-system/legacy';
import * as IntentLauncher from 'expo-intent-launcher';
import Login from './src/pages/Login';import Profile from './src/pages/Profile';import Download from './src/pages/Download';
import Catalog from './src/pages/Catalog';import Channels from './src/pages/Channels';import OwnerConsole from './src/pages/OwnerConsole';
import {supabase} from './lib/supabase';
type Screen='login'|'profile'|'download'|'catalog'|'channels'|'owner';
type BeforeInstallPromptEvent=Event&{prompt:()=>Promise<void>;userChoice:Promise<{outcome:string}>};
declare global {interface Window {__satfeedBeforeInstallPrompt?:BeforeInstallPromptEvent}}
export default function App(){
 const [screen,setScreen]=useState<Screen>('login'),[authBusy,setAuthBusy]=useState(false),[isOwner,setIsOwner]=useState(false);
 const acceptHandoff=async(url:string)=>{if(authBusy)return;let ticket:string|null=null;try{ticket=new URL(url).searchParams.get('ticket');}catch{return;}if(!ticket)return;setAuthBusy(true);try{
  const redeemed=await supabase.functions.invoke('buyer-native-handoff',{body:{action:'redeem',ticket}});
  const tokenHash=(redeemed.data as {token_hash?:string}|null)?.token_hash;
  if(redeemed.error||!tokenHash)throw new Error('The secure app handoff expired. Sign in again.');
  const verified=await supabase.auth.verifyOtp({token_hash:tokenHash,type:'magiclink'});
  if(verified.error||!verified.data.session)throw new Error('The secure sign-in could not be completed.');
  const access=await supabase.rpc('buyer_get_my_access_state');
  const state=access.data as {linked?:boolean;verified?:boolean;approved?:boolean;gmail_approved?:boolean;role?:string}|null;
  const owner=state?.role==='owner';
  if(access.error||state?.linked!==true||state?.verified!==true||(!owner&&(state?.approved!==true||state?.gmail_approved!==true))||(owner&&state?.gmail_approved!==true)){
   await supabase.auth.signOut();throw new Error('This account is not approved for Buyer App access.');
  }
  setIsOwner(owner);setScreen('profile');
 }catch(error){Alert.alert('Sign-in failed',error instanceof Error?error.message:'Please try again.');setScreen('login');}finally{setAuthBusy(false);}};
 useEffect(()=>{
  let active=true,removeNativeListener:(()=>void)|null=null,removeLinkingListener:(()=>void)|null=null;
  const restoreSession=async()=>{
   const {data}=await supabase.auth.getSession();if(!active||!data.session)return;
   const access=await supabase.rpc('buyer_get_my_access_state');
   const state=access.data as {linked?:boolean;verified?:boolean;approved?:boolean;gmail_approved?:boolean;role?:string}|null;
   const owner=state?.role==='owner';
   if(!access.error&&state?.linked===true&&state?.verified===true&&(owner?state?.gmail_approved===true:state?.approved===true&&state?.gmail_approved===true)){
    setIsOwner(owner);if(active)setScreen('profile');
   }else await supabase.auth.signOut();
  };
  const handleUrl=(url:string)=>{void acceptHandoff(url)};
  const start=async()=>{
   if(isTauri()){
    try{
     removeNativeListener=await onOpenUrl(urls=>urls.forEach(handleUrl));
     const urls=await getCurrent();
     if(urls?.length)urls.forEach(handleUrl);else await restoreSession();
    }catch(error){console.warn('Desktop deep-link setup failed',error);await restoreSession()}
   }else{
    const sub=Linking.addEventListener('url',({url})=>handleUrl(url));
    removeLinkingListener=()=>sub.remove();
    try{const initial=await Linking.getInitialURL();if(initial)handleUrl(initial);else await restoreSession()}
    catch{await restoreSession()}
   }
  };
  void start();
  return()=>{active=false;removeNativeListener?.();removeLinkingListener?.()};
 },[]);

 useEffect(()=>{if(Platform.OS!=='web'||typeof window==='undefined')return;const handler=(event:Event)=>{event.preventDefault();window.__satfeedBeforeInstallPrompt=event as BeforeInstallPromptEvent;window.dispatchEvent(new Event('satfeed-beforeinstallprompt'))};window.addEventListener('beforeinstallprompt',handler);return()=>window.removeEventListener('beforeinstallprompt',handler)},[]);
 const signOut=async()=>{await supabase.auth.signOut();setIsOwner(false);setScreen('login');};
 return <SafeAreaView style={s.root}><StatusBar barStyle="light-content"/>
  {screen==='login'&&<Login busy={authBusy}/>}
  {screen==='profile'&&<Profile onSignOut={signOut} onDownload={()=>setScreen('download')} onCatalog={()=>setScreen('catalog')} onChannels={()=>setScreen('channels')} onOwner={()=>setScreen('owner')}/>}
  {screen==='download'&&<Download onContinueWithTelegram={()=>setScreen('login')} onBack={()=>setScreen('profile')}/>}
  {screen==='catalog'&&<Catalog onBack={()=>setScreen('profile')} isOwner={isOwner} onManage={()=>setScreen('owner')}/>}
  {screen==='channels'&&<Channels onBack={()=>setScreen('profile')} isOwner={isOwner}/>}
  {screen==='owner'&&isOwner&&<OwnerConsole onBack={()=>setScreen('profile')}/>}
  {Platform.OS==='android'&&screen!=='login'&&<AndroidUpdatePrompt/>}
 </SafeAreaView>;
}

type PublishedAppVersion={package_id:string;version_name:string;version_code:number;minimum_version_code:number;release_notes:string;file_size_bytes:number};
function AndroidUpdatePrompt(){
 const [available,setAvailable]=useState<PublishedAppVersion|null>(null),[busy,setBusy]=useState(false),[dismissedCode,setDismissedCode]=useState(0);
 const installedCode=Number(Application.nativeBuildVersion||0);
 useEffect(()=>{let active=true;const check=async()=>{const result=await supabase.rpc('buyer_get_latest_app_version',{p_platform:'Android'});if(!active||result.error)return;const row=Array.isArray(result.data)?result.data[0]:result.data;if(!row||Number(row.version_code)<=installedCode){setAvailable(null);return}setAvailable(row as PublishedAppVersion)};void check();const sub=AppState.addEventListener('change',state=>{if(state==='active')void check()});return()=>{active=false;sub.remove()}},[installedCode]);
 const mandatory=!!available&&Number(available.minimum_version_code)>installedCode;
 const install=async()=>{if(!available||busy)return;setBusy(true);try{
  const signed=await supabase.functions.invoke('buyer-package-download',{body:{package_id:available.package_id}});
  if(signed.error||!signed.data?.signed_url)throw new Error('signed_download_failed');
  const root=FileSystem.documentDirectory;if(!root)throw new Error('device_storage_unavailable');
  const folder=root+'updates/';await FileSystem.makeDirectoryAsync(folder,{intermediates:true});
  const downloaded=await FileSystem.downloadAsync(signed.data.signed_url,folder+'satfeed-'+available.version_code+'-'+Date.now()+'.apk');
  if(downloaded.status<200||downloaded.status>=300)throw new Error('apk_download_failed');
  const contentUri=await FileSystem.getContentUriAsync(downloaded.uri);
  await IntentLauncher.startActivityAsync('android.intent.action.INSTALL_PACKAGE',{data:contentUri,type:'application/vnd.android.package-archive',flags:1});
 }catch(error){Alert.alert('Mise à jour Android','Le téléchargement ou le lancement de l’installation a échoué. Vérifie l’autorisation « Installer des applications inconnues » puis réessaie.');try{await IntentLauncher.startActivityAsync('android.settings.MANAGE_UNKNOWN_APP_SOURCES',{data:'package:com.europeansatfeed.buyerapp'})}catch{}}finally{setBusy(false)}};
 if(!available||(!mandatory&&dismissedCode===Number(available.version_code)))return null;
 const card=<View style={mandatory?u.mandatoryCard:u.wrap}><Text style={u.title}>Mise à jour disponible — Version {available.version_name}</Text>{!!available.release_notes&&<Text style={u.notes}>{available.release_notes}</Text>}<View style={u.actions}><Pressable disabled={busy} onPress={()=>void install()} style={u.primary}><Text style={u.primaryText}>{busy?'Préparation…':'Mettre à jour l’application'}</Text></Pressable>{!mandatory&&<Pressable onPress={()=>setDismissedCode(Number(available.version_code))} style={u.later}><Text style={u.laterText}>Plus tard</Text></Pressable>}</View></View>;
 if(mandatory)return <Modal visible transparent animationType="fade" onRequestClose={()=>{}}><View style={u.blocking}>{card}</View></Modal>;
 return card;
}
const u=StyleSheet.create({blocking:{flex:1,backgroundColor:'#020817E8',justifyContent:'center',padding:20},mandatoryCard:{backgroundColor:'#172A45',borderColor:'#E7C94A',borderWidth:1,borderRadius:14,padding:16,gap:10},wrap:{position:'absolute',top:8,left:12,right:12,zIndex:999,backgroundColor:'#172A45',borderColor:'#E7C94A',borderWidth:1,borderRadius:14,padding:13,gap:8},title:{color:'#F4D44E',fontSize:12,fontWeight:'900'},notes:{color:'#E8EDF6',fontSize:10},actions:{flexDirection:'row',alignItems:'center',gap:8,flexWrap:'wrap'},primary:{backgroundColor:'#F4D44E',paddingHorizontal:12,paddingVertical:9,borderRadius:9},primaryText:{color:'#080F20',fontSize:10,fontWeight:'900'},later:{paddingHorizontal:10,paddingVertical:9},laterText:{color:'#D8E2F2',fontSize:10,fontWeight:'800'}});

const s=StyleSheet.create({root:{flex:1,backgroundColor:'#080F20'}});
