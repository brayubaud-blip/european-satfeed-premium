import React from 'react';
import {Platform,StyleSheet,Text,View} from 'react-native';
import {C} from '../../theme';

function embedUrl(raw:string){
 const match=raw.trim().match(/open\.spotify\.com\/(?:embed\/)?(track|album|playlist|episode|show)\/([A-Za-z0-9]+)/i);
 return match?'https://open.spotify.com/embed/'+match[1].toLowerCase()+'/'+match[2]+'?utm_source=generator&theme=0':null;
}
export default function SpotifyEmbed({url}:{url:string}){
 const src=embedUrl(url);
 if(!src)return <View style={s.fallback}><Text style={s.text}>Spotify · URL non reconnue</Text></View>;
 if(Platform.OS==='web'){
  const playerHeight=/\\/track\\//i.test(src)?152:352;
  return <View style={s.wrap}><Text style={s.heading}>SPOTIFY</Text>{React.createElement('iframe',{src,title:'Spotify profile player',width:'100%',height:String(playerHeight),style:{border:0,borderRadius:12},allow:'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture',loading:'lazy'})}</View>;
 }
 return <View style={s.fallback}><Text style={s.text}>♫ Lecteur Spotify intégré disponible dans la version web.</Text></View>;
}
const s=StyleSheet.create({wrap:{marginTop:14,gap:8,overflow:'hidden'},heading:{color:C.yellow,fontSize:9,fontWeight:'900',letterSpacing:1.2},fallback:{marginTop:14,padding:12,borderRadius:10,backgroundColor:'#163C2C'},text:{color:'#9DE8B9',fontSize:10,fontWeight:'800'}});