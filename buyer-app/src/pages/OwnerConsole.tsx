import React,{useEffect,useState} from 'react';
import {ActivityIndicator,Alert,Image,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {supabase} from '../../lib/supabase';
import {C} from '../theme';

type Category={id:string;name:string;slug:string;position:number};
type Channel={id:string;name:string;slug:string;description:string|null;visibility:'public'|'private';read_only:boolean;is_announcement:boolean;position:number};
type Content={id:string;category_id:string;cover_url:string|null;cover_path:string|null;title:string;description:string|null;player:string|null;match_competition:string|null;content_type:'comp'|'folder';private_link:string;status:'coming_soon'|'published'|'hidden';position:number};
type Status=Content['status'];
type AccessRequest={id:string;telegram_user_id:number|null;telegram_username:string|null;gmail:string|null;discord_id:string|null;discord_username:string|null;created_at:string};

type Lang='fr'|'en'|'cn'|'in'|'pt';
const WORDS:Record<Lang,Record<string,string>>={
 fr:{
 'BACK TO PROFILE':'RETOUR AU PROFIL','OWNER TOOLS':'OUTILS OWNER','CATALOGUE & SALONS':'CATALOGUE ET SALONS','ACCESS REQUESTS':'DEMANDES D’ACCÈS','No verified access requests.':'Aucune demande vérifiée.','APPROVE':'APPROUVER','REJECT':'REFUSER','OFFICIAL BRAND LOGO':'LOGO OFFICIEL','Upload the official logo from this device. It appears in the portal and Buyer-App.':'Importe le logo officiel depuis cet appareil. Il sera affiché sur le portail et dans l’application.','UPLOAD OFFICIAL LOGO':'IMPORTER LE LOGO','CATEGORIES · RENAME / REORDER':'CATÉGORIES · RENOMMER / RÉORGANISER','EDIT':'MODIFIER','SAVE CATEGORY':'ENREGISTRER LA CATÉGORIE','＋ ADD CATEGORY':'＋ AJOUTER UNE CATÉGORIE','CANCEL':'ANNULER','CONTENTS':'CONTENUS','RECORDS':'ÉLÉMENTS','＋ ADD CONTENT':'＋ AJOUTER UN CONTENU','EDIT CONTENT':'MODIFIER LE CONTENU','NEW CONTENT':'NOUVEAU CONTENU','COVER':'VISUEL','No cover selected':'Aucun visuel sélectionné','UPLOAD FROM DEVICE':'IMPORTER DEPUIS L’APPAREIL','REMOVE COVER':'RETIRER LE VISUEL','Or paste cover image URL':'Ou coller l’adresse du visuel','Title *':'Titre *','Description / text':'Description / texte','Player':'Joueur','Match / competition':'Match / compétition','CATEGORY':'CATÉGORIE','TYPE':'TYPE','COMP':'COMP','FOLDER':'DOSSIER','Private link *':'Lien privé *','STATUS':'STATUT','COMING SOON':'BIENTÔT DISPONIBLE','PUBLISHED':'PUBLIÉ','HIDDEN':'MASQUÉ','SAVING…':'ENREGISTREMENT…','SAVE CHANGES':'ENREGISTRER LES MODIFICATIONS','SAVE CONTENT':'ENREGISTRER LE CONTENU','SAVE CHANNEL':'ENREGISTRER LE SALON','CREATE CHANNEL':'CRÉER LE SALON','Uncategorised':'Sans catégorie','No Buyer-App content yet. Existing catalogue items are not imported automatically.':'Aucun contenu Buyer-App. Les éléments de l’ancien catalogue ne sont pas importés automatiquement.','CHANNELS · RENAME / ACCESS / DELETE':'SALONS · RENOMMER / ACCÈS / SUPPRIMER','PRIVATE':'PRIVÉ','PUBLIC':'PUBLIC','READ ONLY':'LECTURE SEULE','WRITABLE':'MODIFIABLE','ENABLE WRITE':'AUTORISER L’ÉCRITURE','Announcements and Premium Updates are locked for buyers. Private channels are read-only for buyers. Owner can publish in every channel.':'Les annonces et Premium Updates sont réservés aux membres. Les salons privés sont en lecture seule pour les membres. Owner peut publier partout.','Owner actions are checked server-side. The client cannot grant or edit its own role.':'Les actions Owner sont vérifiées côté serveur. Un membre ne peut pas modifier son propre rôle.','Delete content?':'Supprimer ce contenu ?','Delete channel?':'Supprimer ce salon ?','Cancel':'Annuler','Delete':'Supprimer','Rename category':'Renommer la catégorie','New category name':'Nom de la nouvelle catégorie','Rename channel':'Renommer le salon','New channel / Announcements':'Nouveau salon / Annonces','Owner data unavailable. Confirm Owner access and apply the pending Buyer-App migration.':'Données Owner indisponibles. Vérifie les droits Owner et la mise à jour Buyer-App.'
 },
 en:{
 'BACK TO PROFILE':'BACK TO PROFILE','OWNER TOOLS':'OWNER TOOLS','CATALOGUE & SALONS':'CATALOGUE & CHANNELS','ACCESS REQUESTS':'ACCESS REQUESTS','No verified access requests.':'No verified access requests.','APPROVE':'APPROVE','REJECT':'REJECT','OFFICIAL BRAND LOGO':'OFFICIAL BRAND LOGO','Upload the official logo from this device. It appears in the portal and Buyer-App.':'Upload the official logo from this device. It appears in the portal and Buyer-App.','UPLOAD OFFICIAL LOGO':'UPLOAD OFFICIAL LOGO','CATEGORIES · RENAME / REORDER':'CATEGORIES · RENAME / REORDER','EDIT':'EDIT','SAVE CATEGORY':'SAVE CATEGORY','＋ ADD CATEGORY':'＋ ADD CATEGORY','CANCEL':'CANCEL','CONTENTS':'CONTENTS','RECORDS':'RECORDS','＋ ADD CONTENT':'＋ ADD CONTENT','EDIT CONTENT':'EDIT CONTENT','NEW CONTENT':'NEW CONTENT','COVER':'COVER','No cover selected':'No cover selected','UPLOAD FROM DEVICE':'UPLOAD FROM DEVICE','REMOVE COVER':'REMOVE COVER','Or paste cover image URL':'Or paste cover image URL','Title *':'Title *','Description / text':'Description / text','Player':'Player','Match / competition':'Match / competition','CATEGORY':'CATEGORY','TYPE':'TYPE','COMP':'COMP','FOLDER':'FOLDER','Private link *':'Private link *','STATUS':'STATUS','COMING SOON':'COMING SOON','PUBLISHED':'PUBLISHED','HIDDEN':'HIDDEN','SAVING…':'SAVING…','SAVE CHANGES':'SAVE CHANGES','SAVE CONTENT':'SAVE CONTENT','SAVE CHANNEL':'SAVE CHANNEL','CREATE CHANNEL':'CREATE CHANNEL','Uncategorised':'Uncategorised','No Buyer-App content yet. Existing catalogue items are not imported automatically.':'No Buyer-App content yet. Existing catalogue items are not imported automatically.','CHANNELS · RENAME / ACCESS / DELETE':'CHANNELS · RENAME / ACCESS / DELETE','PRIVATE':'PRIVATE','PUBLIC':'PUBLIC','READ ONLY':'READ ONLY','WRITABLE':'WRITABLE','ENABLE WRITE':'ENABLE WRITE','Announcements and Premium Updates are locked for buyers. Private channels are read-only for buyers. Owner can publish in every channel.':'Announcements and Premium Updates are locked for buyers. Private channels are read-only for buyers. Owner can publish in every channel.','Owner actions are checked server-side. The client cannot grant or edit its own role.':'Owner actions are checked server-side. The client cannot grant or edit its own role.','Delete content?':'Delete content?','Delete channel?':'Delete channel?','Cancel':'Cancel','Delete':'Delete','Rename category':'Rename category','New category name':'New category name','Rename channel':'Rename channel','New channel / Announcements':'New channel / Announcements','Owner data unavailable. Confirm Owner access and apply the pending Buyer-App migration.':'Owner data unavailable. Confirm Owner access and apply the pending Buyer-App migration.'
 },
 cn:{
 'BACK TO PROFILE':'返回个人资料','OWNER TOOLS':'管理员工具','CATALOGUE & SALONS':'目录与频道','ACCESS REQUESTS':'访问申请','No verified access requests.':'没有已验证的访问申请。','APPROVE':'批准','REJECT':'拒绝','OFFICIAL BRAND LOGO':'官方标志','Upload the official logo from this device. It appears in the portal and Buyer-App.':'从此设备上传官方标志，它将显示在门户和应用中。','UPLOAD OFFICIAL LOGO':'上传官方标志','CATEGORIES · RENAME / REORDER':'分类 · 重命名 / 排序','EDIT':'编辑','SAVE CATEGORY':'保存分类','＋ ADD CATEGORY':'＋ 添加分类','CANCEL':'取消','CONTENTS':'内容','RECORDS':'条目','＋ ADD CONTENT':'＋ 添加内容','EDIT CONTENT':'编辑内容','NEW CONTENT':'新内容','COVER':'封面','No cover selected':'未选择封面','UPLOAD FROM DEVICE':'从设备上传','REMOVE COVER':'移除封面','Or paste cover image URL':'或粘贴封面图片地址','Title *':'标题 *','Description / text':'描述 / 文本','Player':'球员','Match / competition':'比赛 / 赛事','CATEGORY':'分类','TYPE':'类型','COMP':'集锦','FOLDER':'文件夹','Private link *':'私人链接 *','STATUS':'状态','COMING SOON':'即将推出','PUBLISHED':'已发布','HIDDEN':'已隐藏','SAVING…':'正在保存…','SAVE CHANGES':'保存更改','SAVE CONTENT':'保存内容','SAVE CHANNEL':'保存频道','CREATE CHANNEL':'创建频道','Uncategorised':'未分类','No Buyer-App content yet. Existing catalogue items are not imported automatically.':'暂无 Buyer-App 内容。旧目录项目不会自动导入。','CHANNELS · RENAME / ACCESS / DELETE':'频道 · 重命名 / 权限 / 删除','PRIVATE':'私密','PUBLIC':'公开','READ ONLY':'只读','WRITABLE':'可编辑','ENABLE WRITE':'允许编辑','Announcements and Premium Updates are locked for buyers. Private channels are read-only for buyers. Owner can publish in every channel.':'公告和 Premium Updates 仅限会员。会员只能查看私密频道。Owner 可以在所有频道发布。','Owner actions are checked server-side. The client cannot grant or edit its own role.':'管理员操作由服务器验证。用户不能自行修改角色。','Delete content?':'删除此内容？','Delete channel?':'删除此频道？','Cancel':'取消','Delete':'删除','Rename category':'重命名分类','New category name':'新分类名称','Rename channel':'重命名频道','New channel / Announcements':'新频道 / 公告','Owner data unavailable. Confirm Owner access and apply the pending Buyer-App migration.':'管理员数据不可用。请确认管理员权限和应用更新。'
 },
 in:{
 'BACK TO PROFILE':'प्रोफ़ाइल पर वापस','OWNER TOOLS':'OWNER टूल','CATALOGUE & SALONS':'कैटलॉग और चैनल','ACCESS REQUESTS':'पहुँच अनुरोध','No verified access requests.':'कोई सत्यापित पहुँच अनुरोध नहीं।','APPROVE':'स्वीकृत करें','REJECT':'अस्वीकार करें','OFFICIAL BRAND LOGO':'आधिकारिक लोगो','Upload the official logo from this device. It appears in the portal and Buyer-App.':'इस डिवाइस से आधिकारिक लोगो अपलोड करें। यह पोर्टल और ऐप में दिखाई देगा।','UPLOAD OFFICIAL LOGO':'आधिकारिक लोगो अपलोड करें','CATEGORIES · RENAME / REORDER':'श्रेणियाँ · नाम बदलें / क्रम बदलें','EDIT':'संपादित करें','SAVE CATEGORY':'श्रेणी सहेजें','＋ ADD CATEGORY':'＋ श्रेणी जोड़ें','CANCEL':'रद्द करें','CONTENTS':'सामग्री','RECORDS':'रिकॉर्ड','＋ ADD CONTENT':'＋ सामग्री जोड़ें','EDIT CONTENT':'सामग्री संपादित करें','NEW CONTENT':'नई सामग्री','COVER':'कवर','No cover selected':'कोई कवर नहीं चुना गया','UPLOAD FROM DEVICE':'डिवाइस से अपलोड करें','REMOVE COVER':'कवर हटाएँ','Or paste cover image URL':'या कवर छवि का पता डालें','Title *':'शीर्षक *','Description / text':'विवरण / पाठ','Player':'खिलाड़ी','Match / competition':'मैच / प्रतियोगिता','CATEGORY':'श्रेणी','TYPE':'प्रकार','COMP':'कंप','FOLDER':'फ़ोल्डर','Private link *':'निजी लिंक *','STATUS':'स्थिति','COMING SOON':'जल्द उपलब्ध','PUBLISHED':'प्रकाशित','HIDDEN':'छिपा हुआ','SAVING…':'सहेजा जा रहा है…','SAVE CHANGES':'बदलाव सहेजें','SAVE CONTENT':'सामग्री सहेजें','SAVE CHANNEL':'चैनल सहेजें','CREATE CHANNEL':'चैनल बनाएँ','Uncategorised':'बिना श्रेणी','No Buyer-App content yet. Existing catalogue items are not imported automatically.':'अभी Buyer-App सामग्री नहीं है। पुरानी सूची अपने आप आयात नहीं होती।','CHANNELS · RENAME / ACCESS / DELETE':'चैनल · नाम / पहुँच / हटाएँ','PRIVATE':'निजी','PUBLIC':'सार्वजनिक','READ ONLY':'केवल पढ़ें','WRITABLE':'लिख सकते हैं','ENABLE WRITE':'लिखने दें','Announcements and Premium Updates are locked for buyers. Private channels are read-only for buyers. Owner can publish in every channel.':'घोषणाएँ और Premium Updates सदस्यों के लिए हैं। निजी चैनल केवल पढ़ने के लिए हैं। Owner सभी चैनलों में प्रकाशित कर सकता है।','Owner actions are checked server-side. The client cannot grant or edit its own role.':'Owner की कार्रवाइयाँ सर्वर पर जाँची जाती हैं। उपयोगकर्ता अपनी भूमिका नहीं बदल सकता।','Delete content?':'सामग्री हटाएँ?','Delete channel?':'चैनल हटाएँ?','Cancel':'रद्द करें','Delete':'हटाएँ','Rename category':'श्रेणी का नाम बदलें','New category name':'नई श्रेणी का नाम','Rename channel':'चैनल का नाम बदलें','New channel / Announcements':'नया चैनल / घोषणाएँ','Owner data unavailable. Confirm Owner access and apply the pending Buyer-App migration.':'Owner डेटा उपलब्ध नहीं। Owner पहुँच और ऐप अपडेट जाँचें।'
 },
 pt:{
 'BACK TO PROFILE':'VOLTAR AO PERFIL','OWNER TOOLS':'FERRAMENTAS OWNER','CATALOGUE & SALONS':'CATÁLOGO E CANAIS','ACCESS REQUESTS':'PEDIDOS DE ACESSO','No verified access requests.':'Não existem pedidos de acesso verificados.','APPROVE':'APROVAR','REJECT':'REJEITAR','OFFICIAL BRAND LOGO':'LOGÓTIPO OFICIAL','Upload the official logo from this device. It appears in the portal and Buyer-App.':'Envia o logótipo oficial deste dispositivo. Será mostrado no portal e na aplicação.','UPLOAD OFFICIAL LOGO':'ENVIAR LOGÓTIPO OFICIAL','CATEGORIES · RENAME / REORDER':'CATEGORIAS · RENOMEAR / ORDENAR','EDIT':'EDITAR','SAVE CATEGORY':'GUARDAR CATEGORIA','＋ ADD CATEGORY':'＋ ADICIONAR CATEGORIA','CANCEL':'CANCELAR','CONTENTS':'CONTEÚDOS','RECORDS':'REGISTOS','＋ ADD CONTENT':'＋ ADICIONAR CONTEÚDO','EDIT CONTENT':'EDITAR CONTEÚDO','NEW CONTENT':'NOVO CONTEÚDO','COVER':'CAPA','No cover selected':'Nenhuma capa selecionada','UPLOAD FROM DEVICE':'ENVIAR DO DISPOSITIVO','REMOVE COVER':'REMOVER CAPA','Or paste cover image URL':'Ou cola o endereço da imagem','Title *':'Título *','Description / text':'Descrição / texto','Player':'Jogador','Match / competition':'Jogo / competição','CATEGORY':'CATEGORIA','TYPE':'TIPO','COMP':'COMP','FOLDER':'PASTA','Private link *':'Ligação privada *','STATUS':'ESTADO','COMING SOON':'EM BREVE','PUBLISHED':'PUBLICADO','HIDDEN':'OCULTO','SAVING…':'A GUARDAR…','SAVE CHANGES':'GUARDAR ALTERAÇÕES','SAVE CONTENT':'GUARDAR CONTEÚDO','SAVE CHANNEL':'GUARDAR CANAL','CREATE CHANNEL':'CRIAR CANAL','Uncategorised':'Sem categoria','No Buyer-App content yet. Existing catalogue items are not imported automatically.':'Ainda não há conteúdo Buyer-App. O catálogo antigo não é importado automaticamente.','CHANNELS · RENAME / ACCESS / DELETE':'CANAIS · RENOMEAR / ACESSO / ELIMINAR','PRIVATE':'PRIVADO','PUBLIC':'PÚBLICO','READ ONLY':'SÓ DE LEITURA','WRITABLE':'EDITÁVEL','ENABLE WRITE':'PERMITIR ESCRITA','Announcements and Premium Updates are locked for buyers. Private channels are read-only for buyers. Owner can publish in every channel.':'Os anúncios e Premium Updates são reservados aos membros. Os canais privados são só de leitura. O Owner pode publicar em todos os canais.','Owner actions are checked server-side. The client cannot grant or edit its own role.':'As ações Owner são verificadas no servidor. O utilizador não pode alterar o próprio papel.','Delete content?':'Eliminar conteúdo?','Delete channel?':'Eliminar canal?','Cancel':'Cancelar','Delete':'Eliminar','Rename category':'Renomear categoria','New category name':'Nome da nova categoria','Rename channel':'Renomear canal','New channel / Announcements':'Novo canal / Anúncios','Owner data unavailable. Confirm Owner access and apply the pending Buyer-App migration.':'Dados Owner indisponíveis. Confirma o acesso Owner e a atualização da aplicação.'
 }
};

export default function OwnerConsole({onBack}:{onBack:()=>void}){
 const [language,setLanguage]=useState<Lang>('en');
 const t=(key:string)=>WORDS[language][key]||key;
 useEffect(()=>{let active=true;AsyncStorage.getItem('esp-language').then(v=>{if(active&&v&&v in WORDS)setLanguage(v as Lang)}).catch(()=>{});return()=>{active=false}},[]);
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
  if(a.error||b.error||c.error){setError(t('Owner data unavailable. Confirm Owner access and apply the pending Buyer-App migration.'));setBusy(false);return;}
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
 const deleteChannel=(c:Channel)=>Alert.alert(t('Delete channel?'),c.name,[{text:t('Cancel'),style:'cancel'},{text:t('Delete'),style:'destructive',onPress:async()=>{const r=await supabase.rpc('buyer_owner_delete_channel',{p_id:c.id});if(r.error)setError(r.error.message);await load();}}]);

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
 const deleteContent=(item:Content)=>Alert.alert(t('Delete content?'),item.title,[{text:t('Cancel'),style:'cancel'},{text:t('Delete'),style:'destructive',onPress:async()=>{
  setBusy(true);const r=await supabase.rpc('buyer_owner_delete_content',{p_id:item.id});
  if(r.error)setError(r.error.message);
  else if(item.cover_path)await supabase.storage.from('buyer-catalog-covers').remove([item.cover_path]);
  setBusy(false);await load();
 }}]);
 const field=(v:string,fn:(x:string)=>void,placeholder:string,multiline=false)=><TextInput value={v} onChangeText={fn} placeholder={placeholder} placeholderTextColor={C.muted} multiline={multiline} style={[s.input,multiline&&s.multiline]}/>;

 return <ScrollView style={s.root} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
  <View style={s.topRow}><Pressable onPress={onBack}><Text style={s.back}>‹ {t('BACK TO PROFILE')}</Text></Pressable><View style={s.lang}>{(['fr','en','cn','in','pt'] as Lang[]).map(v=><Pressable key={v} onPress={()=>{setLanguage(v);void AsyncStorage.setItem('esp-language',v)}} style={[s.langButton,language===v&&s.langActive]}><Text style={[s.langText,language===v&&s.langTextActive]}>{v.toUpperCase()}</Text></Pressable>)}</View></View>
  <Text style={s.kicker}>{t('OWNER TOOLS')}</Text><Text style={s.title}>{t('CATALOGUE & SALONS')}</Text>
  <View style={s.card}>
   <Text style={s.section}>{t('ACCESS REQUESTS')} · {accessRequests.length}</Text>
   {!accessRequests.length?<Text style={s.hint}>{t('No verified access requests.')}</Text>:accessRequests.map(item=><View key={item.id} style={s.row}><View style={{flex:1}}><Text style={s.rowText}>{item.telegram_username?'@'+item.telegram_username:item.discord_username||'Verified member'}</Text><Text style={s.hint}>{item.telegram_user_id?'Telegram ID · '+item.telegram_user_id:item.discord_id?'Discord ID · '+item.discord_id:'Account'}{item.gmail?' · '+item.gmail:''}</Text></View><Pressable onPress={()=>void decideAccess(item,'approved')}><Text style={s.action}>{t('APPROVE')}</Text></Pressable><Pressable onPress={()=>void decideAccess(item,'rejected')}><Text style={s.danger}>{t('REJECT')}</Text></Pressable></View>)}
  </View>
  <View style={s.card}>
   <Text style={s.section}>{t('OFFICIAL BRAND LOGO')}</Text>
   <Text style={s.hint}>{t('Upload the official logo from this device. It appears in the portal and Buyer-App.')}</Text>
   <Pressable onPress={()=>void pickBrandLogo()} style={s.smallButton}><Text style={s.buttonText}>{t('UPLOAD OFFICIAL LOGO')}</Text></Pressable>
  </View>
  <View style={s.card}>
   <Text style={s.section}>{t('CATEGORIES · RENAME / REORDER')}</Text>
   {categories.map(c=><View key={c.id} style={s.row}><Text style={s.rowText}>{c.position+1}. {c.name}</Text><Pressable onPress={()=>{setEditCat(c);setCatName(c.name);}}><Text style={s.action}>{t('EDIT')}</Text></Pressable><Pressable onPress={()=>void moveCategory(c,-1)}><Text style={s.action}>↑</Text></Pressable><Pressable onPress={()=>void moveCategory(c,1)}><Text style={s.action}>↓</Text></Pressable></View>)}
   {field(catName,setCatName,editCat?t('Rename category'):t('New category name'))}
   <View style={s.actions}><Pressable onPress={()=>void saveCategory()} style={s.smallButton}><Text style={s.buttonText}>{editCat?t('SAVE CATEGORY'):t('＋ ADD CATEGORY')}</Text></Pressable>{!!editCat&&<Pressable onPress={()=>{setEditCat(null);setCatName('');}}><Text style={s.action}>{t('CANCEL')}</Text></Pressable>}</View>
  </View>

  <View style={s.card}>
   <View style={s.sectionRow}><Text style={s.section}>{t('CONTENTS')} · {contents.length} {t('RECORDS')}</Text><Pressable onPress={startAdd} style={s.smallButton}><Text style={s.buttonText}>{t('＋ ADD CONTENT')}</Text></Pressable></View>
   {formOpen&&<View style={s.form}>
    <Text style={s.formTitle}>{editContent?t('EDIT CONTENT'):t('NEW CONTENT')}</Text>
    <Text style={s.label}>{t('COVER')}</Text>
    {coverUrl?<Image source={{uri:coverUrl}} style={s.preview}/>:<View style={[s.preview,s.emptyCover]}><Text style={s.hint}>{t('No cover selected')}</Text></View>}
    <View style={s.actions}><Pressable onPress={()=>void pickCover()} style={s.smallButton}><Text style={s.buttonText}>{t('UPLOAD FROM DEVICE')}</Text></Pressable><Pressable onPress={()=>void removeCover()}><Text style={s.danger}>{t('REMOVE COVER')}</Text></Pressable></View>
    {field(coverUrl,v=>{setCoverUrl(v);setCoverPath(null);},t('Or paste cover image URL'))}
    {field(title,setTitle,t('Title *'))}
    {field(description,setDescription,t('Description / text'),true)}
    {field(player,setPlayer,t('Player'))}
    {field(match,setMatch,t('Match / competition'))}
    <Text style={s.label}>{t('CATEGORY')}</Text><View style={s.wrap}>{categories.map(c=><Pressable key={c.id} onPress={()=>setCategoryId(c.id)} style={[s.choice,categoryId===c.id&&s.selected]}><Text style={[s.choiceText,categoryId===c.id&&s.selectedText]}>{c.name}</Text></Pressable>)}</View>
    <Text style={s.label}>{t('TYPE')}</Text><View style={s.wrap}>{(['comp','folder'] as const).map(k=><Pressable key={k} onPress={()=>setKind(k)} style={[s.choice,kind===k&&s.selected]}><Text style={[s.choiceText,kind===k&&s.selectedText]}>{k.toUpperCase()}</Text></Pressable>)}</View>
    {field(privateLink,setPrivateLink,t('Private link *'))}
    <Text style={s.label}>{t('STATUS')}</Text><View style={s.wrap}>{(['coming_soon','published','hidden'] as const).map(v=><Pressable key={v} onPress={()=>setStatus(v)} style={[s.choice,status===v&&s.selected]}><Text style={[s.choiceText,status===v&&s.selectedText]}>{t(v.replace('_',' ').toUpperCase())}</Text></Pressable>)}</View>
    <View style={s.actions}><Pressable disabled={busy} onPress={()=>void saveContent()} style={[s.button,busy&&s.disabled]}><Text style={s.buttonText}>{busy?t('SAVING…'):editContent?t('SAVE CHANGES'):t('SAVE CONTENT')}</Text></Pressable><Pressable onPress={resetContent}><Text style={s.action}>{t('CANCEL')}</Text></Pressable></View>
   </View>}
   {busy&&!formOpen?<ActivityIndicator color={C.yellow}/>:contents.map(item=><View key={item.id} style={s.contentRow}>
    {item.cover_url?<Image source={{uri:item.cover_url}} style={s.thumb}/>:<View style={[s.thumb,s.emptyCover]}><Text style={s.hint}>—</Text></View>}
    <View style={s.contentInfo}><Text style={s.rowText}>{item.title}</Text><Text style={s.hint}>{categories.find(c=>c.id===item.category_id)?.name||'Uncategorised'} · {item.content_type.toUpperCase()} · {t(item.status.replace('_',' ').toUpperCase())}</Text></View>
    <Pressable onPress={()=>startEdit(item)}><Text style={s.action}>{t('EDIT')}</Text></Pressable><Pressable onPress={()=>deleteContent(item)}><Text style={s.danger}>{t('Delete')}</Text></Pressable>
   </View>)}
   {!contents.length&&!busy?<Text style={s.hint}>{t('No Buyer-App content yet. Existing catalogue items are not imported automatically.')}</Text>:null}
  </View>

  <View style={s.card}>
   <Text style={s.section}>{t('CHANNELS · RENAME / ACCESS / DELETE')}</Text>
   {channels.map(c=><View key={c.id} style={s.row}><View style={{flex:1}}><Text style={s.rowText}>{c.visibility==='private'||c.read_only?'🔒  ':''}{c.name}</Text><Text style={s.hint}>{t(c.visibility.toUpperCase())} · {t(c.read_only?'READ ONLY':'WRITABLE')}</Text></View><Pressable onPress={()=>{setEditChannel(c);setChannelName(c.name);}}><Text style={s.action}>{t('EDIT')}</Text></Pressable><Pressable onPress={()=>void toggleChannel(c)}><Text style={s.action}>{t(c.visibility==='public'?'PRIVATE':'PUBLIC')}</Text></Pressable>{!c.is_announcement&&<Pressable onPress={()=>void toggleReadOnly(c)}><Text style={s.action}>{t(c.read_only?'ENABLE WRITE':'READ ONLY')}</Text></Pressable>}<Pressable onPress={()=>deleteChannel(c)}><Text style={s.danger}>{t('Delete')}</Text></Pressable></View>)}
   {field(channelName,setChannelName,editChannel?t('Rename channel'):t('New channel / Announcements'))}
   <View style={s.actions}><Pressable onPress={()=>void saveChannel()} style={s.smallButton}><Text style={s.buttonText}>{editChannel?t('SAVE CHANNEL'):t('CREATE CHANNEL')}</Text></Pressable>{!!editChannel&&<Pressable onPress={()=>{setEditChannel(null);setChannelName('');}}><Text style={s.action}>{t('CANCEL')}</Text></Pressable>}</View>
   <Text style={s.hint}>{t('Announcements and Premium Updates are locked for buyers. Private channels are read-only for buyers. Owner can publish in every channel.')}</Text>
  </View>
  {!!error&&<Text style={s.error}>{error}</Text>}
  <Text style={s.hint}>{t('Owner actions are checked server-side. The client cannot grant or edit its own role.')}</Text>
 </ScrollView>;
}

const s=StyleSheet.create({
 root:{flex:1,backgroundColor:C.bg},content:{padding:18,paddingBottom:40,maxWidth:900,width:'100%',alignSelf:'center'},
 topRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:18,gap:8},lang:{flexDirection:'row',padding:3,borderRadius:24,backgroundColor:C.bg,borderWidth:1,borderColor:C.line},langButton:{paddingHorizontal:5,paddingVertical:4,borderRadius:16},langActive:{backgroundColor:C.soft},langText:{color:C.muted,fontSize:8,fontWeight:'900'},langTextActive:{color:C.text},back:{color:C.blue,fontSize:11,fontWeight:'900'},kicker:{color:C.yellow,fontSize:9,fontWeight:'900',letterSpacing:2},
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
