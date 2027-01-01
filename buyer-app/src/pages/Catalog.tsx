import React,{useCallback,useEffect,useState} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {ActivityIndicator,Image,Pressable,ScrollView,StyleSheet,Text,TextInput,View,Linking} from 'react-native';
import {supabase} from '../../lib/supabase';
import {C} from '../theme';

type Category={id:string;name:string;slug:string;position:number};
type Content={id:string;category_id:string;cover_url:string|null;title:string;description:string|null;player:string|null;match_competition:string|null;content_type:'comp'|'folder';status:'coming_soon'|'published'|'hidden';position:number};
type Lang='fr'|'en'|'cn'|'in'|'pt';
const COPY:Record<Lang,Record<string,string>>={
 fr:{back:'RETOUR AU PROFIL',eyebrow:'EUROPEAN SATFEED PREMIUM',title:'CATALOGUE / DOSSIERS',add:'＋ AJOUTER UN CONTENU',search:'Rechercher un titre, joueur, description ou match…',all:'TOUT',empty:'Aucun contenu dans cette catégorie pour le moment.',cover:'VISUEL',open:'OUVRIR LE CONTENU ↗',unavailable:'PAS ENCORE DISPONIBLE',note:'Les liens privés sont demandés au serveur uniquement à l’ouverture d’un contenu publié.',catalogError:'Catalogue indisponible. Vérifie ton accès Buyer-App.',notPublished:'Ce contenu n’est pas encore publié.',linkError:'Lien privé indisponible pour ce compte.',comp:'COMP',folder:'DOSSIER',coming:'BIENTÔT DISPONIBLE',published:'PUBLIÉ',hidden:'MASQUÉ'},
 en:{back:'BACK TO PROFILE',eyebrow:'EUROPEAN SATFEED PREMIUM',title:'CATALOGUE / FOLDERS',add:'＋ ADD CONTENT',search:'Search title, player, description or match…',all:'ALL',empty:'No content in this category yet.',cover:'COVER',open:'OPEN CONTENT ↗',unavailable:'NOT AVAILABLE YET',note:'Private content links are requested from the server only when a published item is opened.',catalogError:'Catalogue unavailable. Confirm Buyer-App access.',notPublished:'This content is not published yet.',linkError:'Private link unavailable for this account.',comp:'COMP',folder:'FOLDER',coming:'COMING SOON',published:'PUBLISHED',hidden:'HIDDEN'},
 cn:{back:'返回个人资料',eyebrow:'EUROPEAN SATFEED PREMIUM',title:'目录 / 文件夹',add:'＋ 添加内容',search:'搜索标题、球员、描述或比赛…',all:'全部',empty:'此分类目前没有内容。',cover:'封面',open:'打开内容 ↗',unavailable:'暂不可用',note:'只有打开已发布内容时，系统才会向服务器请求私人链接。',catalogError:'目录不可用，请确认 Buyer-App 访问权限。',notPublished:'此内容尚未发布。',linkError:'此账户无法获取私人链接。',comp:'集锦',folder:'文件夹',coming:'即将推出',published:'已发布',hidden:'已隐藏'},
 in:{back:'प्रोफ़ाइल पर वापस',eyebrow:'EUROPEAN SATFEED PREMIUM',title:'कैटलॉग / फ़ोल्डर',add:'＋ सामग्री जोड़ें',search:'शीर्षक, खिलाड़ी, विवरण या मैच खोजें…',all:'सभी',empty:'इस श्रेणी में अभी कोई सामग्री नहीं है।',cover:'कवर',open:'सामग्री खोलें ↗',unavailable:'अभी उपलब्ध नहीं',note:'निजी लिंक केवल प्रकाशित सामग्री खोलने पर सर्वर से माँगा जाता है।',catalogError:'कैटलॉग उपलब्ध नहीं। Buyer-App पहुँच जाँचें।',notPublished:'यह सामग्री अभी प्रकाशित नहीं है।',linkError:'इस खाते के लिए निजी लिंक उपलब्ध नहीं।',comp:'कंप',folder:'फ़ोल्डर',coming:'जल्द उपलब्ध',published:'प्रकाशित',hidden:'छिपा हुआ'},
 pt:{back:'VOLTAR AO PERFIL',eyebrow:'EUROPEAN SATFEED PREMIUM',title:'CATÁLOGO / PASTAS',add:'＋ ADICIONAR CONTEÚDO',search:'Pesquisar título, jogador, descrição ou jogo…',all:'TODOS',empty:'Ainda não existe conteúdo nesta categoria.',cover:'CAPA',open:'ABRIR CONTEÚDO ↗',unavailable:'AINDA NÃO DISPONÍVEL',note:'Os links privados só são pedidos ao servidor quando um conteúdo publicado é aberto.',catalogError:'Catálogo indisponível. Confirma o acesso Buyer-App.',notPublished:'Este conteúdo ainda não foi publicado.',linkError:'Ligação privada indisponível para esta conta.',comp:'COMP',folder:'PASTA',coming:'EM BREVE',published:'PUBLICADO',hidden:'OCULTO'}
};

export default function Catalog({onBack,isOwner=false,onManage}:{onBack:()=>void;isOwner?:boolean;onManage?:()=>void}){
 const [language,setLanguage]=useState<Lang>('en');const t=(key:string)=>COPY[language][key]||key;
 const [categories,setCategories]=useState<Category[]>([]);
 const [items,setItems]=useState<Content[]>([]);
 const [selected,setSelected]=useState('');
 const [search,setSearch]=useState('');
 const [busy,setBusy]=useState(true);
 const [error,setError]=useState('');
 useEffect(()=>{let active=true;AsyncStorage.getItem('esp-language').then(v=>{if(active&&v&&v in COPY)setLanguage(v as Lang)}).catch(()=>{});return()=>{active=false}},[]);
 const load=useCallback(async()=>{
  setBusy(true);setError('');
  const [a,b]=await Promise.all([
   supabase.rpc('buyer_catalog_categories'),
   supabase.rpc('buyer_catalog_contents',{p_category:selected||null,p_search:search||null})
  ]);
  if(a.error||b.error){setError(t('catalogError'));}
  else{setCategories((a.data||[]) as Category[]);setItems((b.data||[]) as Content[]);}
  setBusy(false);
 },[selected,search,language]);
 useEffect(()=>{void load();},[load]);
 const open=async(item:Content)=>{
  if(item.status!=='published'){setError(t('notPublished'));return;}
  const r=await supabase.rpc('buyer_catalog_get_link',{p_content_id:item.id});
  if(r.error||typeof r.data!=='string'){setError(t('linkError'));return;}
  await Linking.openURL(r.data);
 };
 return <ScrollView style={s.root} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
  <Pressable onPress={onBack}><Text style={s.back}>‹ {t('back')}</Text></Pressable>
  <View style={s.heading}><View style={{flex:1}}><Text style={s.kicker}>{t('eyebrow')}</Text><Text style={s.title}>{t('title')}</Text></View>
   {isOwner&&<Pressable onPress={onManage} style={s.add}><Text style={s.addText}>{t('add')}</Text></Pressable>}
  </View>
  <TextInput value={search} onChangeText={setSearch} placeholder={t('search')} placeholderTextColor={C.muted} style={s.search}/>
  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filters}>
   <Pressable onPress={()=>setSelected('')} style={[s.chip,!selected&&s.active]}><Text style={[s.chipText,!selected&&s.activeText]}>{t('all')}</Text></Pressable>
   {categories.map(c=><Pressable key={c.id} onPress={()=>setSelected(c.id)} style={[s.chip,selected===c.id&&s.active]}><Text style={[s.chipText,selected===c.id&&s.activeText]}>{c.name.toUpperCase()}</Text></Pressable>)}
  </ScrollView>
  {busy?<ActivityIndicator color={C.yellow} style={{margin:28}}/>:error?<Text style={s.error}>{error}</Text>:items.length===0?<Text style={s.empty}>{t('empty')}</Text>:items.map(item=><Pressable key={item.id} onPress={()=>void open(item)} style={s.card}>
   {item.cover_url?<Image source={{uri:item.cover_url}} style={s.cover}/>:<View style={[s.cover,s.placeholder]}><Text style={s.placeholderText}>{t('cover')}</Text></View>}
   <View style={s.details}><View style={s.metaTop}><Text style={s.type}>{t(item.content_type)}</Text><Text style={[s.status,item.status==='published'?s.published:item.status==='coming_soon'?s.soon:s.hidden]}>{t(item.status==='coming_soon'?'coming':item.status)}</Text></View>
    <Text style={s.itemTitle}>{item.title}</Text>{!!item.player&&<Text style={s.meta}>{item.player}</Text>}{!!item.match_competition&&<Text style={s.meta}>{item.match_competition}</Text>}{!!item.description&&<Text style={s.description} numberOfLines={3}>{item.description}</Text>}
    <Text style={item.status==='published'?s.open:s.unavailable}>{item.status==='published'?t('open'):t('unavailable')}</Text>
   </View>
  </Pressable>)}
  <Text style={s.note}>{t('note')}</Text>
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
