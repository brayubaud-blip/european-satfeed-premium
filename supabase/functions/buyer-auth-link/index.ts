import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
const corsHeaders={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
function reply(body:unknown,status=200){return new Response(JSON.stringify(body),{status,headers:{...corsHeaders,"Content-Type":"application/json"}})}
async function verifyTelegramLogin(payload:Record<string,unknown>,token:string):Promise<boolean>{
 const hash=String(payload.hash||"").toLowerCase(),authDate=Number(payload.auth_date||0),id=String(payload.id||"");
 if(!/^[0-9]+$/.test(id)||!Number.isSafeInteger(Number(id))||!/^[a-f0-9]{64}$/.test(hash)||!Number.isSafeInteger(authDate)||authDate<=0)return false;
 const now=Math.floor(Date.now()/1000);if(authDate>now+60||now-authDate>900)return false;
 const check=Object.entries(payload).filter(([k,v])=>k!=="hash"&&v!==undefined&&v!==null).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>k+"="+String(v)).join("\n");
 const enc=new TextEncoder(),secret=await crypto.subtle.digest("SHA-256",enc.encode(token)),key=await crypto.subtle.importKey("raw",secret,{name:"HMAC",hash:"SHA-256"},false,["verify"]);
 return crypto.subtle.verify("HMAC",key,new Uint8Array(hash.match(/.{2}/g)!.map(x=>parseInt(x,16))),enc.encode(check));
}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:corsHeaders});
 if(req.method!=="POST")return reply({error:"method_not_allowed"},405);
 const url=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY"),service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),token=Deno.env.get("TELEGRAM_BOT_TOKEN"),authorization=req.headers.get("Authorization");
 if(!url||!anon||!service||!token||!authorization)return reply({error:"server_configuration_missing"},503);
 let body:{telegram?:Record<string,unknown>};try{body=await req.json()}catch{return reply({error:"invalid_json"},400)}
 const t=body.telegram||{};if(!await verifyTelegramLogin(t,token))return reply({error:"telegram_signature_invalid_or_expired"},401);
 const telegramId=Number(t.id),username=String(t.username||"").replace(/^@/,""),firstName=String(t.first_name||"").slice(0,120),payloadHash=String(t.hash||"").toLowerCase(),authDate=Number(t.auth_date);
 const userClient=createClient(url,anon,{global:{headers:{Authorization:authorization}},auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
 const {data:userData,error:userError}=await userClient.auth.getUser(),user=userData.user;if(userError||!user)return reply({error:"invalid_session"},401);
 const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
 const isOwner=telegramId===5504884168;
 const membership=isOwner?{data:{status:"approved"},error:null}:await admin.rpc("buyer_get_telegram_login_state_internal",{p_telegram_user_id:telegramId});
 if(membership.error)return reply({error:"membership_lookup_failed"},500);
 const memberStatus=membership.data?.status;
 if(!isOwner&&(memberStatus==="pending"||memberStatus==="not_found")){
  const pending=await admin.rpc("buyer_link_telegram_internal",{p_user_id:user.id,p_telegram_user_id:telegramId,p_telegram_username:username});
  if(pending.error)return reply({error:"access_request_failed"},500);
  await admin.rpc("buyer_upsert_access_request_internal",{p_telegram_user_id:telegramId,p_telegram_first_name:firstName,p_telegram_username:username,p_gmail:user.email||null,p_auth_user_id:user.id});
  const status=memberStatus==="pending"?"pending":"not_registered";
  return reply({error:status,status,message:status==="pending"?"Your access request is still pending approval.":"You are not a European Satfeed Premium buyer yet. DM @Njr_edit_10 to buy."},403);
 }
 if(!isOwner&&memberStatus==="banned")return reply({error:"banned",status:"banned",message:"Your access has been restricted. DM @Njr_edit_10."},403);
 if(!isOwner&&memberStatus!=="approved")return reply({error:"not_approved",status:"not_approved"},403);
 if(!isOwner){
  const buyer=await admin.from("satfeed_buyers").select("gmail").eq("telegram_user_id",telegramId).maybeSingle();
  if(buyer.error)return reply({error:"membership_lookup_failed"},500);
  const storedGmail=String(buyer.data?.gmail||"").trim().toLowerCase(),confirmedEmail=user.email_confirmed_at?String(user.email||"").toLowerCase():"";
  if(!storedGmail&&!confirmedEmail)return reply({error:"confirmed_gmail_required",status:"confirmed_gmail_required"},409);
  if(storedGmail&&confirmedEmail&&storedGmail!==confirmedEmail)return reply({error:"approved_gmail_mismatch",status:"approved_gmail_mismatch"},409);
 }
 const consumed=await admin.rpc("buyer_consume_telegram_login_internal",{p_payload_hash:payloadHash,p_telegram_user_id:telegramId,p_auth_date:authDate});
 if(consumed.error||consumed.data!==true)return reply({error:"telegram_login_replayed_or_expired"},401);
 const linked=await admin.rpc("buyer_link_telegram_internal",{p_user_id:user.id,p_telegram_user_id:telegramId,p_telegram_username:username});
 if(linked.error||!linked.data?.ok)return reply({error:linked.data?.status||"telegram_link_failed",status:linked.data?.status||"telegram_link_failed"},409);
 const role=linked.data.role==="owner"?"owner":"buyer",sync=await userClient.rpc("buyer_sync_verified_gmail");
 if(sync.error||sync.data!==true)return reply({error:"gmail_link_failed"},403);
 const metadata=await admin.auth.admin.updateUserById(user.id,{app_metadata:{...(user.app_metadata||{}),role,is_owner:role==="owner",telegram_user_id:telegramId}});
 if(metadata.error)return reply({error:"role_metadata_update_failed"},500);
 const access=await userClient.rpc("buyer_get_my_access_state"),state=access.data as {role?:string;linked?:boolean;verified?:boolean;approved?:boolean;gmail_approved?:boolean}|null;
 if(access.error||state?.linked!==true||state?.verified!==true||state?.approved!==true||state?.gmail_approved!==true||state?.role!==role)return reply({error:"membership_checks_failed"},403);
 return reply({linked:true,verified:true,approved:true,gmail_approved:true,role,is_owner:role==="owner",telegram_username:username});
});
