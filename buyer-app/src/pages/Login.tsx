import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import {isTauri} from '@tauri-apps/api/core';
import {openUrl} from '@tauri-apps/plugin-opener';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { C } from '../theme';
import { BrandLogo } from '../components/branding/Branding';

const PORTAL_URL = new URL('https://european-satfeed-premium.satfeed.workers.dev/app-download/?native=1');
type Lang = 'fr'|'en'|'cn'|'in'|'pt';
const COPY:Record<Lang,{eyebrow:string;title:string;copy:string;telegram:string;discord:string;opening:string;error:string;footer:string}> = {
 fr:{eyebrow:'ACCÈS MEMBRE',title:'Connexion',copy:'Connecte-toi avec Telegram ou Discord pour accéder à ton espace.',telegram:'Continuer avec Telegram',discord:'Continuer avec Discord',opening:'Ouverture de la connexion sécurisée…',error:'Impossible d’ouvrir la page de connexion sécurisée.',footer:'EUROPEAN SATFEED PREMIUM'},
 en:{eyebrow:'MEMBER ACCESS',title:'Sign in',copy:'Continue with Telegram or Discord to access your member area.',telegram:'Continue with Telegram',discord:'Continue with Discord',opening:'Opening secure sign-in…',error:'The secure sign-in page could not be opened.',footer:'EUROPEAN SATFEED PREMIUM'},
 cn:{eyebrow:'会员访问',title:'登录',copy:'使用 Telegram 或 Discord 登录会员中心。',telegram:'使用 Telegram 继续',discord:'使用 Discord 继续',opening:'正在打开安全登录…',error:'无法打开安全登录页面。',footer:'EUROPEAN SATFEED PREMIUM'},
 in:{eyebrow:'सदस्य प्रवेश',title:'साइन इन',copy:'अपने सदस्य क्षेत्र में जाने के लिए Telegram या Discord से जारी रखें।',telegram:'Telegram से जारी रखें',discord:'Discord से जारी रखें',opening:'सुरक्षित साइन-इन खुल रहा है…',error:'सुरक्षित साइन-इन पेज नहीं खुल सका।',footer:'EUROPEAN SATFEED PREMIUM'},
 pt:{eyebrow:'ACESSO DE MEMBRO',title:'Entrar',copy:'Continua com Telegram ou Discord para aceder à tua área de membro.',telegram:'Continuar com Telegram',discord:'Continuar com Discord',opening:'A abrir acesso seguro…',error:'Não foi possível abrir a página de acesso seguro.',footer:'EUROPEAN SATFEED PREMIUM'}
};
export default function Login({busy=false}:{busy?:boolean}){
 const [opening,setOpening]=useState(false),[message,setMessage]=useState(''),[language,setLanguage]=useState<Lang>('en');
 useEffect(()=>{let active=true;AsyncStorage.getItem('esp-language').then(v=>{if(active&&v&&v in COPY)setLanguage(v as Lang)}).catch(()=>{});return()=>{active=false}},[]);
 const t=COPY[language];
 const chooseLanguage=async(v:Lang)=>{setLanguage(v);try{await AsyncStorage.setItem('esp-language',v)}catch{}};
 const openPortal=async(provider:'telegram'|'discord')=>{if(opening||busy)return;setOpening(true);setMessage('');try{const target=new URL(PORTAL_URL.toString());if(provider==='discord')target.searchParams.set('provider','discord');if(isTauri())await openUrl(target.toString());else await Linking.openURL(target.toString())}catch{setMessage(t.error)}finally{setOpening(false)}};
 return <View style={s.root}>
  <View style={s.top}><Text style={s.topLabel}>{t.eyebrow}</Text><View style={s.lang}>{(['fr','en','cn','in','pt'] as Lang[]).map(v=><Pressable key={v} onPress={()=>void chooseLanguage(v)} style={[s.langButton,language===v&&s.langActive]}><Text style={[s.langText,language===v&&s.langTextActive]}>{v.toUpperCase()}</Text></Pressable>)}</View></View>
  <BrandLogo />
  <View style={s.card}>
   <Text style={s.eyebrow}>{t.eyebrow}</Text><Text style={s.title}>{t.title}</Text><Text style={s.copy}>{t.copy}</Text>
   <Pressable onPress={()=>void openPortal('telegram')} disabled={opening||busy} style={s.telegram}><Text style={s.telegramText}>{t.telegram}</Text><Text style={s.arrow}>↗</Text></Pressable>
   <Pressable onPress={()=>void openPortal('discord')} disabled={opening||busy} style={s.discord}><Image source={{uri:'https://cdn.simpleicons.org/discord/FFFFFF'}} style={s.discordIcon}/><Text style={s.discordText}>{t.discord}</Text><Text style={s.arrow}>↗</Text></Pressable>
   {(opening||busy)&&<ActivityIndicator color={C.blue} style={{marginTop:16}}/>}
   {!!message&&<Text style={s.error}>{message}</Text>}
  </View>
  <Text style={s.footer}>{t.footer}</Text>
 </View>;
}
const s=StyleSheet.create({
 root:{flex:1,justifyContent:'center',padding:22,gap:25,width:'100%',maxWidth:560,alignSelf:'center'},
 top:{position:'absolute',top:12,right:18,left:18,flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:10},
 topLabel:{color:'#8FA4C4',fontSize:9,fontWeight:'800',letterSpacing:1.5},
 lang:{flexDirection:'row',padding:3,borderRadius:30,backgroundColor:'#0B172B',borderWidth:1,borderColor:C.line},
 langButton:{paddingVertical:6,paddingHorizontal:7,borderRadius:20},
 langActive:{backgroundColor:'#203554'},
 langText:{color:C.muted,fontSize:8,fontWeight:'900'},
 langTextActive:{color:C.text},
 brand:{flexDirection:'row',alignItems:'center',gap:12,marginBottom:2},brandMark:{width:44,height:44,borderRadius:12,borderWidth:1,borderStyle:'dashed',borderColor:'#536985',backgroundColor:C.surface},brandEyebrow:{color:'#C4D2E7',fontSize:8,fontWeight:'800',letterSpacing:1.6},brandTitle:{color:C.text,fontSize:16,fontWeight:'900',letterSpacing:1.1,marginTop:3},
 card:{backgroundColor:C.surface,borderColor:C.line,borderWidth:1,borderRadius:22,padding:22},
 eyebrow:{color:C.yellow,fontSize:9,fontWeight:'900',letterSpacing:1.8,marginBottom:12},
 title:{color:C.text,fontSize:30,fontWeight:'900',letterSpacing:-.8},
 copy:{color:C.muted,fontSize:13,lineHeight:20,marginTop:12,marginBottom:23},
 telegram:{minHeight:50,backgroundColor:'#229ED9',borderRadius:12,paddingHorizontal:16,flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:10},
 telegramText:{color:'#fff',fontSize:12,fontWeight:'900'},
 discord:{minHeight:50,backgroundColor:'#5865F2',borderRadius:12,paddingHorizontal:16,flexDirection:'row',alignItems:'center',gap:10},
 discordIcon:{width:20,height:20},
 discordText:{color:'#fff',fontSize:12,fontWeight:'900',flex:1},
 arrow:{color:'#fff',fontSize:17,fontWeight:'900'},
 error:{color:'#FF8B8B',fontSize:11,marginTop:14},
 footer:{color:'#71819C',textAlign:'center',fontSize:9,letterSpacing:1.4}
});
