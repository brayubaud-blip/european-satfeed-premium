import React,{useState} from 'react';
import {SafeAreaView,StatusBar,StyleSheet} from 'react-native';
import Login from './src/pages/Login'; import Register from './src/pages/Register'; import Profile from './src/pages/Profile';
type Screen='login'|'register'|'profile';
export default function App(){const [screen,setScreen]=useState<Screen>('login');const [verified,setVerified]=useState(false);
return <SafeAreaView style={s.root}><StatusBar barStyle="light-content" backgroundColor="#080F20"/>
{screen==='login'&&<Login onVerified={()=>{setVerified(true);setScreen('register')}} onPreview={()=>setScreen('profile')}/>}
{screen==='register'&&<Register verified={verified} onCreated={()=>setScreen('profile')} onBack={()=>setScreen('login')}/>}
{screen==='profile'&&<Profile onSignOut={()=>{setVerified(false);setScreen('login')}}/>}</SafeAreaView>}
const s=StyleSheet.create({root:{flex:1,backgroundColor:'#080F20'}});