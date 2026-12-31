import React,{useCallback,useEffect,useState} from 'react';
import {ActivityIndicator,Image,Pressable,ScrollView,StyleSheet,Text,TextInput,View,Linking} from 'react-native';
import {supabase} from '../../lib/supabase';import {C} from '../theme';

type Category={id:string;name:string;slug:string;position:number};
type Content={id:string;category_id:string;cover_url:string|null;title:string;player:string|null;match_competition:string|null;content_type:'comp'|'folder';position:number};
export default function Catalog({onBack}:{onBack:()=>void}){
 const [categories,setCategories]=useState<Category[]>([]),[items,setItems]=useState<Content[]>([]),[selected,setSelected]=useState(''),[search,setSearch]=useState(''),[busy,setBusy]=useState(true),[error,setError]=useState('');
 const load=useCallback(async()=>{setBusy(true);setError('');const [a,b]=await Promise.all([supabase.rpc('buyer_catalog_categories'),supabase.rpc('buyer_catalog_contents',{p_category:selected||null,p_search:search||null})]);if(a.error||b.error){setError('Catalogue unavailable. Check Buyer-App access and apply the pending migration.');}else{const cats=(a.data||[]) as Category[];setCategories(cats);setItems((b.data||[]) as Content[]);}setBusy(false);},[selected,search]);
 useEffect(()=>{void load();},[load]);
 const open=async(id:string)=>{const r=await supabase.rpc('buyer_catalog_get_link',{p_content_id:id});if(r.error||typeof r.data!=='string'){setError('Private link unavailable for this account.');return;}await Linking.openURL(r.data);};
 return <ScrollView style={s.root} contentContainerStyle={s.content}>
  <Pressable onPress={onBack}><Text style={s.back}>‹ BACK TO PROFILE</Text></Pressable>
  <Text style={s.kicker}>EUROPEAN SATFEED PREMIUM</Text><Text style={s.title}>CATALOGUE / FOLDERS</Text>
  <TextInput value={search} onChangeText={setSearch} placeholder="Search title, player or match…" placeholderTextColor={C.muted} style={s.search}/>
  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filters}>
   <Pressable onPress={()=>setSelected('')} style={[s.chip,!selected&&s.active]}><Text style={[s.chipText,!selected&&s.activeText]}>ALL</Text></Pressable>
   {categories.map(c=><Pressable key={c.id} onPress={()=>setSelected(c.id)} style={[s.chip,selected===c.id&&s.active]}><Text style={[s.chipText,selected===c.id&&s.activeText]}>{c.name.toUpperCase()}</Text></Pressable>)}
  </ScrollView>
  {busy?<ActivityIndicator color={C.yellow} style={{margin:28}}/>:error?<Text style={s.error}>{error}</Text>:items.length===0?<Text style={s.empty}>No published content in this category yet.</Text>:items.map(item=><Pressable key={item.id} onPress={()=>void open(item.id)} style={s.card}>
   {item.cover_url?<Image source={{uri:item.cover_url}} style={s.cover}/>:<View style={[s.cover,s.placeholder]}><Text style={s.placeholderText}>COVER</Text></View>}
   <View style={s.details}><Text style={s.type}>{item.content_type.toUpperCase()}</Text><Text style={s.itemTitle}>{item.title}</Text>{!!item.player&&<Text style={s.meta}>{item.player}</Text>}{!!item.match_competition&&<Text style={s.meta}>{item.match_competition}</Text>}<Text style={s.open}>OPEN CONTENT ↗</Text></View>
  </Pressable>)}
  <Text style={s.note}>Private download links are requested from the server only when you open an item.</Text>
 </ScrollView>
}
const s=StyleSheet.create({root:{flex:1,backgroundColor:C.bg},content:{padding:18,paddingBottom:40,maxWidth:850,width:'100%',alignSelf:'center'},back:{color:C.blue,fontWeight:'900',fontSize:11,marginBottom:24},kicker:{color:C.yellow,fontSize:9,fontWeight:'900',letterSpacing:2},title:{color:C.text,fontSize:26,fontWeight:'900',marginTop:5,marginBottom:18},search:{backgroundColor:C.surface,borderColor:C.line,borderWidth:1,borderRadius:12,padding:13,color:C.text,marginBottom:12},filters:{gap:8,paddingBottom:14},chip:{borderWidth:1,borderColor:C.line,borderRadius:22,paddingHorizontal:13,paddingVertical:9},active:{backgroundColor:C.yellow,borderColor:C.yellow},chipText:{color:C.muted,fontSize:9,fontWeight:'900'},activeText:{color:C.bg},card:{flexDirection:'row',gap:13,backgroundColor:C.surface,borderWidth:1,borderColor:C.line,borderRadius:15,padding:10,marginBottom:10},cover:{width:100,height:120,borderRadius:9,backgroundColor:C.soft},placeholder:{alignItems:'center',justifyContent:'center'},placeholderText:{color:C.muted,fontSize:10,fontWeight:'900'},details:{flex:1,justifyContent:'center',gap:5},type:{color:C.yellow,fontSize:8,fontWeight:'900',letterSpacing:1},itemTitle:{color:C.text,fontWeight:'900',fontSize:15},meta:{color:C.muted,fontSize:10},open:{color:C.blue,fontSize:9,fontWeight:'900',marginTop:7},empty:{color:C.muted,textAlign:'center',padding:30},error:{color:C.red,padding:20},note:{color:C.muted,fontSize:9,textAlign:'center',marginTop:20}});
