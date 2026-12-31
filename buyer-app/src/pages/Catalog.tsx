import React,{useCallback,useEffect,useState} from 'react';
import {ActivityIndicator,Image,Pressable,ScrollView,StyleSheet,Text,TextInput,View,Linking} from 'react-native';
import {supabase} from '../../lib/supabase';
import {C} from '../theme';

type Category={id:string;name:string;slug:string;position:number};
type Content={id:string;category_id:string;cover_url:string|null;title:string;description:string|null;player:string|null;match_competition:string|null;content_type:'comp'|'folder';status:'coming_soon'|'published'|'hidden';position:number};

export default function Catalog({onBack,isOwner=false,onManage}:{onBack:()=>void;isOwner?:boolean;onManage?:()=>void}){
 const [categories,setCategories]=useState<Category[]>([]);
 const [items,setItems]=useState<Content[]>([]);
 const [selected,setSelected]=useState('');
 const [search,setSearch]=useState('');
 const [busy,setBusy]=useState(true);
 const [error,setError]=useState('');
 const load=useCallback(async()=>{
  setBusy(true);setError('');
  const [a,b]=await Promise.all([
   supabase.rpc('buyer_catalog_categories'),
   supabase.rpc('buyer_catalog_contents',{p_category:selected||null,p_search:search||null})
  ]);
  if(a.error||b.error){setError('Catalogue unavailable. Confirm Buyer-App access and apply the pending migration.');}
  else{setCategories((a.data||[]) as Category[]);setItems((b.data||[]) as Content[]);}
  setBusy(false);
 },[selected,search]);
 useEffect(()=>{void load();},[load]);
 const open=async(item:Content)=>{
  if(item.status!=='published'){setError('This content is not published yet.');return;}
  const r=await supabase.rpc('buyer_catalog_get_link',{p_content_id:item.id});
  if(r.error||typeof r.data!=='string'){setError('Private link unavailable for this account.');return;}
  await Linking.openURL(r.data);
 };
 return <ScrollView style={s.root} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
  <Pressable onPress={onBack}><Text style={s.back}>‹ BACK TO PROFILE</Text></Pressable>
  <View style={s.heading}><View style={{flex:1}}><Text style={s.kicker}>EUROPEAN SATFEED PREMIUM</Text><Text style={s.title}>CATALOGUE / FOLDERS</Text></View>
   {isOwner&&<Pressable onPress={onManage} style={s.add}><Text style={s.addText}>＋ ADD CONTENT</Text></Pressable>}
  </View>
  <TextInput value={search} onChangeText={setSearch} placeholder="Search title, player, description or match…" placeholderTextColor={C.muted} style={s.search}/>
  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filters}>
   <Pressable onPress={()=>setSelected('')} style={[s.chip,!selected&&s.active]}><Text style={[s.chipText,!selected&&s.activeText]}>ALL</Text></Pressable>
   {categories.map(c=><Pressable key={c.id} onPress={()=>setSelected(c.id)} style={[s.chip,selected===c.id&&s.active]}><Text style={[s.chipText,selected===c.id&&s.activeText]}>{c.name.toUpperCase()}</Text></Pressable>)}
  </ScrollView>
  {busy?<ActivityIndicator color={C.yellow} style={{margin:28}}/>:error?<Text style={s.error}>{error}</Text>:items.length===0?<Text style={s.empty}>No content in this category yet.</Text>:items.map(item=><Pressable key={item.id} onPress={()=>void open(item)} style={s.card}>
   {item.cover_url?<Image source={{uri:item.cover_url}} style={s.cover}/>:<View style={[s.cover,s.placeholder]}><Text style={s.placeholderText}>COVER</Text></View>}
   <View style={s.details}><View style={s.metaTop}><Text style={s.type}>{item.content_type.toUpperCase()}</Text><Text style={[s.status,item.status==='published'?s.published:item.status==='coming_soon'?s.soon:s.hidden]}>{item.status.replace('_',' ').toUpperCase()}</Text></View>
    <Text style={s.itemTitle}>{item.title}</Text>{!!item.player&&<Text style={s.meta}>{item.player}</Text>}{!!item.match_competition&&<Text style={s.meta}>{item.match_competition}</Text>}{!!item.description&&<Text style={s.description} numberOfLines={3}>{item.description}</Text>}
    <Text style={item.status==='published'?s.open:s.unavailable}>{item.status==='published'?'OPEN CONTENT ↗':'NOT AVAILABLE YET'}</Text>
   </View>
  </Pressable>)}
  <Text style={s.note}>Private content links are requested from the server only when a published item is opened.</Text>
 </ScrollView>;
}
const s=StyleSheet.create({
 root:{flex:1,backgroundColor:C.bg},content:{padding:18,paddingBottom:40,maxWidth:900,width:'100%',alignSelf:'center'},
 back:{color:C.blue,fontWeight:'900',fontSize:11,marginBottom:22},
 heading:{flexDirection:'row',alignItems:'center',gap:12,marginBottom:16},
 kicker:{color:C.yellow,fontSize:9,fontWeight:'900',letterSpacing:2},title:{color:C.text,fontSize:25,fontWeight:'900',marginTop:5},
 add:{backgroundColor:C.yellow,borderRadius:10,paddingHorizontal:13,paddingVertical:12},addText:{color:C.bg,fontSize:9,fontWeight:'900'},
 search:{backgroundColor:C.surface,borderColor:C.line,borderWidth:1,borderRadius:12,padding:13,color:C.text,marginBottom:12},
 filters:{gap:8,paddingBottom:14},chip:{borderWidth:1,borderColor:C.line,borderRadius:22,paddingHorizontal:13,paddingVertical:9},active:{backgroundColor:C.yellow,borderColor:C.yellow},chipText:{color:C.muted,fontSize:9,fontWeight:'900'},activeText:{color:C.bg},
 card:{flexDirection:'row',gap:13,backgroundColor:C.surface,borderWidth:1,borderColor:C.line,borderRadius:15,padding:10,marginBottom:10},
 cover:{width:100,height:125,borderRadius:9,backgroundColor:C.soft},placeholder:{alignItems:'center',justifyContent:'center'},placeholderText:{color:C.muted,fontSize:10,fontWeight:'900'},
 details:{flex:1,justifyContent:'center',gap:5},metaTop:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},type:{color:C.yellow,fontSize:8,fontWeight:'900',letterSpacing:1},status:{fontSize:8,fontWeight:'900'},published:{color:C.yellow},soon:{color:C.blue},hidden:{color:C.red},
 itemTitle:{color:C.text,fontWeight:'900',fontSize:15},meta:{color:C.muted,fontSize:10},description:{color:C.muted,fontSize:10,lineHeight:15},open:{color:C.blue,fontSize:9,fontWeight:'900',marginTop:5},unavailable:{color:C.muted,fontSize:9,fontWeight:'900',marginTop:5},
 empty:{color:C.muted,textAlign:'center',padding:30},error:{color:C.red,padding:20},note:{color:C.muted,fontSize:9,textAlign:'center',marginTop:20}
});
