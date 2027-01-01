import React,{useEffect,useState} from 'react';
import {ActivityIndicator,Alert,Image,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import {supabase} from '../../lib/supabase';
import {C} from '../theme';

type Category={id:string;name:string;slug:string;position:number};
type Channel={id:string;name:string;slug:string;description:string|null;visibility:'public'|'private';read_only:boolean;is_announcement:boolean;position:number};
type Content={id:string;category_id:string;cover_url:string|null;cover_path:string|null;title:string;description:string|null;player:string|null;match_competition:string|null;content_type:'comp'|'folder';private_link:string;status:'coming_soon'|'published'|'hidden';position:number};
type Status=Content['status'];
type AccessRequest={id:string;telegram_user_id:number|null;telegram_username:string|null;gmail:string|null;discord_id:string|null;discord_username:string|null;created_at:string};

export default function OwnerConsole({onBack}:{onBack:()=>void}){
 const [categories,setCategories]=useState<Category[]>([]);
 const [channels,setChannels]=useState<Channel[]>([]);
 const [contents,setContents]=useState<Content[]>([]);
 const [accessRequests,setAccessRequests]=useState<AccessRequest[]>([]);
 const [error,setError]=useState('');
 const [busy,setBusy]=useState(false);
 const [catName,setCatName]=useState('');
 const [editCat,setEditCat]=useState<Category|null>(null);
 const [channelName,setChannelName]=useState('');
 const [editChannel,setEditChannel]=useState<Channel|null>(null);
 const [formOpen,setFormOpen]=useState(false);
 const [editContent,setEditContent]=useState<Content|null>(null);
 const [categoryId,setCategoryId]=useState('');
 const [coverUrl,setCoverUrl]=useState('');
 const [coverPath,setCoverPath]=useState<string|null>(null);
 const [title,setTitle]=useState('');
 const [description,setDescription]=useState('');
 const [player,setPlayer]=useState('');
 const [match,setMatch]=useState('');
 const [kind,setKind]=useState<'comp'|'folder'>('comp');
 const [privateLink,setPrivateLink]=useState('');
 const [status,setStatus]=useState<Status>('published');

 const load=async()=>{
  setBusy(true);setError('');
  const [a,b,c,d]=await Promise.all([
   supabase.rpc('buyer_catalog_categories'),
   supabase.rpc('buyer_channels_list'),
   supabase.rpc('buyer_owner_list_contents'),
   supabase.rpc('buyer_owner_list_access_requests')
  ]);
  if(a.error||b.error||c.error){setError('Owner data unavailable. Confirm Owner access and apply the pending Buyer-App migration.');setBusy(false);return;}
  const cs=(a.data||[]) as Category[];
  setCategories(cs);setChannels((b.data||[]) as Channel[]);setContents((c.data||[]) as Content[]);setAccessRequests(d.error?[]:(d.data||[]) as AccessRequest[]);
  if(!categoryId&&cs[0])setCategoryId(cs[0].id);
  setBusy(false);
 };
 useEffect(()=>{void load();},[]);

 const decideAccess=async(item:AccessRequest,decision:'approved'|'rejected')=>{setBusy(true);const r=await supabase.rpc('buyer_owner_decide_access_request',{p_request_id:item.id,p_decision:decision});if(r.error)setError(r.error.message);await load();};
 const pickBrandLogo=async()=>{setError('');const result=await ImagePicker.launchImageLibraryAsync({mediaTypes:['images'],allowsEditing:true,aspect:[1,1],quality:0.9});if(result.canceled||!result.assets[0])return;const asset=result.assets[0];if(!asset.mimeType?.startsWith('image/')||(asset.fileSize||0)>2097152){setError('Choose an image under 2 MB.');return;}setBusy(true);try{const response=await fetch(asset.uri);const bytes=await response.arrayBuffer();const ext=(asset.fileName?.split('.').pop()||'png').toLowerCase();const path='logo/official-'+Date.now()+'.'+ext;const uploaded=await supabase.storage.from('esp-branding').upload(path,bytes,{upsert:false,contentType:asset.mimeType||'image/png'});if(uploaded.error)throw uploaded.error;const saved=await supabase.from('esp_branding').upsert({id:true,logo_path:path},{onConflict:'id'});if(saved.error)throw saved.error;}catch(e){setError(e instanceof Error?e.message:'Logo upload failed.');}finally{setBusy(false);}};
 const slug=(v:string)=>v.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
 const resetContent=()=>{setEditContent(null);setFormOpen(false);setCoverUrl('');setCoverPath(null);setTitle('');setDescription('');setPlayer('');setMatch('');setKind('comp');setPrivateLink('');setStatus('published');if(categories[0])setCategoryId(categories[0].id);};
 const startAdd=()=>{resetContent();setFormOpen(true);};
 const startEdit=(item:Content)=>{setEditContent(item);setFormOpen(true);setCategoryId(item.category_id);setCoverUrl(item.cover_url||'');setCoverPath(item.cover_path);setTitle(item.title);setDescription(item.description||'');setPlayer(item.player||'');setMatch(item.match_competition||'');setKind(item.content_type);setPrivateLink(item.private_link);setStatus(item.status);};

 const saveCategory=async()=>{
  const name=catName.trim();if(!name)return;
  const r=await supabase.rpc('buyer_owner_save_category',{p_id:editCat?.id||null,p_name:name,p_slug:slug(name),p_position:editCat?.position??categories.length});
  if(r.error){setError(r.error.message);return;}setCatName('');setEditCat(null);await load();
 };
 const moveCategory=async(c:Category,d:number)=>{
  const index=categories.findIndex(x=>x.id===c.id),target=categories[index+d];if(!target)return;
  const a=await supabase.rpc('buyer_owner_save_category',{p_id:c.id,p_name:c.name,p_slug:c.slug,p_position:target.position});
  const b=await supabase.rpc('buyer_owner_save_category',{p_id:target.id,p_name:target.name,p_slug:target.slug,p_position:c.position});
  if(a.error||b.error)setError('Could not reorder categories.');await load();
 };
 const saveChannel=async()=>{
  const name=channelName.trim();if(!name)return;
  const ann=!!editChannel?.is_announcement||/announcement|premium update|annonce/i.test(name);
  const r=await supabase.rpc('buyer_owner_save_channel',{p_id:editChannel?.id||null,p_name:name,p_slug:slug(name),p_description:editChannel?.description||(ann?'Official Owner announcements':null),p_visibility:ann?'private':(editChannel?.visibility||'public'),p_read_only:ann?true:(editChannel?.read_only||false),p_is_announcement:ann,p_position:editChannel?.position??channels.length});
  if(r.error){setError(r.error.message);return;}setChannelName('');setEditChannel(null);await load();
 };
 const toggleChannel=async(c:Channel)=>{
  const visibility=c.visibility==='public'?'private':'public';
  const r=await supabase.rpc('buyer_owner_save_channel',{p_id:c.id,p_name:c.name,p_slug:c.slug,p_description:c.description,p_visibility:visibility,p_read_only:visibility==='private'?true:c.read_only,p_is_announcement:c.is_announcement,p_position:c.position});
  if(r.error)setError(r.error.message);await load();
 };
 const toggleReadOnly=async(c:Channel)=>{
  const r=await supabase.rpc('buyer_owner_save_channel',{p_id:c.id,p_name:c.name,p_slug:c.slug,p_description:c.description,p_visibility:c.visibility,p_read_only:!c.read_only,p_is_announcement:c.is_announcement,p_position:c.position});
  if(r.error)setError(r.error.message);await load();
 };
 const deleteChannel=(c:Channel)=>Alert.alert('Delete channel?',c.name,[{text:'Cancel',style:'cancel'},{text:'Delete',style:'destructive',onPress:async()=>{const r=await supabase.rpc('buyer_owner_delete_channel',{p_id:c.id});if(r.error)setError(r.error.message);await load();}}]);

 const pickCover=async()=>{
  setError('');
  const result=await ImagePicker.launchImageLibraryAsync({mediaTypes:['images'],allowsEditing:true,aspect:[4,5],quality:0.88});
  if(result.canceled||!result.assets[0])return;
  const asset=result.assets[0];
  setBusy(true);
  try{
   const response=await fetch(asset.uri);
   if(!response.ok)throw new Error('Unable to read the selected image.');
   const blob=await response.blob();
   const extension=(asset.fileName?.split('.').pop()||asset.mimeType?.split('/')[1]||'jpg').toLowerCase().replace(/[^a-z0-9]/g,'')||'jpg';
   const path='content/'+Date.now()+'-'+Math.random().toString(36).slice(2,9)+'.'+extension;
   const uploaded=await supabase.storage.from('buyer-catalog-covers').upload(path,blob,{contentType:asset.mimeType||'image/jpeg',upsert:false});
   if(uploaded.error)throw uploaded.error;
   const url=supabase.storage.from('buyer-catalog-covers').getPublicUrl(path).data.publicUrl;
   setCoverUrl(url);setCoverPath(path);
  }catch(e){setError(e instanceof Error?e.message:'Cover upload failed.');}
  finally{setBusy(false);}
 };
 const saveContent=async(nextCoverUrl:string|null=coverUrl,nextCoverPath:string|null=coverPath)=>{
  if(!categoryId||!title.trim()||!privateLink.trim()){setError('Category, title and private link are required.');return;}
  setBusy(true);setError('');
  const previousPath=editContent?.cover_path||null;
  const r=await supabase.rpc('buyer_owner_save_content',{
   p_id:editContent?.id||null,p_category_id:categoryId,p_cover_url:nextCoverUrl||null,p_cover_path:nextCoverPath,
   p_title:title.trim(),p_description:description.trim()||null,p_player:player.trim()||null,
   p_match_competition:match.trim()||null,p_content_type:kind,p_private_link:privateLink.trim(),
   p_status:status,p_position:editContent?.position??0
  });
  if(r.error){setError(r.error.message);setBusy(false);return;}
  if(previousPath&&previousPath!==nextCoverPath){
   const removed=await supabase.storage.from('buyer-catalog-covers').remove([previousPath]);
   if(removed.error)setError('Content saved, but the previous cover file could not be removed.');
  }
  resetContent();await load();
 };
 const removeCover=async()=>{
  if(!editContent){setCoverUrl('');setCoverPath(null);return;}
  await saveContent(null,null);
 };
 const deleteContent=(item:Content)=>Alert.alert('Delete content?',item.title,[{text:'Cancel',style:'cancel'},{text:'Delete',style:'destructive',onPress:async()=>{
  setBusy(true);const r=await supabase.rpc('buyer_owner_delete_content',{p_id:item.id});
  if(r.error)setError(r.error.message);
  else if(item.cover_path)await supabase.storage.from('buyer-catalog-covers').remove([item.cover_path]);
  setBusy(false);await load();
 }}]);
 const field=(v:string,fn:(x:string)=>void,placeholder:string,multiline=false)=><TextInput value={v} onChangeText={fn} placeholder={placeholder} placeholderTextColor={C.muted} multiline={multiline} style={[s.input,multiline&&s.multiline]}/>;

 return <ScrollView style={s.root} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
  <Pressable onPress={onBack}><Text style={s.back}>‹ BACK TO PROFILE</Text></Pressable>
  <Text style={s.kicker}>OWNER TOOLS</Text><Text style={s.title}>CATALOGUE & SALONS</Text>
  <View style={s.card}>
   <Text style={s.section}>ACCESS REQUESTS · {accessRequests.length}</Text>
   {!accessRequests.length?<Text style={s.hint}>No verified access requests.</Text>:accessRequests.map(item=><View key={item.id} style={s.row}><View style={{flex:1}}><Text style={s.rowText}>{item.telegram_username?'@'+item.telegram_username:item.discord_username||'Verified member'}</Text><Text style={s.hint}>{item.telegram_user_id?'Telegram ID · '+item.telegram_user_id:item.discord_id?'Discord ID · '+item.discord_id:'Account'}{item.gmail?' · '+item.gmail:''}</Text></View><Pressable onPress={()=>void decideAccess(item,'approved')}><Text style={s.action}>APPROVE</Text></Pressable><Pressable onPress={()=>void decideAccess(item,'rejected')}><Text style={s.danger}>REJECT</Text></Pressable></View>)}
  </View>
  <View style={s.card}>
   <Text style={s.section}>OFFICIAL BRAND LOGO</Text>
   <Text style={s.hint}>Upload the official logo from this device. It appears in the portal and Buyer-App.</Text>
   <Pressable onPress={()=>void pickBrandLogo()} style={s.smallButton}><Text style={s.buttonText}>UPLOAD OFFICIAL LOGO</Text></Pressable>
  </View>
  <View style={s.card}>
   <Text style={s.section}>CATEGORIES · RENAME / REORDER</Text>
   {categories.map(c=><View key={c.id} style={s.row}><Text style={s.rowText}>{c.position+1}. {c.name}</Text><Pressable onPress={()=>{setEditCat(c);setCatName(c.name);}}><Text style={s.action}>EDIT</Text></Pressable><Pressable onPress={()=>void moveCategory(c,-1)}><Text style={s.action}>↑</Text></Pressable><Pressable onPress={()=>void moveCategory(c,1)}><Text style={s.action}>↓</Text></Pressable></View>)}
   {field(catName,setCatName,editCat?'Rename category':'New category name')}
   <View style={s.actions}><Pressable onPress={()=>void saveCategory()} style={s.smallButton}><Text style={s.buttonText}>{editCat?'SAVE CATEGORY':'＋ ADD CATEGORY'}</Text></Pressable>{!!editCat&&<Pressable onPress={()=>{setEditCat(null);setCatName('');}}><Text style={s.action}>CANCEL</Text></Pressable>}</View>
  </View>

  <View style={s.card}>
   <View style={s.sectionRow}><Text style={s.section}>CONTENTS · {contents.length} RECORDS</Text><Pressable onPress={startAdd} style={s.smallButton}><Text style={s.buttonText}>＋ ADD CONTENT</Text></Pressable></View>
   {formOpen&&<View style={s.form}>
    <Text style={s.formTitle}>{editContent?'EDIT CONTENT':'NEW CONTENT'}</Text>
    <Text style={s.label}>COVER</Text>
    {coverUrl?<Image source={{uri:coverUrl}} style={s.preview}/>:<View style={[s.preview,s.emptyCover]}><Text style={s.hint}>No cover selected</Text></View>}
    <View style={s.actions}><Pressable onPress={()=>void pickCover()} style={s.smallButton}><Text style={s.buttonText}>UPLOAD FROM DEVICE</Text></Pressable><Pressable onPress={()=>void removeCover()}><Text style={s.danger}>REMOVE COVER</Text></Pressable></View>
    {field(coverUrl,v=>{setCoverUrl(v);setCoverPath(null);},'Or paste cover image URL')}
    {field(title,setTitle,'Title *')}
    {field(description,setDescription,'Description / text',true)}
    {field(player,setPlayer,'Player')}
    {field(match,setMatch,'Match / competition')}
    <Text style={s.label}>CATEGORY</Text><View style={s.wrap}>{categories.map(c=><Pressable key={c.id} onPress={()=>setCategoryId(c.id)} style={[s.choice,categoryId===c.id&&s.selected]}><Text style={[s.choiceText,categoryId===c.id&&s.selectedText]}>{c.name}</Text></Pressable>)}</View>
    <Text style={s.label}>TYPE</Text><View style={s.wrap}>{(['comp','folder'] as const).map(k=><Pressable key={k} onPress={()=>setKind(k)} style={[s.choice,kind===k&&s.selected]}><Text style={[s.choiceText,kind===k&&s.selectedText]}>{k.toUpperCase()}</Text></Pressable>)}</View>
    {field(privateLink,setPrivateLink,'Private link *')}
    <Text style={s.label}>STATUS</Text><View style={s.wrap}>{(['coming_soon','published','hidden'] as const).map(v=><Pressable key={v} onPress={()=>setStatus(v)} style={[s.choice,status===v&&s.selected]}><Text style={[s.choiceText,status===v&&s.selectedText]}>{v.replace('_',' ').toUpperCase()}</Text></Pressable>)}</View>
    <View style={s.actions}><Pressable disabled={busy} onPress={()=>void saveContent()} style={[s.button,busy&&s.disabled]}><Text style={s.buttonText}>{busy?'SAVING…':editContent?'SAVE CHANGES':'SAVE CONTENT'}</Text></Pressable><Pressable onPress={resetContent}><Text style={s.action}>CANCEL</Text></Pressable></View>
   </View>}
   {busy&&!formOpen?<ActivityIndicator color={C.yellow}/>:contents.map(item=><View key={item.id} style={s.contentRow}>
    {item.cover_url?<Image source={{uri:item.cover_url}} style={s.thumb}/>:<View style={[s.thumb,s.emptyCover]}><Text style={s.hint}>—</Text></View>}
    <View style={s.contentInfo}><Text style={s.rowText}>{item.title}</Text><Text style={s.hint}>{categories.find(c=>c.id===item.category_id)?.name||'Uncategorised'} · {item.content_type.toUpperCase()} · {item.status.replace('_',' ').toUpperCase()}</Text></View>
    <Pressable onPress={()=>startEdit(item)}><Text style={s.action}>EDIT</Text></Pressable><Pressable onPress={()=>deleteContent(item)}><Text style={s.danger}>DELETE</Text></Pressable>
   </View>)}
   {!contents.length&&!busy?<Text style={s.hint}>No Buyer-App content yet. Existing catalogue items are not imported automatically.</Text>:null}
  </View>

  <View style={s.card}>
   <Text style={s.section}>CHANNELS · RENAME / ACCESS / DELETE</Text>
   {channels.map(c=><View key={c.id} style={s.row}><View style={{flex:1}}><Text style={s.rowText}>{c.visibility==='private'||c.read_only?'🔒  ':''}{c.name}</Text><Text style={s.hint}>{c.visibility.toUpperCase()} · {c.read_only?'READ ONLY':'WRITABLE'}</Text></View><Pressable onPress={()=>{setEditChannel(c);setChannelName(c.name);}}><Text style={s.action}>EDIT</Text></Pressable><Pressable onPress={()=>void toggleChannel(c)}><Text style={s.action}>{c.visibility==='public'?'PRIVATE':'PUBLIC'}</Text></Pressable>{!c.is_announcement&&<Pressable onPress={()=>void toggleReadOnly(c)}><Text style={s.action}>{c.read_only?'ENABLE WRITE':'READ ONLY'}</Text></Pressable>}<Pressable onPress={()=>deleteChannel(c)}><Text style={s.danger}>DELETE</Text></Pressable></View>)}
   {field(channelName,setChannelName,editChannel?'Rename channel':'New channel / Announcements')}
   <View style={s.actions}><Pressable onPress={()=>void saveChannel()} style={s.smallButton}><Text style={s.buttonText}>{editChannel?'SAVE CHANNEL':'CREATE CHANNEL'}</Text></Pressable>{!!editChannel&&<Pressable onPress={()=>{setEditChannel(null);setChannelName('');}}><Text style={s.action}>CANCEL</Text></Pressable>}</View>
   <Text style={s.hint}>Announcements and Premium Updates are locked for buyers. Private channels are read-only for buyers. Owner can publish in every channel.</Text>
  </View>
  {!!error&&<Text style={s.error}>{error}</Text>}
  <Text style={s.hint}>Owner actions are checked server-side. The client cannot grant or edit its own role.</Text>
 </ScrollView>;
}

const s=StyleSheet.create({
 root:{flex:1,backgroundColor:C.bg},content:{padding:18,paddingBottom:40,maxWidth:900,width:'100%',alignSelf:'center'},
 back:{color:C.blue,fontSize:11,fontWeight:'900',marginBottom:22},kicker:{color:C.yellow,fontSize:9,fontWeight:'900',letterSpacing:2},
 title:{color:C.text,fontSize:25,fontWeight:'900',marginTop:5,marginBottom:18},
 card:{backgroundColor:C.surface,borderWidth:1,borderColor:C.line,borderRadius:15,padding:16,marginBottom:13},
 section:{color:C.yellow,fontSize:10,fontWeight:'900',letterSpacing:1.4,marginBottom:12},sectionRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},
 row:{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:12,borderTopWidth:1,borderTopColor:C.line},rowText:{color:C.text,fontSize:12,fontWeight:'800',flex:1},
 contentRow:{flexDirection:'row',alignItems:'center',gap:9,paddingVertical:10,borderTopWidth:1,borderTopColor:C.line},
 contentInfo:{flex:1,gap:5},thumb:{width:42,height:52,borderRadius:6,backgroundColor:C.soft},preview:{width:116,height:145,borderRadius:10,backgroundColor:C.soft,marginTop:8},emptyCover:{alignItems:'center',justifyContent:'center'},
 hint:{color:C.muted,fontSize:9,marginTop:5},label:{color:C.muted,fontSize:9,fontWeight:'900',marginTop:12},
 action:{color:C.blue,fontSize:8,fontWeight:'900'},danger:{color:C.red,fontSize:8,fontWeight:'900'},
 input:{backgroundColor:C.bg,borderWidth:1,borderColor:C.line,borderRadius:10,padding:12,color:C.text,marginTop:12},multiline:{minHeight:82,textAlignVertical:'top'},
 button:{backgroundColor:C.yellow,borderRadius:10,padding:14,alignItems:'center',marginTop:9},smallButton:{backgroundColor:C.yellow,borderRadius:9,paddingHorizontal:12,paddingVertical:11,alignItems:'center',marginTop:9},
 buttonText:{color:C.bg,fontSize:9,fontWeight:'900'},actions:{flexDirection:'row',alignItems:'center',gap:15,flexWrap:'wrap'},wrap:{flexDirection:'row',flexWrap:'wrap',gap:7,marginTop:10},
 choice:{borderWidth:1,borderColor:C.line,borderRadius:18,paddingHorizontal:12,paddingVertical:8},selected:{backgroundColor:C.yellow,borderColor:C.yellow},
 choiceText:{color:C.muted,fontSize:9,fontWeight:'900'},selectedText:{color:C.bg},error:{color:C.red,marginVertical:10},form:{borderTopWidth:1,borderTopColor:C.line,marginTop:12,paddingTop:12},
 formTitle:{color:C.text,fontSize:14,fontWeight:'900'},disabled:{opacity:0.55}
});
