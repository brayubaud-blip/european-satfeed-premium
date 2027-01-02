(() => {
"use strict";
const SUPABASE_URL="https://afipejmgjkigcbohsxkt.supabase.co";
const SUPABASE_ANON_KEY="sb_publishable_MWi4yR-uw_TfrxJJrKdS1Q_783VTF6Z";
const TELEGRAM_BOT="EuropeanSatfeedManagerGrinta_Bot";
const nativeMode=new URLSearchParams(location.search).get("native")==="1";
const AUTH_REDIRECT_URL="https://european-satfeed-premium.satfeed.workers.dev/app-download/"+(nativeMode?"?native=1":"");
const $=id=>document.getElementById(id);
const supabase=window.supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
const LANGS={
fr:{welcome:"HEUREUX DE TE REVOIR",signIn:"Connexion",loginIntro:"Continue avec Telegram ou Discord.",continueDiscord:"Continuer avec Discord",security:"CONNEXION SÉCURISÉE",verifyGmail:"Confirme ton Gmail",gmailIntro:"Entre le Gmail lié à ton compte Premium.",gmailAddress:"Adresse Gmail",sendLink:"Envoyer le lien",sending:"Envoi du lien…",sent:"Consulte ton Gmail pour confirmer ton adresse.",resendLink:"Renvoyer le lien",otpExpired:"Ce lien a expiré. Demande-en un nouveau.",accessCheck:"VÉRIFICATION D’ACCÈS",accessDenied:"Accès indisponible",contactOwner:"Contacter @Njr_edit_10",downloads:"Téléchargements",downloadsIntro:"Choisis ta plateforme et télécharge l’application.",noApplication:"Aucune application disponible pour cette plateforme pour le moment.",downloadApp:"Télécharger l’application",preparing:"Préparation du lien sécurisé…",downloadError:"Téléchargement indisponible. Réessaie.",owner:"OWNER",buyer:"BUYER / PREMIUM",appManagement:"Gestion des applications",platform:"Plateforme",chooseFile:"Choisir le fichier",status:"Statut",comingSoon:"Bientôt disponible",published:"Publié",hidden:"Masqué",send:"Envoyer",uploading:"Envoi en cours…",uploaded:"Application publiée.",uploadError:"Échec de l’envoi. Réessaie.",publish:"Publier",hide:"Masquer",delete:"Supprimer",deleteConfirm:"Supprimer cette application ?",accessRequests:"Demandes d’accès",accessRequestsIntro:"Examine les nouvelles demandes.",noRequests:"Aucune demande en attente.",approve:"Approuver",reject:"Refuser",requestError:"Impossible de traiter cette demande.",requestSaved:"Demande mise à jour.",pending:"Ta demande d’accès est en attente d’approbation.",banned:"Ton accès a été restreint. Contacte @Njr_edit_10.",notBuyer:"Tu n’es pas encore membre de European Satfeed Premium. Contacte @Njr_edit_10 pour acheter.",rejected:"Ta demande d’accès a été refusée. Contacte @Njr_edit_10.",gmailRequired:"Cette connexion nécessite un Gmail confirmé.",gmailInvalid:"Entre une adresse Gmail valide.",gmailUnconfirmed:"Le Gmail n’est pas encore confirmé ou lié.",sessionMissing:"Session absente. Recommence la connexion.",sessionRefresh:"Impossible d’actualiser la session sécurisée.",ownerRequired:"Accès Owner requis.",fileRequired:"Choisis un fichier avant l’envoi.",empty:"Aucune application disponible pour cette plateforme pour le moment.",storedNotSaved:"Le fichier a été envoyé, mais son enregistrement a échoué.",genericSendError:"Impossible d’envoyer le lien. Réessaie.",telegramChecking:"Vérification de ton accès Telegram…",discordChecking:"Vérification de ton accès Discord…",accessCheckFailed:"Ton compte ne dispose pas encore d’un accès vérifié.",platforms:"Choisir une plateforme",size:"Taille",date:"Date"},
en:{welcome:"WELCOME BACK",signIn:"Sign in",loginIntro:"Continue with Telegram or Discord.",continueDiscord:"Continue with Discord",security:"SECURE SIGN-IN",verifyGmail:"Confirm your Gmail",gmailIntro:"Enter the Gmail linked to your membership.",gmailAddress:"Gmail address",sendLink:"Send link",sending:"Sending link…",sent:"Check your Gmail to confirm your address.",resendLink:"Resend link",otpExpired:"This link has expired. Request a new one.",accessCheck:"ACCESS CHECK",accessDenied:"Access unavailable",contactOwner:"Contact @Njr_edit_10",downloads:"Downloads",downloadsIntro:"Choose your platform and download the application.",noApplication:"No application is available for this platform right now.",downloadApp:"Download the application",preparing:"Preparing secure link…",downloadError:"Download unavailable. Please try again.",owner:"OWNER",buyer:"BUYER / PREMIUM",appManagement:"Application management",platform:"Platform",chooseFile:"Choose file",status:"Status",comingSoon:"Coming soon",published:"Published",hidden:"Hidden",send:"Send",uploading:"Sending…",uploaded:"Application published.",uploadError:"Upload failed. Please try again.",publish:"Publish",hide:"Hide",delete:"Delete",deleteConfirm:"Delete this application?",accessRequests:"Access Requests",accessRequestsIntro:"Review new access requests.",noRequests:"No pending requests.",approve:"Approve",reject:"Reject",requestError:"Could not update this request.",requestSaved:"Request updated.",pending:"访问申请正在等待批准。",banned:"你的访问权限已受限，请联系 @Njr_edit_10。",notBuyer:"你还不是 European Satfeed Premium 会员。请联系 @Njr_edit_10 购买。",rejected:"Your access request was rejected. DM @Njr_edit_10.",gmailRequired:"A confirmed Gmail address is required for this sign-in.",gmailInvalid:"Enter a valid Gmail address.",gmailUnconfirmed:"Your Gmail is not confirmed or linked yet.",sessionMissing:"Your session is missing. Sign in again.",sessionRefresh:"The secure session could not be refreshed.",ownerRequired:"Owner access required.",fileRequired:"Choose a file before sending.",empty:"No application is available for this platform right now.",storedNotSaved:"The file was uploaded, but its details could not be saved.",genericSendError:"Unable to send the link. Please try again.",telegramChecking:"Checking your Telegram access…",discordChecking:"Checking your Discord access…",accessCheckFailed:"Your account does not have verified access yet.",platforms:"Choose a platform",size:"Size",date:"Date"},
cn:{welcome:"欢迎回来",signIn:"登录",loginIntro:"使用 Telegram 或 Discord 继续。",continueDiscord:"使用 Discord 继续",security:"安全登录",verifyGmail:"确认 Gmail",gmailIntro:"输入与你的会员资格关联的 Gmail。",gmailAddress:"Gmail 地址",sendLink:"发送链接",sending:"正在发送…",sent:"请查看 Gmail 并确认地址。",resendLink:"重新发送",otpExpired:"链接已过期，请重新申请。",accessCheck:"访问验证",accessDenied:"无法访问",contactOwner:"联系 @Njr_edit_10",downloads:"下载",downloadsIntro:"选择平台并下载应用。",noApplication:"此平台目前没有可用的应用。",downloadApp:"下载应用",preparing:"正在准备安全链接…",downloadError:"暂时无法下载，请重试。",owner:"OWNER",buyer:"BUYER / PREMIUM",appManagement:"应用管理",platform:"平台",chooseFile:"选择文件",status:"状态",comingSoon:"即将推出",published:"已发布",hidden:"已隐藏",send:"发送",uploading:"正在上传…",uploaded:"应用已发布。",uploadError:"上传失败，请重试。",publish:"发布",hide:"隐藏",delete:"删除",deleteConfirm:"删除此应用？",accessRequests:"访问申请",accessRequestsIntro:"查看新的访问申请。",noRequests:"没有待处理的申请。",approve:"批准",reject:"拒绝",requestError:"无法更新申请。",requestSaved:"申请已更新。",pending:"访问申请正在等待批准。",banned:"你的访问权限已受限，请联系 @Njr_edit_10。",notBuyer:"你还不是 European Satfeed Premium 会员。请联系 @Njr_edit_10 购买。",rejected:"访问申请已被拒绝，请联系 @Njr_edit_10。",gmailRequired:"此登录需要已确认的 Gmail。",gmailInvalid:"请输入有效的 Gmail 地址。",gmailUnconfirmed:"Gmail 尚未确认或关联。",sessionMissing:"登录会话不存在，请重新登录。",sessionRefresh:"无法刷新安全会话。",ownerRequired:"需要 Owner 权限。",fileRequired:"请选择文件。",empty:"此平台目前没有可用的应用。",storedNotSaved:"文件已上传，但保存信息失败。",genericSendError:"无法发送链接，请重试。",telegramChecking:"正在验证 Telegram 访问权限…",discordChecking:"正在验证 Discord 访问权限…",accessCheckFailed:"你的账户尚未获得验证访问权限。",platforms:"选择平台",size:"大小",date:"日期"},
in:{welcome:"वापसी पर स्वागत है",signIn:"साइन इन",loginIntro:"Telegram या Discord से जारी रखें।",continueDiscord:"Discord से जारी रखें",security:"सुरक्षित साइन-इन",verifyGmail:"Gmail की पुष्टि करें",gmailIntro:"अपने सदस्य खाते से जुड़ा Gmail दर्ज करें।",gmailAddress:"Gmail पता",sendLink:"लिंक भेजें",sending:"लिंक भेजा जा रहा है…",sent:"पते की पुष्टि के लिए Gmail देखें।",resendLink:"लिंक फिर भेजें",otpExpired:"लिंक समाप्त हो गया है। नया लिंक माँगें।",accessCheck:"पहुँच जाँच",accessDenied:"पहुँच उपलब्ध नहीं",contactOwner:"@Njr_edit_10 से संपर्क करें",downloads:"डाउनलोड",downloadsIntro:"अपना प्लेटफ़ॉर्म चुनें और ऐप डाउनलोड करें।",noApplication:"इस प्लेटफ़ॉर्म के लिए अभी कोई ऐप उपलब्ध नहीं है।",downloadApp:"ऐप डाउनलोड करें",preparing:"सुरक्षित लिंक तैयार हो रहा है…",downloadError:"डाउनलोड उपलब्ध नहीं। फिर कोशिश करें।",owner:"OWNER",buyer:"BUYER / PREMIUM",appManagement:"ऐप प्रबंधन",platform:"प्लेटफ़ॉर्म",chooseFile:"फ़ाइल चुनें",status:"स्थिति",comingSoon:"जल्द उपलब्ध",published:"प्रकाशित",hidden:"छिपा हुआ",send:"भेजें",uploading:"भेजा जा रहा है…",uploaded:"ऐप प्रकाशित हो गया।",uploadError:"अपलोड विफल। फिर कोशिश करें।",publish:"प्रकाशित करें",hide:"छिपाएँ",delete:"हटाएँ",deleteConfirm:"यह ऐप हटाएँ?",accessRequests:"पहुँच अनुरोध",accessRequestsIntro:"नए अनुरोध देखें।",noRequests:"कोई लंबित अनुरोध नहीं।",approve:"स्वीकृत करें",reject:"अस्वीकार करें",requestError:"अनुरोध अपडेट नहीं हुआ।",requestSaved:"अनुरोध अपडेट हो गया।",pending:"आपका पहुँच अनुरोध स्वीकृति की प्रतीक्षा में है।",banned:"आपकी पहुँच सीमित कर दी गई है। @Njr_edit_10 से संपर्क करें।",notBuyer:"आप अभी European Satfeed Premium के सदस्य नहीं हैं। खरीदने के लिए @Njr_edit_10 से संपर्क करें।",rejected:"आपका अनुरोध अस्वीकार किया गया। @Njr_edit_10 से संपर्क करें।",gmailRequired:"इस लॉगिन के लिए पुष्टि किया हुआ Gmail ज़रूरी है।",gmailInvalid:"मान्य Gmail पता दर्ज करें।",gmailUnconfirmed:"Gmail की पुष्टि या लिंक नहीं हुआ है।",sessionMissing:"सेशन नहीं मिला। फिर साइन इन करें।",sessionRefresh:"सुरक्षित सेशन रीफ़्रेश नहीं हुआ।",ownerRequired:"Owner पहुँच आवश्यक है।",fileRequired:"भेजने से पहले फ़ाइल चुनें।",empty:"इस प्लेटफ़ॉर्म के लिए अभी कोई ऐप उपलब्ध नहीं है।",storedNotSaved:"फ़ाइल अपलोड हुई, लेकिन विवरण सहेजे नहीं गए।",genericSendError:"लिंक नहीं भेजा जा सका। फिर कोशिश करें।",telegramChecking:"Telegram पहुँच जाँची जा रही है…",discordChecking:"Discord पहुँच जाँची जा रही है…",accessCheckFailed:"आपके खाते की पहुँच अभी सत्यापित नहीं है।",platforms:"प्लेटफ़ॉर्म चुनें",size:"आकार",date:"तारीख"},
pt:{welcome:"BEM-VINDO DE VOLTA",signIn:"Entrar",loginIntro:"Continua com Telegram ou Discord.",continueDiscord:"Continuar com Discord",security:"ACESSO SEGURO",verifyGmail:"Confirma o teu Gmail",gmailIntro:"Introduz o Gmail associado à tua adesão.",gmailAddress:"Endereço Gmail",sendLink:"Enviar link",sending:"A enviar…",sent:"Verifica o Gmail para confirmar o endereço.",resendLink:"Reenviar link",otpExpired:"Este link expirou. Pede outro.",accessCheck:"VERIFICAÇÃO DE ACESSO",accessDenied:"Acesso indisponível",contactOwner:"Contactar @Njr_edit_10",downloads:"Transferências",downloadsIntro:"Escolhe a plataforma e transfere a aplicação.",noApplication:"Não existe uma aplicação disponível para esta plataforma neste momento.",downloadApp:"Transferir a aplicação",preparing:"A preparar ligação segura…",downloadError:"Transferência indisponível. Tenta novamente.",owner:"OWNER",buyer:"BUYER / PREMIUM",appManagement:"Gestão de aplicações",platform:"Plataforma",chooseFile:"Escolher ficheiro",status:"Estado",comingSoon:"Em breve",published:"Publicado",hidden:"Oculto",send:"Enviar",uploading:"A enviar…",uploaded:"Aplicação publicada.",uploadError:"Falha no envio. Tenta novamente.",publish:"Publicar",hide:"Ocultar",delete:"Eliminar",deleteConfirm:"Eliminar esta aplicação?",accessRequests:"Pedidos de acesso",accessRequestsIntro:"Revê os novos pedidos.",noRequests:"Não existem pedidos pendentes.",approve:"Aprovar",reject:"Rejeitar",requestError:"Não foi possível atualizar o pedido.",requestSaved:"Pedido atualizado.",pending:"O teu pedido de acesso aguarda aprovação.",banned:"O teu acesso foi restringido. Contacta @Njr_edit_10.",notBuyer:"Ainda não és membro do European Satfeed Premium. Contacta @Njr_edit_10 para comprar.",rejected:"O teu pedido foi rejeitado. Contacta @Njr_edit_10.",gmailRequired:"É necessário um Gmail confirmado para iniciar sessão.",gmailInvalid:"Introduz um Gmail válido.",gmailUnconfirmed:"O Gmail ainda não foi confirmado ou associado.",sessionMissing:"Sessão em falta. Inicia sessão novamente.",sessionRefresh:"Não foi possível atualizar a sessão segura.",ownerRequired:"É necessário acesso Owner.",fileRequired:"Escolhe um ficheiro antes de enviar.",empty:"Não existe uma aplicação disponível para esta plataforma neste momento.",storedNotSaved:"O ficheiro foi enviado, mas não foi possível guardar os dados.",genericSendError:"Não foi possível enviar o link. Tenta novamente.",telegramChecking:"A verificar o acesso Telegram…",discordChecking:"A verificar o acesso Discord…",accessCheckFailed:"A tua conta ainda não tem acesso verificado.",platforms:"Escolher plataforma",size:"Tamanho",date:"Data"}
};

const mergeLangs=patch=>Object.entries(patch).forEach(([locale,entries])=>Object.assign(LANGS[locale]||(LANGS[locale]={}),entries));
mergeLangs({
 fr:{editProfile:"Modifier le profil",signOut:"Déconnexion",memberArea:"ESPACE MEMBRE",myProfile:"Mon profil",profileIntro:"Gère les informations visibles sur ton compte.",displayName:"Pseudo affiché",profilePhoto:"Photo de profil",presence:"Statut",online:"En ligne",offline:"Hors ligne",away:"Absent",dnd:"Ne pas déranger",bio:"Description / bio",favoritePlayer:"Joueur préféré",favoriteClub:"Club préféré",profileBadges:"Badges du profil",saveProfile:"Enregistrer le profil",friendsOnline:"Amis en ligne",findMember:"Ajouter un ami par pseudo",addFriend:"Ajouter",requestSent:"Demande envoyée.",noFriends:"Aucun ami pour le moment.",incomingRequests:"Demandes d’amis",accept:"Accepter",decline:"Refuser",profileSaved:"Profil enregistré.",profileSaveError:"Impossible d’enregistrer le profil.",chooseImage:"Choisir une image",invalidImage:"Choisis une image PNG, JPG ou WebP de moins de 5 Mo.",brandIdentity:"IDENTITÉ VISUELLE",officialLogo:"Logo officiel",logoHelp:"Importe ton logo depuis ton téléphone ou ton ordinateur. Il sera utilisé dans le portail et l’application.",uploadLogo:"Importer le logo",logoSaved:"Logo mis à jour.",logoError:"Impossible d’importer le logo.",searchPlayer:"Rechercher un joueur",searchClub:"Rechercher un club",memberNotFound:"Aucun membre trouvé.",viewProfile:"Voir le profil",blockedMembers:"Membres bloqués",typingLabel:"En train d’écrire",sendingFileLabel:"Envoi d’un fichier",removeFriend:"Retirer des amis",blockMember:"Bloquer",unblockMember:"Débloquer",profileUnavailable:"Profil indisponible.",loadingProfile:"Chargement du profil…",mutualFriends:"amis en commun",openSpotify:"Ouvrir Spotify",spotifyProfile:"Lien Spotify",memberProfileNote:"La messagerie privée et les contenus personnels restent soumis aux autorisations de l’application.",onlineLabel:"En ligne",awayLabel:"Absent",offlineLabel:"Hors ligne",dndLabel:"Ne pas déranger"},
 en:{editProfile:"Edit profile",signOut:"Sign out",memberArea:"MEMBER AREA",myProfile:"My profile",profileIntro:"Manage the information shown on your account.",displayName:"Display name",profilePhoto:"Profile photo",presence:"Status",online:"Online",offline:"Offline",away:"Away",dnd:"Do not disturb",bio:"Description / bio",favoritePlayer:"Favourite player",favoriteClub:"Favourite club",profileBadges:"Profile badges",saveProfile:"Save profile",friendsOnline:"Friends online",findMember:"Add a friend by username",addFriend:"Add",requestSent:"Request sent.",noFriends:"No friends yet.",incomingRequests:"Friend requests",accept:"Accept",decline:"Decline",profileSaved:"Profile saved.",profileSaveError:"Could not save your profile.",chooseImage:"Choose an image",invalidImage:"Choose a PNG, JPG or WebP image under 5 MB.",brandIdentity:"BRAND IDENTITY",officialLogo:"Official logo",logoHelp:"Upload your logo from your phone or computer. It will be used in the portal and app.",uploadLogo:"Upload logo",logoSaved:"Logo updated.",logoError:"Could not upload the logo.",searchPlayer:"Search for a player",searchClub:"Search for a club",memberNotFound:"No member found.",viewProfile:"View profile",blockedMembers:"Blocked members",typingLabel:"Typing",sendingFileLabel:"Sending a file",removeFriend:"Remove friend",blockMember:"Block",unblockMember:"Unblock",profileUnavailable:"Profile unavailable.",loadingProfile:"Loading profile…",mutualFriends:"mutual friends",openSpotify:"Open Spotify",spotifyProfile:"Spotify link",memberProfileNote:"Private messaging and personal content remain subject to app permissions.",onlineLabel:"Online",awayLabel:"Away",offlineLabel:"Offline",dndLabel:"Do not disturb"},
 cn:{editProfile:"编辑个人资料",signOut:"退出登录",memberArea:"会员中心",myProfile:"我的资料",profileIntro:"管理账户中显示的信息。",displayName:"显示名称",profilePhoto:"头像",presence:"状态",online:"在线",offline:"离线",away:"暂离",dnd:"请勿打扰",bio:"个人简介",favoritePlayer:"喜欢的球员",favoriteClub:"喜欢的俱乐部",profileBadges:"个人徽章",saveProfile:"保存资料",friendsOnline:"在线好友",findMember:"通过昵称添加好友",addFriend:"添加",requestSent:"好友请求已发送。",noFriends:"暂无好友。",incomingRequests:"好友请求",accept:"接受",decline:"拒绝",profileSaved:"资料已保存。",profileSaveError:"无法保存资料。",chooseImage:"选择图片",invalidImage:"请选择小于 5 MB 的 PNG、JPG 或 WebP 图片。",brandIdentity:"品牌形象",officialLogo:"官方标志",logoHelp:"从手机或电脑上传标志，它将用于门户和应用。",uploadLogo:"上传标志",logoSaved:"标志已更新。",logoError:"无法上传标志。",searchPlayer:"搜索球员",searchClub:"搜索俱乐部",memberNotFound:"未找到会员。",onlineLabel:"在线",awayLabel:"暂离",offlineLabel:"离线",dndLabel:"请勿打扰"},
 in:{editProfile:"प्रोफ़ाइल संपादित करें",signOut:"साइन आउट",memberArea:"सदस्य क्षेत्र",myProfile:"मेरी प्रोफ़ाइल",profileIntro:"अपने खाते में दिखाई देने वाली जानकारी प्रबंधित करें।",displayName:"दिखाया जाने वाला नाम",profilePhoto:"प्रोफ़ाइल फ़ोटो",presence:"स्थिति",online:"ऑनलाइन",offline:"ऑफ़लाइन",away:"दूर",dnd:"परेशान न करें",bio:"विवरण / परिचय",favoritePlayer:"पसंदीदा खिलाड़ी",favoriteClub:"पसंदीदा क्लब",profileBadges:"प्रोफ़ाइल बैज",saveProfile:"प्रोफ़ाइल सहेजें",friendsOnline:"ऑनलाइन मित्र",findMember:"उपयोगकर्ता नाम से मित्र जोड़ें",addFriend:"जोड़ें",requestSent:"अनुरोध भेजा गया।",noFriends:"अभी कोई मित्र नहीं।",incomingRequests:"मित्र अनुरोध",accept:"स्वीकार करें",decline:"अस्वीकार करें",profileSaved:"प्रोफ़ाइल सहेजी गई।",profileSaveError:"प्रोफ़ाइल सहेजी नहीं जा सकी।",chooseImage:"छवि चुनें",invalidImage:"5 MB से छोटी PNG, JPG या WebP छवि चुनें।",brandIdentity:"ब्रांड पहचान",officialLogo:"आधिकारिक लोगो",logoHelp:"अपने फ़ोन या कंप्यूटर से लोगो अपलोड करें। यह पोर्टल और ऐप में दिखेगा।",uploadLogo:"लोगो अपलोड करें",logoSaved:"लोगो अपडेट हो गया।",logoError:"लोगो अपलोड नहीं हो सका।",searchPlayer:"खिलाड़ी खोजें",searchClub:"क्लब खोजें",memberNotFound:"कोई सदस्य नहीं मिला।",onlineLabel:"ऑनलाइन",awayLabel:"दूर",offlineLabel:"ऑफ़लाइन",dndLabel:"परेशान न करें"},
 pt:{editProfile:"Editar perfil",signOut:"Terminar sessão",memberArea:"ÁREA DE MEMBRO",myProfile:"O meu perfil",profileIntro:"Gere as informações visíveis na tua conta.",displayName:"Nome apresentado",profilePhoto:"Foto de perfil",presence:"Estado",online:"Online",offline:"Offline",away:"Ausente",dnd:"Não incomodar",bio:"Descrição / biografia",favoritePlayer:"Jogador favorito",favoriteClub:"Clube favorito",profileBadges:"Emblemas do perfil",saveProfile:"Guardar perfil",friendsOnline:"Amigos online",findMember:"Adicionar amigo pelo nome",addFriend:"Adicionar",requestSent:"Pedido enviado.",noFriends:"Ainda não tens amigos.",incomingRequests:"Pedidos de amizade",accept:"Aceitar",decline:"Recusar",profileSaved:"Perfil guardado.",profileSaveError:"Não foi possível guardar o perfil.",chooseImage:"Escolher imagem",invalidImage:"Escolhe uma imagem PNG, JPG ou WebP inferior a 5 MB.",brandIdentity:"IDENTIDADE VISUAL",officialLogo:"Logótipo oficial",logoHelp:"Envia o teu logótipo a partir do telemóvel ou computador. Será usado no portal e na aplicação.",uploadLogo:"Enviar logótipo",logoSaved:"Logótipo atualizado.",logoError:"Não foi possível enviar o logótipo.",searchPlayer:"Pesquisar jogador",searchClub:"Pesquisar clube",memberNotFound:"Nenhum membro encontrado.",onlineLabel:"Online",awayLabel:"Ausente",offlineLabel:"Offline",dndLabel:"Não incomodar"}
});

mergeLangs({
 fr:{homeWelcome:"Bienvenue dans ton espace membre.",homeIntro:"Retrouve tes téléchargements et les informations de ton compte au même endroit.",seeDownloads:"Voir les téléchargements",ownerConsole:"Owner Console",bioHint:"Présente-toi en quelques mots…",friendHint:"Rechercher un membre",searchPlayer:"Rechercher un joueur",searchClub:"Rechercher un club"},
 en:{homeWelcome:"Welcome to your member area.",homeIntro:"Find your downloads and account information in one place.",seeDownloads:"View downloads",ownerConsole:"Owner Console",bioHint:"Tell members a little about yourself…",friendHint:"Search for a member",searchPlayer:"Search for a player",searchClub:"Search for a club"},
 cn:{homeWelcome:"欢迎来到会员中心。",homeIntro:"在这里查看下载内容和账户信息。",seeDownloads:"查看下载",ownerConsole:"管理员控制台",bioHint:"简单介绍一下自己…",friendHint:"搜索会员",searchPlayer:"搜索球员",searchClub:"搜索俱乐部"},
 in:{homeWelcome:"आपके सदस्य क्षेत्र में आपका स्वागत है।",homeIntro:"अपने डाउनलोड और खाते की जानकारी एक ही जगह देखें।",seeDownloads:"डाउनलोड देखें",ownerConsole:"Owner Console",bioHint:"अपने बारे में कुछ शब्द लिखें…",friendHint:"सदस्य खोजें",searchPlayer:"खिलाड़ी खोजें",searchClub:"क्लब खोजें"},
 pt:{homeWelcome:"Bem-vindo à tua área de membro.",homeIntro:"Encontra aqui as tuas transferências e informações da conta.",seeDownloads:"Ver transferências",ownerConsole:"Owner Console",bioHint:"Fala um pouco sobre ti…",friendHint:"Pesquisar membro",searchPlayer:"Pesquisar jogador",searchClub:"Pesquisar clube"}
});
mergeLangs({
 fr:{logoProcessing:"Préparation et compression de l’image…",logoUnsupported:"Format non pris en charge. Utilise JPG, PNG, WebP ou SVG.",logoTooLarge:"Le fichier source dépasse 25 Mo ou l’image compressée reste au-dessus de 1,8 Mo. Choisis une image plus petite.",logoUnsafeSvg:"Ce SVG contient du contenu actif ou externe et ne peut pas être importé.",logoUploadFailed:"Échec de l’importation. Vérifie le format et réessaie.",searchUnavailable:"Recherche indisponible pour le moment.",noResults:"Aucun résultat. Essaie un autre nom.",viewProfile:"Voir le profil",blockedMembers:"Membres bloqués",typingLabel:"En train d’écrire",sendingFileLabel:"Envoi d’un fichier",removeFriend:"Retirer des amis",blockMember:"Bloquer",unblockMember:"Débloquer",profileUnavailable:"Profil indisponible.",loadingProfile:"Chargement du profil…",mutualFriends:"amis en commun",openSpotify:"Ouvrir Spotify",spotifyProfile:"Lien Spotify",memberProfileNote:"Les profils et les données restent liés à ton identité vérifiée."},
 en:{logoProcessing:"Preparing and compressing image…",logoUnsupported:"Unsupported format. Use JPG, PNG, WebP or SVG.",logoTooLarge:"The source exceeds 25 MB or the compressed image is still over 1.8 MB. Choose a smaller image.",logoUnsafeSvg:"This SVG contains active or external content and cannot be uploaded.",logoUploadFailed:"Upload failed. Check the file and try again.",searchUnavailable:"Search is temporarily unavailable.",noResults:"No results. Try another name.",viewProfile:"View profile",blockedMembers:"Blocked members",typingLabel:"Typing",sendingFileLabel:"Sending a file",removeFriend:"Remove friend",blockMember:"Block",unblockMember:"Unblock",profileUnavailable:"Profile unavailable.",loadingProfile:"Loading profile…",mutualFriends:"mutual friends",openSpotify:"Open Spotify",spotifyProfile:"Spotify link",memberProfileNote:"Profiles and data remain linked to your verified identity."},
 cn:{logoProcessing:"正在准备并压缩图片…",logoUnsupported:"格式不受支持。请使用 JPG、PNG、WebP 或 SVG。",logoTooLarge:"源文件超过 25 MB，或压缩后仍超过 1.8 MB。请选择更小的图片。",logoUnsafeSvg:"此 SVG 包含活动或外部内容，无法上传。",logoUploadFailed:"上传失败。请检查文件后重试。",searchUnavailable:"搜索暂时不可用。",noResults:"没有结果，请尝试其他名称。",viewProfile:"查看资料",blockedMembers:"已屏蔽的会员",typingLabel:"正在输入",sendingFileLabel:"正在发送文件",removeFriend:"移除好友",blockMember:"屏蔽",unblockMember:"取消屏蔽",profileUnavailable:"资料不可用。",loadingProfile:"正在加载资料…",mutualFriends:"共同好友",openSpotify:"打开 Spotify",spotifyProfile:"Spotify 链接",memberProfileNote:"个人资料和数据与已验证的身份关联。"},
 in:{logoProcessing:"छवि तैयार और संपीड़ित की जा रही है…",logoUnsupported:"यह फ़ॉर्मैट समर्थित नहीं है। JPG, PNG, WebP या SVG चुनें।",logoTooLarge:"फ़ाइल 25 MB से बड़ी है या संपीड़न के बाद भी 1.8 MB से अधिक है। छोटी छवि चुनें।",logoUnsafeSvg:"इस SVG में सक्रिय या बाहरी सामग्री है और इसे अपलोड नहीं किया जा सकता।",logoUploadFailed:"अपलोड विफल। फ़ाइल जाँचकर फिर कोशिश करें।",searchUnavailable:"खोज अभी उपलब्ध नहीं है।",noResults:"कोई परिणाम नहीं। दूसरा नाम आज़माएँ।",viewProfile:"प्रोफ़ाइल देखें",blockedMembers:"अवरुद्ध सदस्य",typingLabel:"टाइप कर रहे हैं",sendingFileLabel:"फ़ाइल भेज रहे हैं",removeFriend:"मित्र हटाएँ",blockMember:"ब्लॉक करें",unblockMember:"अनब्लॉक करें",profileUnavailable:"प्रोफ़ाइल उपलब्ध नहीं।",loadingProfile:"प्रोफ़ाइल लोड हो रही है…",mutualFriends:"आपसी मित्र",openSpotify:"Spotify खोलें",spotifyProfile:"Spotify लिंक",memberProfileNote:"प्रोफ़ाइल और डेटा सत्यापित पहचान से जुड़े रहते हैं।"},
 pt:{logoProcessing:"A preparar e comprimir a imagem…",logoUnsupported:"Formato não suportado. Usa JPG, PNG, WebP ou SVG.",logoTooLarge:"O ficheiro excede 25 MB ou a imagem comprimida continua acima de 1,8 MB. Escolhe uma imagem menor.",logoUnsafeSvg:"Este SVG contém conteúdo ativo ou externo e não pode ser enviado.",logoUploadFailed:"Falha no envio. Verifica o ficheiro e tenta novamente.",searchUnavailable:"A pesquisa está temporariamente indisponível.",noResults:"Sem resultados. Experimenta outro nome.",viewProfile:"Ver perfil",blockedMembers:"Membros bloqueados",typingLabel:"A escrever",sendingFileLabel:"A enviar um ficheiro",removeFriend:"Remover amigo",blockMember:"Bloquear",unblockMember:"Desbloquear",profileUnavailable:"Perfil indisponível.",loadingProfile:"A carregar perfil…",mutualFriends:"amigos em comum",openSpotify:"Abrir Spotify",spotifyProfile:"Ligação Spotify",memberProfileNote:"O perfil e os dados permanecem associados à tua identidade verificada."}
});
mergeLangs({
 fr:{checkingSession:"Vérification de la session sécurisée…",homeNav:"Accueil",closeModal:"Fermer",languageLabel:"Langue",spotifyPlaceholder:"Lien de profil Spotify"},
 en:{checkingSession:"Checking secure session…",homeNav:"Home",closeModal:"Close",languageLabel:"Language",spotifyPlaceholder:"Spotify profile link"},
 cn:{checkingSession:"正在验证安全会话…",homeNav:"首页",closeModal:"关闭",languageLabel:"语言",spotifyPlaceholder:"Spotify 个人资料链接",profileBadges:"常用球员和俱乐部标志"},
 in:{checkingSession:"सुरक्षित सेशन की जाँच हो रही है…",homeNav:"होम",closeModal:"बंद करें",languageLabel:"भाषा",spotifyPlaceholder:"Spotify प्रोफ़ाइल लिंक",profileBadges:"पसंदीदा खिलाड़ी और क्लब के लोगो"},
 pt:{checkingSession:"A verificar a sessão segura…",homeNav:"Início",closeModal:"Fechar",languageLabel:"Idioma",spotifyPlaceholder:"Ligação do perfil Spotify",profileBadges:"Logótipos do jogador e clube favoritos"}
});
LANGS.fr.profileBadges="Logos du joueur et du club préférés";
LANGS.en.profileBadges="Favourite player and club logos";
mergeLangs({
 fr:{mainNavigation:"Navigation principale",presenceAuto:"Statut calculé automatiquement",textUnavailable:"Texte indisponible.",androidNotPublished:"APK en préparation. Le téléchargement sera disponible dès sa publication.",searchUnavailable:"Recherche indisponible, réessaie.",empty:"Aucune application n’a encore été publiée pour cette plateforme.",owner:"PROPRIÉTAIRE",buyer:"ACHETEUR PREMIUM"},
 en:{mainNavigation:"Main navigation",presenceAuto:"Status is calculated automatically",textUnavailable:"Text unavailable.",androidNotPublished:"Android APK is being prepared. Download will be available once it is published.",searchUnavailable:"Search unavailable. Please try again.",empty:"No application has been published for this platform yet.",notBuyer:"You are not a European Satfeed Premium member yet. Contact @Njr_edit_10 to purchase.",owner:"OWNER",buyer:"BUYER / PREMIUM"},
 cn:{mainNavigation:"主导航",presenceAuto:"状态由系统自动计算",textUnavailable:"文本暂不可用。",androidNotPublished:"Android 安装包正在准备中，发布后即可下载。",searchUnavailable:"搜索暂不可用，请重试。",empty:"此平台尚未发布应用。",owner:"所有者",buyer:"高级会员"},
 in:{mainNavigation:"मुख्य नेविगेशन",presenceAuto:"स्थिति अपने-आप तय होती है",textUnavailable:"पाठ उपलब्ध नहीं है।",androidNotPublished:"Android APK तैयार हो रहा है। प्रकाशित होते ही डाउनलोड उपलब्ध होगा।",searchUnavailable:"खोज उपलब्ध नहीं है। कृपया फिर कोशिश करें।",empty:"इस प्लेटफ़ॉर्म के लिए अभी कोई ऐप प्रकाशित नहीं हुआ है।",owner:"मालिक",buyer:"प्रीमियम सदस्य"},
 pt:{mainNavigation:"Navegação principal",presenceAuto:"O estado é calculado automaticamente",textUnavailable:"Texto indisponível.",androidNotPublished:"O APK Android está a ser preparado. O download ficará disponível assim que for publicado.",searchUnavailable:"Pesquisa indisponível. Tenta novamente.",empty:"Ainda não foi publicada nenhuma aplicação para esta plataforma.",owner:"PROPRIETÁRIO",buyer:"COMPRADOR PREMIUM"}
});
mergeLangs({
 fr:{buyersOnline:"Buyers en ligne",noBuyersOnline:"Aucun membre en ligne pour le moment.",viewMyProfile:"Voir mon profil",settings:"Paramètres",ownerRole:"OWNER",buyerRole:"BUYER",settingsIntro:"Gère la langue de ton espace membre.",empty:"Aucune application n’a encore été publiée pour cette plateforme."},
 en:{buyersOnline:"Members online",noBuyersOnline:"No members are online right now.",viewMyProfile:"View my profile",settings:"Settings",ownerRole:"OWNER",buyerRole:"BUYER",settingsIntro:"Manage your member-area language.",empty:"No application has been published for this platform yet."},
 cn:{buyersOnline:"在线会员",noBuyersOnline:"目前没有其他会员在线。",viewMyProfile:"查看我的资料",settings:"设置",ownerRole:"OWNER",buyerRole:"BUYER",settingsIntro:"管理会员区域语言。",empty:"此平台尚未发布应用。"},
 in:{buyersOnline:"ऑनलाइन सदस्य",noBuyersOnline:"अभी कोई अन्य सदस्य ऑनलाइन नहीं है।",viewMyProfile:"मेरी प्रोफ़ाइल देखें",settings:"सेटिंग्स",ownerRole:"OWNER",buyerRole:"BUYER",settingsIntro:"अपने सदस्य क्षेत्र की भाषा प्रबंधित करें।",empty:"इस प्लेटफ़ॉर्म के लिए अभी कोई ऐप प्रकाशित नहीं हुआ है।"},
 pt:{buyersOnline:"Membros online",noBuyersOnline:"Não há outros membros online neste momento.",viewMyProfile:"Ver o meu perfil",settings:"Definições",ownerRole:"OWNER",buyerRole:"BUYER",settingsIntro:"Gere o idioma da tua área de membro.",empty:"Ainda não foi publicada nenhuma aplicação para esta plataforma."}
});
mergeLangs({
 fr:{buyersOnline:"Membres en ligne",appTitle:"Nom de l’application",versionName:"Version",versionCode:"Version code",minimumVersionCode:"Version minimale requise",releaseNotes:"Notes de version",versionCodeMustIncrease:"Le versionCode doit être supérieur à la version déjà publiée."},
 en:{buyersOnline:"Members online",appTitle:"Application name",versionName:"Version name",versionCode:"Version code",minimumVersionCode:"Minimum supported version code",releaseNotes:"Release notes",versionCodeMustIncrease:"Version code must be higher than the currently published build."},
 cn:{buyersOnline:"在线会员",appTitle:"应用名称",versionName:"版本名称",versionCode:"版本代码",minimumVersionCode:"最低支持版本代码",releaseNotes:"版本说明",versionCodeMustIncrease:"版本代码必须高于当前已发布版本。"},
 in:{buyersOnline:"ऑनलाइन सदस्य",appTitle:"ऐप का नाम",versionName:"वर्ज़न नाम",versionCode:"वर्ज़न कोड",minimumVersionCode:"न्यूनतम समर्थित वर्ज़न कोड",releaseNotes:"रिलीज़ नोट्स",versionCodeMustIncrease:"वर्ज़न कोड मौजूदा प्रकाशित बिल्ड से अधिक होना चाहिए।"},
 pt:{buyersOnline:"Membros online",appTitle:"Nome da aplicação",versionName:"Nome da versão",versionCode:"Código da versão",minimumVersionCode:"Código mínimo suportado",releaseNotes:"Notas da versão",versionCodeMustIncrease:"O código da versão tem de ser superior ao build atualmente publicado."}
});
mergeLangs({
 fr:{pwaTitle:"European Satfeed Premium · PWA",pwaDescription:"Application PC installable sur Windows et macOS. Les mises à jour sont automatiques.",installOnPc:"Installer l’application sur PC",openPwa:"Ouvrir l’application PWA",pwaInstructions:"Installation selon ton navigateur",edgeInstall:"Edge : menu ⋯ → Applications → Installer ce site en tant qu’application.",chromeInstall:"Chrome : menu ⋮ → Caster, enregistrer et partager → Installer la page comme application.",safariInstall:"Safari macOS : Fichier → Ajouter au Dock.",pwaPublished:"PWA publiée",pwaAutoUpdates:"Mises à jour automatiques"},
 en:{pwaTitle:"European Satfeed Premium · PWA",pwaDescription:"Installable PC app for Windows and macOS. Updates are automatic.",installOnPc:"Install the app on PC",openPwa:"Open the PWA app",pwaInstructions:"Install using your browser",edgeInstall:"Edge: ⋯ menu → Apps → Install this site as an app.",chromeInstall:"Chrome: ⋮ menu → Cast, save and share → Install page as app.",safariInstall:"Safari on macOS: File → Add to Dock.",pwaPublished:"PWA published",pwaAutoUpdates:"Automatic updates"},
 cn:{pwaTitle:"European Satfeed Premium · PWA",pwaDescription:"适用于 Windows 和 macOS 的可安装电脑应用，自动更新。",installOnPc:"在电脑上安装应用",openPwa:"打开 PWA 应用",pwaInstructions:"通过浏览器安装",edgeInstall:"Edge：⋯ → 应用 → 将此网站安装为应用。",chromeInstall:"Chrome：⋮ → 投放、保存和分享 → 将网页安装为应用。",safariInstall:"macOS Safari：文件 → 添加到程序坞。",pwaPublished:"PWA 已发布",pwaAutoUpdates:"自动更新"},
 in:{pwaTitle:"European Satfeed Premium · PWA",pwaDescription:"Windows और macOS के लिए इंस्टॉल करने योग्य PC ऐप। अपडेट अपने-आप मिलेंगे।",installOnPc:"PC पर ऐप इंस्टॉल करें",openPwa:"PWA ऐप खोलें",pwaInstructions:"ब्राउज़र से इंस्टॉल करें",edgeInstall:"Edge: ⋯ मेनू → Apps → Install this site as an app.",chromeInstall:"Chrome: ⋮ मेनू → Cast, save and share → Install page as app.",safariInstall:"macOS Safari: File → Add to Dock.",pwaPublished:"PWA प्रकाशित",pwaAutoUpdates:"स्वचालित अपडेट"},
 pt:{pwaTitle:"European Satfeed Premium · PWA",pwaDescription:"Aplicação para PC instalável em Windows e macOS. Atualizações automáticas.",installOnPc:"Instalar a aplicação no PC",openPwa:"Abrir a aplicação PWA",pwaInstructions:"Instalar através do navegador",edgeInstall:"Edge: menu ⋯ → Aplicações → Instalar este site como aplicação.",chromeInstall:"Chrome: menu ⋮ → Transmitir, guardar e partilhar → Instalar página como aplicação.",safariInstall:"Safari no macOS: Ficheiro → Adicionar à Dock.",pwaPublished:"PWA publicada",pwaAutoUpdates:"Atualizações automáticas"}
});
mergeLangs({
 fr:{activatePcInstall:"Activer l’installation PC",chooseFileOptional:"Choisir le fichier (facultatif pour PWA)",pwaUploadHint:"Pour Windows ou macOS, laisse le fichier vide pour gérer l’installation navigateur (PWA).",pwaDescriptionWindows:"Application installable sur Windows depuis Edge ou Chrome.",pwaDescriptionMac:"Application installable sur macOS avec Safari (Ajouter au Dock) ou Chrome.",installOnWindows:"Installer l’application sur Windows",installOnMac:"Installer l’application sur macOS"},
 en:{activatePcInstall:"Activate PC installation",chooseFileOptional:"Choose file (optional for PWA)",pwaUploadHint:"For Windows or macOS, leave the file empty to manage browser installation (PWA).",pwaDescriptionWindows:"Install this application on Windows using Edge or Chrome.",pwaDescriptionMac:"Install this application on macOS using Safari (Add to Dock) or Chrome.",installOnWindows:"Install the application on Windows",installOnMac:"Install the application on macOS"},
 cn:{activatePcInstall:"启用电脑安装",chooseFileOptional:"选择文件（PWA 可留空）",pwaUploadHint:"Windows 或 macOS 可留空文件以管理浏览器安装（PWA）。",pwaDescriptionWindows:"通过 Edge 或 Chrome 在 Windows 上安装此应用。",pwaDescriptionMac:"通过 Safari（添加到程序坞）或 Chrome 在 macOS 上安装此应用。",installOnWindows:"在 Windows 上安装应用",installOnMac:"在 macOS 上安装应用"},
 in:{activatePcInstall:"PC इंस्टॉलेशन सक्रिय करें",chooseFileOptional:"फ़ाइल चुनें (PWA के लिए वैकल्पिक)",pwaUploadHint:"Windows या macOS के लिए ब्राउज़र इंस्टॉलेशन (PWA) प्रबंधित करने हेतु फ़ाइल खाली छोड़ें।",pwaDescriptionWindows:"Edge या Chrome से Windows पर यह ऐप इंस्टॉल करें।",pwaDescriptionMac:"Safari (Add to Dock) या Chrome से macOS पर यह ऐप इंस्टॉल करें।",installOnWindows:"Windows पर ऐप इंस्टॉल करें",installOnMac:"macOS पर ऐप इंस्टॉल करें"},
 pt:{activatePcInstall:"Ativar instalação no PC",chooseFileOptional:"Escolher ficheiro (opcional para PWA)",pwaUploadHint:"Em Windows ou macOS, deixa o ficheiro vazio para gerir a instalação pelo navegador (PWA).",pwaDescriptionWindows:"Instala esta aplicação no Windows através do Edge ou Chrome.",pwaDescriptionMac:"Instala esta aplicação no macOS através do Safari (Adicionar à Dock) ou Chrome.",installOnWindows:"Instalar a aplicação no Windows",installOnMac:"Instalar a aplicação no macOS"}
});
mergeLangs({
 fr:{replace:"Remplacer le fichier",fileTypeInvalid:"Format incorrect pour cette plateforme. Vérifie le type de fichier accepté.",pwaUploadHint:"Sans fichier sur Windows/macOS : activer l’installation PC (PWA).",pwaManualOpen:"Ouvrir l’application pour l’installer"},
 en:{replace:"Replace file",fileTypeInvalid:"Invalid file type for this platform. Check the accepted file format.",pwaUploadHint:"Without a file on Windows/macOS: activate PC installation (PWA).",pwaManualOpen:"Open the app to install it"},
 cn:{replace:"替换文件",fileTypeInvalid:"此平台的文件格式不正确。请检查允许的格式。",pwaUploadHint:"Windows/macOS 不选文件即可启用浏览器安装（PWA）。",pwaManualOpen:"打开应用进行安装"},
 in:{replace:"फ़ाइल बदलें",fileTypeInvalid:"इस प्लेटफ़ॉर्म के लिए फ़ाइल प्रकार गलत है।",pwaUploadHint:"Windows/macOS पर फ़ाइल न चुनकर PC इंस्टॉलेशन (PWA) सक्रिय करें।",pwaManualOpen:"इंस्टॉल करने के लिए ऐप खोलें"},
 pt:{replace:"Substituir ficheiro",fileTypeInvalid:"Formato de ficheiro inválido para esta plataforma.",pwaUploadHint:"Sem ficheiro em Windows/macOS: ativar a instalação no PC (PWA).",pwaManualOpen:"Abrir a aplicação para instalar"}
});

let lang=localStorage.getItem("esp-language")||"en";if(!LANGS[lang])lang="en";
let telegramPayload=null,platform="Windows",ownerMode=false,linkingInProgress=false,countdownTimer=null,pendingPollTimer=null,heartbeatTimer=null,deniedKey=null,gmailStatusKey=null,entryStatusKey=null,profileRow=null,currentUserId=null,selectedPlayer=null,selectedTeam=null,selectedBadges=[],profilePresenceKey="onlineLabel",onlineBuyersLoading=false;
const tr=(key,vars={})=>{const template=LANGS[lang]?.[key]||LANGS.en?.[key]||LANGS[lang]?.textUnavailable||LANGS.en?.textUnavailable||"Text unavailable";return String(template).replace(/\{(\w+)\}/g,(_,k)=>vars[k]??"");};
const show=id=>$(id).classList.remove("hidden"),hide=id=>$(id).classList.add("hidden");
const locale=()=>({fr:"fr-FR",en:"en-GB",cn:"zh-CN",in:"hi-IN",pt:"pt-PT"}[lang]||"en-GB");
function sizeLabel(bytes){if(!Number(bytes))return "";const n=Number(bytes);return n>=1073741824?(n/1073741824).toFixed(2)+" GB":(n/1048576).toFixed(1)+" MB"}
function dateLabel(value){return value?new Intl.DateTimeFormat(locale(),{day:"2-digit",month:"short",year:"numeric"}).format(new Date(value)):""}
function setLang(next){lang=LANGS[next]?next:"en";localStorage.setItem("esp-language",lang);document.documentElement.lang=lang==="cn"?"zh-CN":lang==="in"?"hi":lang;document.querySelectorAll("[data-lang]").forEach(b=>b.classList.toggle("selected",b.dataset.lang===lang));document.querySelectorAll("[data-i18n]").forEach(el=>{el.textContent=tr(el.dataset.i18n)});document.querySelectorAll("[data-i18n-placeholder]").forEach(el=>{el.placeholder=tr(el.dataset.i18nPlaceholder)});document.querySelectorAll("[data-i18n-aria-label]").forEach(el=>{el.setAttribute("aria-label",tr(el.dataset.i18nAriaLabel))});document.querySelectorAll("[data-i18n-title]").forEach(el=>{el.title=tr(el.dataset.i18nTitle)});if(entryStatusKey&&$("entry-status"))$("entry-status").textContent=tr(entryStatusKey);if(gmailStatusKey&&$("gmail-status"))$("gmail-status").textContent=tr(gmailStatusKey);if(deniedKey&&!$("denied").classList.contains("hidden"))$("denied-message").textContent=tr(deniedKey);if($("access-badge"))$("access-badge").textContent=ownerMode?tr("owner"):tr("buyer");if($("header-role"))$("header-role").textContent=ownerMode?tr("owner"):tr("buyer");if($("profile-current-role"))$("profile-current-role").textContent=ownerMode?tr("owner"):tr("buyer");if($("profile-presence-auto"))$("profile-presence-auto").textContent=tr(profilePresenceKey);updateOwnerUploadMode();document.documentElement.classList.remove("i18n-pending");if($("downloads")&&!$("downloads").classList.contains("hidden")){void loadApplications()}if(ownerMode&&$("owner-console")&&!$("owner-console").classList.contains("hidden")){void loadOwnerApplications()}}
function showDenied(key){hide("auth-boot");deniedKey=key;entryStatusKey=null;hide("site-header");show("login-topbar");hide("home-view");hide("profile-view");hide("owner-console");hide("settings-view");hide("entry");hide("gmail-step");hide("downloads");show("denied");$("denied-message").textContent=tr(key);if(pendingPollTimer){clearInterval(pendingPollTimer);pendingPollTimer=null}if(key==="pending"||key==="notBuyer"){pendingPollTimer=setInterval(async()=>{const r=await supabase.rpc("buyer_get_my_access_request_status"),s=r.data||{};if(s.status==="approved"){clearInterval(pendingPollTimer);pendingPollTimer=null;const a=await supabase.rpc("buyer_get_my_access_state"),state=a.data||{};ownerMode=state.role==="owner"||state.is_owner===true;const {data:userData}=await supabase.auth.getUser();currentUserId=userData.user?.id||currentUserId;if(state.linked&&state.approved&&state.gmail_approved){await showApplications()}else if(state.linked&&state.approved&&!state.gmail_approved){showGmailRecovery("gmailRequired")}else showDenied("accessCheckFailed")}else if(s.status==="rejected"){clearInterval(pendingPollTimer);pendingPollTimer=null;showDenied("rejected")}else if(s.status==="banned"){clearInterval(pendingPollTimer);pendingPollTimer=null;showDenied("banned")}},10000)}}
function showGmailRecovery(key){hide("auth-boot");gmailStatusKey=key;deniedKey=null;hide("entry");hide("downloads");hide("denied");show("gmail-step");$("gmail-status").textContent=tr(key);const label=$("gmail-submit").querySelector("[data-i18n]");if(label)label.textContent=tr("resendLink")}
const BUYER_PWA_URL="https://european-satfeed-premium.satfeed.workers.dev/app-download/buyer-app/";
function editPwaInstallation(app){
 platform=app.platform;document.querySelectorAll("#platforms button").forEach(x=>x.classList.toggle("active",x.dataset.platform===platform));$("application-platform").value=app.platform;$("application-title").value=app.title||"European Satfeed Premium";$("application-version").value=app.version==="PWA"?"1.1.0":app.version||"1.0.0";
 $("application-file").value="";$("application-release-notes").value=app.release_notes||"";$("application-status").value=app.status||"coming_soon";
 $("owner-upload-form").dataset.editingPwa="true";delete $("owner-upload-form").dataset.replacingPackageId;
 updateOwnerUploadMode();$("owner-upload-form").scrollIntoView({behavior:"smooth",block:"start"});
}
function appendPwaInstallCard(host,ownerList=false,pwaItems=[]){
 if(platform!=="Windows"&&platform!=="macOS")return;
 const app=pwaItems.find(x=>x.platform===platform);if(!app||(!ownerList&&app.status==="disabled"))return;
 if(ownerList){
  const row=document.createElement("div");row.className="owner-application-row";
  const info=document.createElement("div");info.className="owner-application-info";
  const title=document.createElement("strong");title.textContent=app.title||tr("pwaTitle");
  const meta=document.createElement("p");meta.textContent=[app.status==="published"?tr("published"):app.status==="disabled"?tr("hidden"):tr("comingSoon"),app.version==="PWA"?null:app.version,app.release_notes].filter(Boolean).join(" · ");
  info.append(title,meta);row.append(info);
  const actions=document.createElement("div");actions.className="owner-actions";
  const edit=actionButton("edit","edit",()=>editPwaInstallation(app));actions.append(edit);
  if(app.status!=="published")actions.append(actionButton("publish","publish",()=>setPwaStatus(app,"published")));
  if(app.status!=="disabled")actions.append(actionButton("hide","hide",()=>setPwaStatus(app,"disabled")));
  row.append(actions);host.append(row);return;
 }
 const row=document.createElement("article");row.className="application-card pwa-application-card";
 const title=document.createElement("h2");title.textContent=app.title||tr("pwaTitle");
 const description=document.createElement("p");description.className="application-meta";description.textContent=tr(platform==="Windows"?"pwaDescriptionWindows":"pwaDescriptionMac");
 const meta=document.createElement("p");meta.className="application-meta";meta.textContent=[app.version==="PWA"?null:app.version,app.release_notes,tr("pwaAutoUpdates")].filter(Boolean).join(" · ");
 row.append(title,description,meta);
 if(app.status==="published"){
  const button=document.createElement("button");button.type="button";button.className="primary";button.textContent=tr(platform==="Windows"?"installOnWindows":"installOnMac");button.addEventListener("click",()=>{const target=new URL(app.install_url);target.searchParams.set("install","1");location.assign(target.toString())});row.append(button);
  const details=document.createElement("details");details.className="pwa-install-instructions";
  const summary=document.createElement("summary");summary.textContent=tr("pwaInstructions");details.append(summary);
  (platform==="Windows"?["edgeInstall","chromeInstall"]:["safariInstall","chromeInstall"]).forEach(key=>{const line=document.createElement("p");line.textContent=tr(key);details.append(line)});
  const openLink=document.createElement("a");openLink.href=app.install_url;openLink.textContent=tr("pwaManualOpen");openLink.className="pwa-manual-open";details.append(openLink);
  row.append(details);
 }else{const status=document.createElement("p");status.className="application-meta";status.textContent=tr("comingSoon");row.append(status)}
 host.append(row);
}
function renderApplicationList(items,ownerList=false,pwaItems=[]){
 const host=$(ownerList?"owner-application-list":"applications");host.replaceChildren();
 const visible=items.filter(a=>a.platform===platform&&(ownerList||a.status!=="disabled"));
 const hasPwa=platform==="Windows"||platform==="macOS"?pwaItems.some(x=>x.platform===platform&&x.status==="published"):false;
 if(!visible.length&&!hasPwa){const p=document.createElement("p");p.className="empty-state";p.textContent=platform==="Android"?tr("androidNotPublished"):tr("empty");host.append(p)}
 visible.forEach(app=>{
  const row=document.createElement(ownerList?"div":"article");row.className=ownerList?"owner-application-row":"application-card";
  const info=document.createElement("div");info.className=ownerList?"owner-application-info":"";
  const name=document.createElement(ownerList?"strong":"h2");name.textContent=app.title||"European Satfeed Premium";
  const meta=document.createElement("p");meta.className=ownerList?"":"application-meta";
  meta.textContent=[ownerList?(app.status==="published"?tr("published"):app.status==="disabled"?tr("hidden"):tr("comingSoon")):null,app.version||null,app.version_code?("Build "+app.version_code):null,app.minimum_version_code>1?("Min "+app.minimum_version_code):null,app.file_name||null,app.release_notes||null,sizeLabel(app.file_size_bytes),dateLabel(app.created_at)].filter(Boolean).join(" · ");
  info.append(name,meta);row.append(info);
  if(ownerList){const actions=document.createElement("div");actions.className="owner-actions";actions.append(actionButton("replace","replace",()=>editPackageApplication(app)));if(app.status!=="published")actions.append(actionButton("publish","publish",()=>setApplicationStatus(app.id,"published")));if(app.status!=="disabled")actions.append(actionButton("hide","hide",()=>setApplicationStatus(app.id,"disabled")));actions.append(actionButton("delete","delete",()=>deleteApplication(app)));row.append(actions)}
  else if(app.status==="published"){const btn=document.createElement("button");btn.type="button";btn.className="primary";btn.textContent=tr("downloadApp");btn.addEventListener("click",()=>downloadApplication(app.id,btn));row.append(btn)}
  else{const status=document.createElement("p");status.className="application-meta";status.textContent=tr(app.status==="disabled"?"hidden":"comingSoon");row.append(status)}
  host.append(row);
 });
 appendPwaInstallCard(host,ownerList,pwaItems);
}
function updateOwnerUploadMode(){
 const p=$("application-platform")?.value,input=$("application-file"),file=input?.files?.[0],pwa=(p==="Windows"||p==="macOS")&&!file;
 const accepts={Windows:".exe,.msi",macOS:".dmg",iOS:".ipa",Android:".apk"};
 if(input)input.accept=accepts[p]||"";
 const hint=$("pwa-upload-hint"),label=$("owner-upload-form")?.querySelector("button[type=submit] span");
 if(hint)hint.hidden=p!=="Windows"&&p!=="macOS";
 if(label)label.textContent=tr(pwa?"activatePcInstall":"send");
}
function setPwaStatus(app,status){return supabase.rpc("buyer_owner_save_pwa_installation",{p_platform:app.platform,p_title:app.title,p_version:app.version,p_version_code:app.version_code||1,p_minimum_version_code:app.minimum_version_code||1,p_release_notes:app.release_notes||"",p_install_url:BUYER_PWA_URL,p_status:status}).then(r=>{if(r.error)$("owner-upload-status").textContent=r.error.message||tr("uploadError");else void loadOwnerApplications()})}
function editPackageApplication(app){
 platform=app.platform;document.querySelectorAll("#platforms button").forEach(x=>x.classList.toggle("active",x.dataset.platform===platform));$("application-platform").value=app.platform;$("application-title").value=app.title||"European Satfeed Premium";$("application-version").value=app.version||"1.0.0";
 $("application-file").value="";$("application-release-notes").value=app.release_notes||"";$("application-status").value=app.status||"coming_soon";
 $("owner-upload-form").dataset.replacingPackageId=app.id;delete $("owner-upload-form").dataset.editingPwa;
 updateOwnerUploadMode();$("owner-upload-form").scrollIntoView({behavior:"smooth",block:"start"});
}
function actionButton(label,key,callback){const b=document.createElement("button");b.type="button";b.className="owner-action "+(key==="publish"?"publish":"");b.textContent=tr(key);b.addEventListener("click",callback);return b}
async function loadApplications(){const [r,p]=await Promise.all([supabase.rpc(ownerMode?"buyer_owner_list_download_packages":"buyer_list_download_packages"),supabase.rpc(ownerMode?"buyer_owner_list_pwa_installations":"buyer_list_pwa_installations")]);if(r.error){$("applications").textContent=tr("downloadError");return}renderApplicationList(r.data||[],false,p.error?[]:(p.data||[]))}
async function loadOwnerApplications(){if(!ownerMode)return;const [r,p]=await Promise.all([supabase.rpc("buyer_owner_list_applications_v2"),supabase.rpc("buyer_owner_list_pwa_installations")]);if(r.error){$("owner-application-list").textContent=tr("uploadError");return}renderApplicationList(r.data||[],true,p.error?[]:(p.data||[]))}
async function setApplicationStatus(id,status){const r=await supabase.rpc("buyer_owner_set_package_status",{p_package_id:id,p_status:status});if(r.error){$("owner-upload-status").textContent=tr("uploadError");return}await loadApplications();await loadOwnerApplications()}
async function deleteApplication(app){if(!confirm(tr("deleteConfirm")))return;const r=await supabase.rpc("buyer_owner_delete_application",{p_application_id:app.id});if(r.error){$("owner-upload-status").textContent=tr("uploadError");return}if(r.data){const removed=await supabase.storage.from("buyer-downloads").remove([r.data]);if(removed.error){$("owner-upload-status").textContent=tr("uploadError");return}}await loadApplications();await loadOwnerApplications()}
async function downloadApplication(id,button){button.disabled=true;button.textContent=tr("preparing");try{const r=await supabase.functions.invoke("buyer-package-download",{body:{package_id:id}});if(r.error||!r.data?.signed_url)throw new Error("unavailable");location.assign(r.data.signed_url)}catch{button.disabled=false;button.textContent=tr("downloadApp");$("entry-status").textContent=tr("downloadError")}}
async function showApplications(){const resolvedProfile=await supabase.rpc("esp_profile_resolve_identity");if(!resolvedProfile.error&&Array.isArray(resolvedProfile.data))profileRow=resolvedProfile.data[0]||null;hide("auth-boot");if(pendingPollTimer){clearInterval(pendingPollTimer);pendingPollTimer=null}hide("entry");hide("gmail-step");hide("denied");hide("login-topbar");show("site-header");show("downloads");hide("home-view");hide("profile-view");hide("owner-console");hide("settings-view");$("owner-menu-link").classList.toggle("hidden",!ownerMode);$("header-role").textContent=ownerMode?tr("owner"):tr("buyer");await refreshProfileHeader();setActiveView("downloads");if(heartbeatTimer)clearInterval(heartbeatTimer);await loadApplications();void loadBranding();await supabase.rpc("esp_profile_heartbeat");await setAutomaticPresence("idle");void loadOnlineBuyers();heartbeatTimer=setInterval(()=>{void supabase.rpc("esp_profile_heartbeat");void loadOnlineBuyers()},30000);if(nativeMode)await handoffNativeSession()}
function setActiveView(view){document.querySelectorAll(".nav-link").forEach(b=>b.classList.toggle("active",b.dataset.view===view));}
function showMemberView(view){if(view==="owner-console"&&!ownerMode)return;["home-view","downloads","profile-view","owner-console","settings-view"].forEach(hide);show(view==="home"?"home-view":view==="profile"?"profile-view":view==="owner-console"?"owner-console":view==="settings"?"settings-view":"downloads");setActiveView(view);$("profile-menu").classList.add("hidden");if(view==="downloads")void loadApplications();if(view==="owner-console"&&ownerMode){$("application-platform").value=platform;void loadOwnerApplications();void loadBranding()}if(view==="profile")void loadProfileForm();if(view==="settings")setLang(lang);}
function avatarMarkup(url,name){const initial=(name||"?").trim().charAt(0).toUpperCase()||"?";["header-avatar","profile-avatar-preview"].forEach(id=>{const el=$(id);if(!el)return;el.replaceChildren();if(url){const img=document.createElement("img");img.src=url;img.alt="";img.onerror=()=>{el.textContent=initial};el.append(img)}else el.textContent=initial})}
async function signedAvatar(path){if(!path)return "";const r=await supabase.storage.from("esp-profile-media").createSignedUrl(path,3600);return r.error?"":r.data.signedUrl}
let localPresenceActivity="";
let typingPresenceTimer=null;
async function setAutomaticPresence(activity){
 if(localPresenceActivity===activity)return;
 localPresenceActivity=activity;
 try{await supabase.rpc("esp_set_presence_activity",{p_activity:activity})}catch{}
}
async function withAutomaticPresence(activity,work){
 await setAutomaticPresence(activity);
 try{return await work()}finally{await setAutomaticPresence("idle")}
}
document.addEventListener("input",event=>{
 const target=event.target;
 const textField=(target instanceof HTMLTextAreaElement)||(target instanceof HTMLInputElement&&!["file","button","submit","checkbox","radio"].includes(target.type));
 if(!textField)return;
 if(typingPresenceTimer)clearTimeout(typingPresenceTimer);
 void setAutomaticPresence("typing");
 typingPresenceTimer=setTimeout(()=>void setAutomaticPresence("idle"),2200);
});

async function refreshProfileHeader(){const {data}=await supabase.auth.getUser(),u=data.user;if(!u)return;const m=u.user_metadata||{},resolved=await supabase.rpc("esp_profile_resolve_identity");let p=Array.isArray(resolved.data)?resolved.data[0]:resolved.data;if(p)profileRow=p;if(!p&&!ownerMode){const r=await supabase.from("esp_profiles").select("nickname,avatar_path").eq("user_id",u.id).maybeSingle();p=r.data||{}}const name=p?.nickname||m.display_name||m.full_name||u.email||tr("myProfile"),url=await signedAvatar(p?.avatar_path);$("header-name").textContent=name;$("profile-current-name").textContent=name;const roleLabel=ownerMode?tr("owner"):tr("buyer");$("header-role").textContent=roleLabel;$("profile-current-role").textContent=roleLabel;avatarMarkup(url,name);void loadBranding()}
async function loadProfileForm(){
 const {data}=await supabase.auth.getUser(),u=data.user;if(!u)return;currentUserId=u.id;
 await supabase.rpc("esp_profile_heartbeat");
 const resolved=await supabase.rpc("esp_profile_resolve_identity");
 let profile=Array.isArray(resolved.data)?resolved.data[0]:resolved.data;
 if(resolved.error||!profile){const fallback=await supabase.from("esp_profiles").select("*").eq("user_id",u.id).maybeSingle();profile=fallback.data||{}}
 profileRow=profile;const m=u.user_metadata||{};
 $("profile-display-name").value=profileRow.nickname||m.display_name||m.full_name||u.email||"";
 $("profile-bio").value=profileRow.bio||"";const seen=profileRow.last_seen_at?Date.now()-new Date(profileRow.last_seen_at).getTime():Infinity;const activity=seen<120000?profileRow.presence_activity:"idle";profilePresenceKey=activity==="typing"?"typingLabel":activity==="sending_file"?"sendingFileLabel":seen<120000?"onlineLabel":"offlineLabel";$("profile-presence-auto").textContent=tr(profilePresenceKey);
 $("profile-spotify-url").value=profileRow.profile_music_url||"";
 selectedPlayer=profileRow.favorite_player_id||profileRow.favorite_player_name||profileRow.favorite_player?{id:profileRow.favorite_player_id||"",name:profileRow.favorite_player_name||profileRow.favorite_player||"",image:profileRow.favorite_player_logo_url||profileRow.favorite_player_image_url||""}:null;
 selectedTeam=profileRow.favorite_club_id||profileRow.favorite_club_name||profileRow.favorite_team?{id:profileRow.favorite_club_id||"",name:profileRow.favorite_club_name||profileRow.favorite_team||"",image:profileRow.favorite_club_logo_url||profileRow.favorite_team_logo_url||""}:null;
 selectedBadges=[];renderSelectedChoices();renderBadgePicker();
 const avatar=await signedAvatar(profileRow.avatar_path);avatarMarkup(avatar,$("profile-display-name").value);
 $("profile-status").textContent="";await loadOnlineBuyers();
}

function renderSelectedChoices(){
 const player=$("player-selected"),team=$("team-selected");player.replaceChildren();team.replaceChildren();
 if(selectedPlayer){if(selectedPlayer.image){const img=document.createElement("img");img.src=selectedPlayer.image;img.alt="";player.append(img)}const label=document.createElement("span");label.textContent=selectedPlayer.name;player.append(label)}
 if(selectedTeam){if(selectedTeam.image){const img=document.createElement("img");img.src=selectedTeam.image;img.alt="";team.append(img)}const label=document.createElement("span");label.textContent=selectedTeam.name;team.append(label)}
}
function renderBadgePicker(){
 const host=$("profile-badges");host.replaceChildren();
 selectedBadges=[...(selectedPlayer?.image?[{kind:"player",label:selectedPlayer.name,image:selectedPlayer.image}]:[]),...(selectedTeam?.image?[{kind:"team",label:selectedTeam.name,image:selectedTeam.image}]:[])];
 selectedBadges.forEach(item=>{const badge=document.createElement("span");badge.className="badge-choice";badge.title=item.label;const img=document.createElement("img");img.src=item.image;img.alt=item.label;badge.append(img);host.append(badge)});
}
function searchCard(item,kind){
 const b=document.createElement("button");b.type="button";b.className="search-result";
 if(item.image){const img=document.createElement("img");img.src=item.image;img.alt="";b.append(img)}
 const label=document.createElement("span");label.textContent=item.name;b.append(label);
 b.addEventListener("click",()=>{if(kind==="player")selectedPlayer=item;else selectedTeam=item;$(kind==="player"?"player-search":"team-search").value=item.name;$(kind==="player"?"player-results":"team-results").replaceChildren();renderSelectedChoices();renderBadgePicker()});
 return b;
}
async function searchFootball(query,kind){
 const host=$(kind==="player"?"player-results":"team-results");host.replaceChildren();if(query.trim().length<2)return;
 try{
  const {data,error}=await supabase.functions.invoke("buyer-football-search",{body:{query:query.trim(),kind}});
  if(error)throw error;
  const items=Array.isArray(data?.items)?data.items:[];
  items.filter(x=>x.id&&x.name).forEach(item=>host.append(searchCard(item,kind)));
  if(!host.childElementCount)host.textContent=tr("noResults");
 }catch{host.textContent=tr("searchUnavailable")}
}
function wireSearch(id,kind){let timer=null;$(id).addEventListener("input",e=>{clearTimeout(timer);const q=e.target.value;timer=setTimeout(()=>void searchFootball(q,kind),350)})}
async function resolveCanonicalMyProfileId(){
 const {data:userData,error:userError}=await supabase.auth.getUser();
 if(userError||!userData.user)return null;
 const resolved=await supabase.rpc("esp_profile_resolve_identity");
 if(resolved.error){console.error("Canonical profile resolution failed",resolved.error);return null}
 const profile=Array.isArray(resolved.data)?resolved.data[0]:resolved.data;
 return profile?.user_id||null;
}
async function openMyMemberProfile(){
 $("profile-menu").classList.add("hidden");
 const userId=await resolveCanonicalMyProfileId();
 if(userId)await openMemberProfile(userId);
 else {const host=$("member-profile-content"),modal=$("member-profile-modal");host.replaceChildren();modal.classList.remove("hidden");const error=document.createElement("p");error.textContent=tr("profileUnavailable");host.append(error)}
}
async function openMemberProfile(userId) {
 const modal=$("member-profile-modal"),host=$("member-profile-content");
 host.replaceChildren();modal.classList.remove("hidden");
 const loading=document.createElement("p");loading.textContent=tr("loadingProfile");host.append(loading);
 const profileResult=await supabase.rpc("esp_get_public_member_profile",{p_user_id:userId});
 host.replaceChildren();
 if(profileResult.error||!profileResult.data||!profileResult.data.length){
  const unavailable=document.createElement("p");unavailable.textContent=tr("profileUnavailable");host.append(unavailable);return;
 }
 const p=profileResult.data[0];
 const identity=document.createElement("div");identity.className="member-profile-identity";
 const avatar=document.createElement("div");avatar.className="member-profile-avatar";
 if(p.avatar_path){const avatarUrl=await signedAvatar(p.avatar_path);if(avatarUrl){const image=document.createElement("img");image.src=avatarUrl;image.alt="";avatar.append(image)}}
 if(!avatar.childElementCount)avatar.textContent=(p.nickname||"?").charAt(0).toUpperCase();
 const meta=document.createElement("div");
 const name=document.createElement("div");name.id="member-profile-name";name.className="member-profile-name";name.textContent=p.nickname||"Member";
 const username=document.createElement("div");username.className="member-profile-username";username.textContent=p.username?"@"+String(p.username).replace(/^@/,""):"";
 const status=document.createElement("div");status.className="member-profile-status";
 const dot=document.createElement("span");dot.className="member-profile-dot";
 const online=p.presence_status==="online"&&Date.now()-new Date(p.last_seen_at).getTime()<300000;
 dot.style.background=online?"#58d69b":p.presence_status==="away"?"#f0b44c":p.presence_status==="dnd"?"#e66b7b":"#78869d";
 const statusText=document.createElement("span");
 statusText.textContent=p.presence_activity==="typing"?tr("typingLabel"):p.presence_activity==="sending_file"?tr("sendingFileLabel"):online?tr("onlineLabel"):tr(p.presence_status==="away"?"awayLabel":p.presence_status==="dnd"?"dndLabel":"offlineLabel");
 status.append(dot,statusText);const role=document.createElement("span");role.className="member-profile-role "+(p.member_role==="owner"?"owner":"buyer");role.textContent=p.member_role==="owner"?tr("ownerRole"):tr("buyerRole");meta.append(name,username,status,role);identity.append(avatar,meta);host.append(identity);
 if(p.bio){const bio=document.createElement("p");bio.className="member-profile-bio";bio.textContent=p.bio;host.append(bio)}
 const tags=document.createElement("div");tags.className="member-profile-tags";
 const choices=[{label:p.favorite_player_name||p.favorite_player,image:p.favorite_player_logo_url||p.favorite_player_image_url},{label:p.favorite_club_name||p.favorite_team,image:p.favorite_club_logo_url||p.favorite_team_logo_url}];
 choices.forEach(choice=>{
  if(!choice.label&&!choice.image&&!choice.emoji)return;
  const chip=document.createElement("span");chip.className="member-profile-tag";
  if(choice.image){const image=document.createElement("img");image.src=choice.image;image.alt="";chip.append(image)}
  const label=document.createElement("span");label.textContent=choice.label||choice.emoji||"";chip.append(label);tags.append(chip);
 });
 if(tags.childElementCount)host.append(tags);
 const spotify=String(p.profile_music_url||"");
 const spotifyMatch=spotify.match(/open\.spotify\.com\/(track|album|playlist|episode|show)\/([A-Za-z0-9]+)/);
 if(spotifyMatch){
  const frame=document.createElement("iframe");frame.className="member-profile-spotify";
  frame.src="https://open.spotify.com/embed/"+spotifyMatch[1]+"/"+spotifyMatch[2];
  frame.title="Spotify player";frame.height="352";frame.style.width="100%";frame.allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture";frame.loading="lazy";host.append(frame);
 }else if(spotify){
  const link=document.createElement("a");link.href=spotify;link.target="_blank";link.rel="noopener";link.className="member-profile-tag";link.textContent="♫ "+tr("openSpotify");host.append(link);
 }
 const note=document.createElement("p");note.className="member-profile-note";note.textContent=tr("memberProfileNote");host.append(note);
}
function closeMemberProfile(){const modal=$("member-profile-modal"),host=$("member-profile-content");modal.classList.add("hidden");host.replaceChildren()}document.querySelectorAll("[data-close-member-profile]").forEach(el=>el.addEventListener("click",closeMemberProfile));document.addEventListener("keydown",event=>{if(event.key==="Escape"&&!$("member-profile-modal").classList.contains("hidden"))closeMemberProfile()});$("member-profile-modal").addEventListener("click",event=>{if(event.target===event.currentTarget)closeMemberProfile()});
async function loadOnlineBuyers(){
 if(onlineBuyersLoading)return;
 onlineBuyersLoading=true;
 const host=$("online-buyers-list");if(!host){onlineBuyersLoading=false;return}
 try{
  host.replaceChildren();
  const [{data:userData},result]=await Promise.all([supabase.auth.getUser(),supabase.rpc("esp_get_online_buyers")]);
  currentUserId=userData.user?.id||currentUserId;
  if(result.error){const p=document.createElement("p");p.className="empty-state";p.textContent=tr("textUnavailable");host.append(p);$("online-buyers-count").textContent="0";return}
  const seen=new Set();
  const members=(result.data||[]).filter(member=>{
   const uid=String(member.user_id||"");
   if(!uid||uid===currentUserId)return false;
   const keys=["u:"+uid,member.telegram_user_id?"t:"+String(member.telegram_user_id):null,member.discord_id?"d:"+String(member.discord_id):null].filter(Boolean);
   if(keys.some(key=>seen.has(key)))return false;
   keys.forEach(key=>seen.add(key));return true;
  });
  $("online-buyers-count").textContent=String(members.length);
  if(!members.length){const p=document.createElement("p");p.className="empty-state";p.textContent=tr("noBuyersOnline");host.append(p);return}
  for(const member of members){
   const row=document.createElement("button");row.type="button";row.className="friend-row online-buyer-row";row.addEventListener("click",()=>void openMemberProfile(member.user_id));
   if(member.avatar_path){const url=await signedAvatar(member.avatar_path);if(url){const img=document.createElement("img");img.src=url;img.alt="";row.append(img)}}
   const info=document.createElement("span");info.className="friend-info";
   const name=document.createElement("strong");name.textContent=member.nickname||"Member";
   const status=document.createElement("small");const activity=member.presence_activity;
   status.textContent=activity==="typing"?tr("typingLabel"):activity==="sending_file"?tr("sendingFileLabel"):tr("onlineLabel");
   const role=document.createElement("em");role.className="online-buyer-role "+(member.member_role==="owner"?"owner":"buyer");role.textContent=member.member_role==="owner"?tr("ownerRole"):tr("buyerRole");
   const dot=document.createElement("i");dot.className="online-buyer-dot"+(activity==="typing"?" typing":activity==="sending_file"?" sending":"");
   info.append(name,status,role);row.append(dot,info);host.append(row);
  }
 }catch(error){console.error("Online members load failed",error);host.replaceChildren();const p=document.createElement("p");p.className="empty-state";p.textContent=tr("textUnavailable");host.append(p);$("online-buyers-count").textContent="0"}
 finally{onlineBuyersLoading=false}
}
wireSearch("player-search","player");wireSearch("team-search","team");
async function setLogoImage(path,mimeType=""){
 const placeholders=[...document.querySelectorAll(".brand-logo-placeholder,.brand-mark")];
 const url=path?supabase.storage.from("esp-branding").getPublicUrl(path).data.publicUrl:"";
 placeholders.forEach(el=>{el.replaceChildren();el.classList.toggle("has-official-logo",!!url);el.hidden=!url;if(url){const img=document.createElement("img");img.src=url;img.alt="European Satfeed Premium";img.decoding="async";el.append(img)}});
 const favicon=$("site-favicon");
 if(url){favicon.href=url;favicon.type=mimeType||(path.toLowerCase().endsWith(".svg")?"image/svg+xml":path.toLowerCase().endsWith(".webp")?"image/webp":path.toLowerCase().endsWith(".png")?"image/png":"image/jpeg")}
}
async function loadBranding(){const r=await supabase.from("esp_branding").select("logo_path").eq("id",true).maybeSingle();if(!r.error)await setLogoImage(r.data?.logo_path||"")}
async function prepareOfficialLogo(file){
 const ext=(file.name.split(".").pop()||"").toLowerCase();
 const byExtension={jpg:"image/jpeg",jpeg:"image/jpeg",png:"image/png",webp:"image/webp",svg:"image/svg+xml"};
 const accepted=["image/jpeg","image/png","image/webp","image/svg+xml"];
 const type=accepted.includes(file.type)?file.type:(byExtension[ext]||"");
 if(!accepted.includes(type))throw new Error("unsupported");
 if(file.size>25*1024*1024)throw new Error("source_too_large");
 if(type==="image/svg+xml"){
  const source=await file.text();
  if(/<script|<foreignObject|javascript:|on[a-z]+\\s*=|(?:href|src)\\s*=\\s*["']https?:/i.test(source))throw new Error("unsafe_svg");
  const parsed=new DOMParser().parseFromString(source,"image/svg+xml");
  if(parsed.querySelector("parsererror,script,foreignObject"))throw new Error("unsafe_svg");
  const root=parsed.documentElement;
  if(root.tagName.toLowerCase()!=="svg")throw new Error("unsafe_svg");
  const clean=new XMLSerializer().serializeToString(root),output=new File([clean],"official-"+Date.now()+".svg",{type:"image/svg+xml"});
  if(output.size>1800*1024)throw new Error("processed_too_large");return output;
 }
 let bitmap=null;
 try{if(typeof createImageBitmap==="function")bitmap=await createImageBitmap(file)}catch{}
 let sourceImage=bitmap;
 if(!sourceImage){
  const objectUrl=URL.createObjectURL(file);
  try{sourceImage=await new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(new Error("decode_failed"));img.src=objectUrl})}
  finally{URL.revokeObjectURL(objectUrl)}
 }
 const originalWidth=sourceImage.width||sourceImage.naturalWidth,originalHeight=sourceImage.height||sourceImage.naturalHeight;
 if(!originalWidth||!originalHeight)throw new Error("decode_failed");
 let width=Math.min(originalWidth,1600),height=Math.max(1,Math.round(originalHeight*(width/originalWidth))),blob=null;
 for(let attempt=0;attempt<7;attempt++){
  const canvas=document.createElement("canvas");canvas.width=width;canvas.height=height;
  const context=canvas.getContext("2d");if(!context)throw new Error("canvas_unavailable");
  context.drawImage(sourceImage,0,0,width,height);
  const quality=[0.86,0.78,0.70,0.62,0.55,0.48,0.42][attempt];
  blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/webp",quality));
  if(!blob||blob.type!=="image/webp")blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/jpeg",quality));
  if(blob&&blob.size<=1800*1024)break;
  width=Math.max(320,Math.round(width*0.82));height=Math.max(320,Math.round(height*0.82));
 }
 bitmap?.close?.();
 if(!blob)throw new Error("encode_failed");
 if(blob.size>1800*1024)throw new Error("processed_too_large");
 const outType=blob.type||"image/jpeg",outExt=outType==="image/webp"?"webp":"jpg";
 return new File([blob],"official-"+Date.now()+"."+outExt,{type:outType});
}
$("brand-logo-upload").addEventListener("click",async()=>{
 const file=$("brand-logo-file").files[0];if(!ownerMode){$("brand-logo-status").textContent=tr("ownerRequired");return}
 if(!file){$("brand-logo-status").textContent=tr("fileRequired");return}
 $("brand-logo-upload").disabled=true;$("brand-logo-status").textContent=tr("logoProcessing");
 try{
  await withAutomaticPresence("sending_file",async()=>{
   const prepared=await prepareOfficialLogo(file),ext=prepared.name.split(".").pop().toLowerCase(),mime=prepared.type||"application/octet-stream";
   const path="logo/official-"+Date.now()+"."+ext;
   const uploaded=await supabase.storage.from("esp-branding").upload(path,prepared,{upsert:false,contentType:mime,cacheControl:"3600"});
   if(uploaded.error)throw new Error(uploaded.error.message||"storage_upload_failed");
   const saved=await supabase.from("esp_branding").upsert({id:true,logo_path:path},{onConflict:"id"});
   if(saved.error){await supabase.storage.from("esp-branding").remove([path]);throw new Error(saved.error.message||"branding_save_failed")}
   await setLogoImage(path,mime);$("brand-logo-status").textContent=tr("logoSaved");
  });
 }catch(error){console.error("Official logo upload failed",error);const msg=String(error?.message||"");$("brand-logo-status").textContent=tr(msg==="unsupported"?"logoUnsupported":msg==="source_too_large"||msg==="processed_too_large"?"logoTooLarge":msg==="unsafe_svg"?"logoUnsafeSvg":"logoUploadFailed")}
 finally{$("brand-logo-upload").disabled=false}
});
document.querySelectorAll("[data-view]").forEach(b=>b.addEventListener("click",()=>showMemberView(b.dataset.view)));
$("menu-view-profile").addEventListener("click",()=>void openMyMemberProfile());
$("profile-menu-button").addEventListener("click",()=>{const el=$("profile-menu"),open=el.classList.contains("hidden");el.classList.toggle("hidden",!open);$("profile-menu-button").setAttribute("aria-expanded",String(open))});document.addEventListener("click",e=>{if(!e.target.closest(".header-tools")){$("profile-menu").classList.add("hidden");$("profile-menu-button").setAttribute("aria-expanded","false")}});
async function signOut(){hide("auth-boot");if(heartbeatTimer){clearInterval(heartbeatTimer);heartbeatTimer=null}await supabase.auth.signOut();ownerMode=false;hide("site-header");show("login-topbar");["downloads","home-view","profile-view","owner-console","settings-view"].forEach(hide);show("entry");mountTelegramWidget()}
$("sign-out").addEventListener("click",signOut);
$("profile-form").addEventListener("submit",async e=>{
 e.preventDefault();const {data}=await supabase.auth.getUser(),u=data.user;if(!u)return;
 const file=$("profile-avatar-file").files[0];let avatar_path=profileRow?.avatar_path||null;
 if(file){if(!["image/png","image/jpeg","image/webp"].includes(file.type)||file.size>5242880){$("profile-status").textContent=tr("invalidImage");return}
  const ext=file.name.split(".").pop().toLowerCase(),path=u.id+"/"+Date.now()+"."+ext;
  const uploaded=await withAutomaticPresence("sending_file",()=>supabase.storage.from("esp-profile-media").upload(path,file,{upsert:false,contentType:file.type}));
  if(uploaded.error){$("profile-status").textContent=tr("profileSaveError");return}avatar_path=path;
 }
 renderBadgePicker();
 const payload={user_id:profileRow?.user_id||u.id,nickname:$("profile-display-name").value.trim(),avatar_path,bio:$("profile-bio").value.trim(),profile_music_url:$("profile-spotify-url").value.trim()||null,
  favorite_player:selectedPlayer?.name||"",favorite_player_image_url:selectedPlayer?.image||null,favorite_team:selectedTeam?.name||"",favorite_team_logo_url:selectedTeam?.image||null,
  favorite_player_id:selectedPlayer?.id||null,favorite_player_name:selectedPlayer?.name||null,favorite_player_logo_url:selectedPlayer?.image||null,
  favorite_club_id:selectedTeam?.id||null,favorite_club_name:selectedTeam?.name||null,favorite_club_logo_url:selectedTeam?.image||null,profile_badges:selectedBadges};
 const saved=ownerMode?await supabase.rpc("esp_profile_save_owner",{p_payload:payload}):await supabase.from("esp_profiles").upsert(payload,{onConflict:"user_id"});
 const savedProfile=Array.isArray(saved.data)?saved.data[0]:saved.data;
 $("profile-status").textContent=saved.error?tr("profileSaveError"):tr("profileSaved");
 if(!saved.error){profileRow=savedProfile||{...profileRow,...payload};await refreshProfileHeader();await loadProfileForm()}
});
async function handoffNativeSession(){const {data}=await supabase.auth.getSession();if(!data.session)return;$("entry-status").textContent="";const r=await supabase.functions.invoke("buyer-native-handoff",{body:{action:"create"}});if(r.error||!r.data?.redirect_url)return;location.replace(r.data.redirect_url)}
async function checkMembership(){const {data}=await supabase.auth.getSession();if(!data.session){showDenied("sessionMissing");return}const {data:userData}=await supabase.auth.getUser(),user=userData.user;const ownerHint=ownerSessionHint(user);const r=await supabase.rpc("buyer_get_my_access_state"),state=r.data||{};ownerMode=ownerHint||state.role==="owner"||state.is_owner===true;currentUserId=user.id;if(ownerMode){await showApplications();return}if(state.status==="pending"){showDenied("pending");return}if(state.status==="banned"){showDenied("banned");return}if(state.status==="unlinked"||state.status==="not_registered"){showDenied("notBuyer");return}let gmailApproved=state.gmail_approved===true;if(!gmailApproved){const sync=await supabase.rpc("buyer_sync_verified_gmail");gmailApproved=!sync.error&&sync.data===true}if(r.error||state.linked!==true||state.verified!==true||state.approved!==true||!gmailApproved){showDenied("accessCheckFailed");return}await showApplications()}
async function finishTelegramLink(){if(linkingInProgress)return;linkingInProgress=true;try{const {data}=await supabase.auth.getSession();if(!data.session)return;let payload=telegramPayload;if(!payload){try{payload=JSON.parse(localStorage.getItem("esp-pending-telegram")||"null")}catch{}}if(!payload){await checkMembership();return}entryStatusKey="telegramChecking";$("entry-status").textContent=tr(entryStatusKey);const response=await fetch(SUPABASE_URL+"/functions/v1/buyer-auth-link",{method:"POST",headers:{apikey:SUPABASE_ANON_KEY,Authorization:"Bearer "+data.session.access_token,"Content-Type":"application/json"},body:JSON.stringify({telegram:payload})});const body=await response.json().catch(()=>({}));if(!response.ok){const {data:authData}=await supabase.auth.getUser();if(ownerSessionHint(authData.user)){await checkMembership();return}if(body.status==="confirmed_gmail_required"||body.status==="gmail_required"){showGmailRecovery("gmailUnconfirmed");return}const key=body.status==="pending"?"pending":body.status==="banned"?"banned":"notBuyer";showDenied(key);return}const refreshed=await supabase.auth.refreshSession();if(refreshed.error||!refreshed.data.session){showDenied("sessionRefresh");return}try{localStorage.removeItem("esp-pending-telegram")}catch{}await checkMembership()}finally{linkingInProgress=false}}
async function finishDiscordLink(){if(linkingInProgress)return;linkingInProgress=true;try{const {data}=await supabase.auth.getSession();if(!data.session)return;entryStatusKey="discordChecking";$("entry-status").textContent=tr(entryStatusKey);const r=await supabase.functions.invoke("buyer-discord-auth-link");if(r.error){let body=r.data||{};try{if(r.error.context?.json)body=await r.error.context.json()}catch{}const {data:authData}=await supabase.auth.getUser();if(ownerSessionHint(authData.user)){await checkMembership();return}const status=body.status||"";if(status==="confirmed_gmail_required"){showGmailRecovery("gmailRequired");return}showDenied(status==="pending"?"pending":status==="banned"?"banned":status==="not_registered"?"notBuyer":"accessCheckFailed");return}const refreshed=await supabase.auth.refreshSession();if(refreshed.error||!refreshed.data.session){showDenied("sessionRefresh");return}await checkMembership()}finally{linkingInProgress=false}}
function isDiscordSession(session){return session?.user?.app_metadata?.provider==="discord"||(session?.user?.identities||[]).some(x=>x.provider==="discord")}
function ownerSessionHint(user){const m=user?.app_metadata||{};return m.role==="owner"&&(String(m.telegram_user_id||"")==="5504884168"||String(m.discord_id||"")==="776135138311929896"||(user.email_confirmed_at&&String(user.email||"").toLowerCase()==="bray.ubaud@gmail.com"))}
window.onTelegramAuth=async payload=>{telegramPayload=payload;try{localStorage.setItem("esp-pending-telegram",JSON.stringify(payload))}catch{}const current=await supabase.auth.getSession();if(!current.data.session){const anon=await supabase.auth.signInAnonymously();if(anon.error){showGmailRecovery("gmailIntro");return}}hide("gmail-step");hide("denied");show("entry");$("entry-status").textContent=tr("telegramChecking");await finishTelegramLink()};
$("discord-login").addEventListener("click",async()=>{const r=await supabase.auth.signInWithOAuth({provider:"discord",options:{scopes:"identify email",redirectTo:AUTH_REDIRECT_URL,queryParams:{prompt:"consent"}}});if(r.error)$("entry-status").textContent=tr("accessCheckFailed")});
function mountTelegramWidget(){const host=$("telegram-widget");host.replaceChildren();const script=document.createElement("script");script.async=true;script.src="https://telegram.org/js/telegram-widget.js?22";script.setAttribute("data-telegram-login",TELEGRAM_BOT);script.setAttribute("data-size","large");script.setAttribute("data-userpic","false");script.setAttribute("data-request-access","write");script.setAttribute("data-onauth","onTelegramAuth(user)");host.append(script)}
document.querySelectorAll("[data-lang]").forEach(b=>b.addEventListener("click",()=>setLang(b.dataset.lang)));
$("platforms").addEventListener("click",e=>{const b=e.target.closest("button[data-platform]");if(!b)return;platform=b.dataset.platform;$("platforms").querySelectorAll("button").forEach(x=>x.classList.toggle("active",x===b));if(ownerMode)$("application-platform").value=platform;void loadApplications()});
$("application-platform").addEventListener("change",e=>{platform=e.target.value;$("platforms").querySelectorAll("button").forEach(x=>x.classList.toggle("active",x.dataset.platform===platform));updateOwnerUploadMode();void loadApplications();if(ownerMode)void loadOwnerApplications()});
$("application-file").addEventListener("change",updateOwnerUploadMode);
$("owner-upload-form").addEventListener("submit",async e=>{
 e.preventDefault();if(!ownerMode){$("owner-upload-status").textContent=tr("ownerRequired");return}
 const {data}=await supabase.auth.getSession(),file=$("application-file").files[0];
 if(!data.session){$("owner-upload-status").textContent=tr("sessionMissing");return}
 const plat=$("application-platform").value,appName=$("application-title").value.trim(),versionName=$("application-version").value.trim(),releaseNotes=$("application-release-notes").value.trim(),status=$("application-status").value;
 if(!appName||!versionName){$("owner-upload-status").textContent=tr("uploadError");return}
 $("owner-upload-status").textContent=tr("uploading");
 await withAutomaticPresence("sending_file",async()=>{
  if(!file&&(plat==="Windows"||plat==="macOS")){
   const saved=await supabase.rpc("buyer_owner_save_pwa_installation",{p_platform:plat,p_title:appName,p_version:versionName,p_version_code:1,p_minimum_version_code:1,p_release_notes:releaseNotes,p_install_url:BUYER_PWA_URL,p_status:status});
   if(saved.error){$("owner-upload-status").textContent=saved.error.message||tr("uploadError");return}
  }else{
   if(!file){$("owner-upload-status").textContent=tr("fileRequired");return}
   const allowed={Android:[".apk"],Windows:[".exe",".msi"],macOS:[".dmg"],iOS:[".ipa"]},ext="."+file.name.split(".").pop().toLowerCase();
   if(!(allowed[plat]||[]).includes(ext)){$("owner-upload-status").textContent=tr("fileTypeInvalid");return}
   const current=await supabase.rpc("buyer_owner_list_applications_v2");
   if(current.error){$("owner-upload-status").textContent=tr("uploadError");return}
   const old=(current.data||[]).find(x=>x.platform===plat&&x.title===appName);
   const versionCode=old?(old.version===versionName?old.version_code:old.version_code+1):(plat==="Android"?2:1);
   const path="applications/"+plat+"/"+Date.now()+"-"+file.name.replace(/[^a-zA-Z0-9._-]/g,"-");
   const uploaded=await supabase.storage.from("buyer-downloads").upload(path,file,{upsert:false,contentType:file.type||"application/octet-stream"});
   if(uploaded.error){$("owner-upload-status").textContent=tr("uploadError");return}
   if(old&&old.status==="published"){
    const hidden=await supabase.rpc("buyer_owner_set_package_status",{p_package_id:old.id,p_status:"disabled"});
    if(hidden.error){await supabase.storage.from("buyer-downloads").remove([path]);$("owner-upload-status").textContent=hidden.error.message||tr("uploadError");return}
   }
   const saved=await supabase.rpc("buyer_owner_publish_application_v2",{p_platform:plat,p_app_name:appName,p_version_name:versionName,p_version_code:versionCode,p_minimum_version_code:1,p_release_notes:releaseNotes,p_file_name:file.name,p_storage_path:path,p_file_size_bytes:file.size,p_status:status});
   if(saved.error){
    await supabase.storage.from("buyer-downloads").remove([path]);
    if(old&&old.status==="published")await supabase.rpc("buyer_owner_set_package_status",{p_package_id:old.id,p_status:"published"});
    $("owner-upload-status").textContent=saved.error.message?.includes("version_code_must_increase")?tr("versionCodeMustIncrease"):saved.error.message||tr("storedNotSaved");return
   }
   if(plat==="Android"&&old?.file_name?.toLowerCase().endsWith(".zip")){
    const listing=await supabase.storage.from("buyer-downloads").list("applications/Android",{limit:100,search:old.file_name});
    const oldObject=(listing.data||[]).find(x=>x.name.endsWith("-"+old.file_name));
    if(oldObject)await supabase.storage.from("buyer-downloads").remove(["applications/Android/"+oldObject.name]);
   }
  }
  $("owner-upload-status").textContent=tr("uploaded");$("owner-upload-form").reset();delete $("owner-upload-form").dataset.editingPwa;delete $("owner-upload-form").dataset.replacingPackageId;
  $("application-platform").value=platform;$("application-title").value="European Satfeed Premium";$("application-version").value="1.1.0";updateOwnerUploadMode();await loadApplications();await loadOwnerApplications();
 });
});
$("gmail-form").addEventListener("submit",async e=>{e.preventDefault();const email=$("gmail").value.trim().toLowerCase();if(!/^[^\s@]+@gmail\.com$/.test(email)){$("gmail-status").textContent=tr("gmailInvalid");return}$("gmail-submit").disabled=true;gmailStatusKey="sending";$("gmail-status").textContent=tr(gmailStatusKey);const r=await supabase.auth.signInWithOtp({email,options:{emailRedirectTo:AUTH_REDIRECT_URL}});if(r.error){$("gmail-submit").disabled=false;gmailStatusKey="genericSendError";$("gmail-status").textContent=tr(gmailStatusKey);return}try{if(telegramPayload)localStorage.setItem("esp-pending-telegram",JSON.stringify(telegramPayload))}catch{}$("gmail-submit").disabled=false;gmailStatusKey="sent";$("gmail-status").textContent=tr(gmailStatusKey)});
let authBootResolved=false,sessionResumePromise=null,sessionResumeUserId=null;function revealLogin(){if(authBootResolved)return;authBootResolved=true;hide("auth-boot");show("login-topbar");show("entry");mountTelegramWidget()}async function resumeAuthenticatedSession(session){if(!session)return;if(sessionResumePromise&&sessionResumeUserId===session.user.id)return sessionResumePromise;sessionResumeUserId=session.user.id;sessionResumePromise=(async()=>{authBootResolved=true;hide("entry");hide("login-topbar");show("auth-boot");try{if(ownerSessionHint(session.user)){ownerMode=true;await checkMembership()}else if(isDiscordSession(session))await finishDiscordLink();else await finishTelegramLink()}catch(error){console.error("Session restore failed",error);if(ownerSessionHint(session.user)){setTimeout(()=>void checkMembership(),900);return}showDenied("accessCheckFailed")}})();try{return await sessionResumePromise}finally{sessionResumePromise=null;sessionResumeUserId=null}}supabase.auth.onAuthStateChange((event,session)=>{if(session){setTimeout(()=>{void resumeAuthenticatedSession(session)},0)}else if(event==="SIGNED_OUT"&&authBootResolved){hide("auth-boot");show("login-topbar");show("entry");mountTelegramWidget()}});
setLang(lang);void loadBranding();hide("entry");hide("login-topbar");show("auth-boot");supabase.auth.getSession().then(({data,error})=>{if(error||!data.session){revealLogin();return}void resumeAuthenticatedSession(data.session)}).catch(revealLogin);
if(new URLSearchParams(location.search).get("provider")==="discord")setTimeout(()=>$("discord-login").click(),300);
})();