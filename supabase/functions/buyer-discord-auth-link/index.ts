import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
const headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...headers,"Content-Type":"application/json"}});
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers});
 if(req.method!=="POST")return json({error:"method_not_allowed"},405);
 const url=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY"),service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),authorization=req.headers.get("Authorization");
 if(!url||!anon||!service)return json({error:"server_configuration_missing"},503);
 if(!authorization?.startsWith("Bearer "))return json({error:"authentication_required"},401);
 const userClient=createClient(url,anon,{global:{headers:{Authorization:authorization}},auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
 const {data:userData,error:userError}=await userClient.auth.getUser(),user=userData.user;
 if(userError||!user)return json({error:"invalid_session"},401);
 const identity=(user.identities||[]).find((x:any)=>x.provider==="discord");
 if(!identity)return json({error:"discord_identity_missing"},401);
 const identityData=(identity.identity_data||{}) as Record<string,unknown>,discordId=String(identityData.id||identityData.sub||"");
 if(!/^[0-9]{15,22}$/.test(discordId))return json({error:"discord_id_invalid"},401);
 const username=String(identityData.global_name||identityData.username||user.user_metadata?.full_name||"").slice(0,100);
 const avatarHash=String(identityData.avatar||""),avatar=avatarHash?"https://cdn.discordapp.com/avatars/"+discordId+"/"+avatarHash+".png":String(identityData.avatar_url||"");
 const email=String(user.email||"").trim().toLowerCase(),confirmed=!!user.email_confirmed_at;
 const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
 const ownerByDiscord=await admin.rpc("buyer_discord_owner_id_internal",{p_discord_id:discordId});
 if(ownerByDiscord.error)return json({error:"owner_identity_check_failed"},500);
 const isOwner=ownerByDiscord.data===true||(confirmed&&email==="bray.ubaud@gmail.com");
 if(!isOwner&&(!confirmed||!email.endsWith("@gmail.com")))return json({error:"confirmed_gmail_required",status:"confirmed_gmail_required"},409);
 if(isOwner){
  const linked=await admin.rpc("buyer_link_discord_internal",{p_user_id:user.id,p_discord_id:discordId,p_discord_username:username,p_discord_avatar:avatar,p_gmail:"bray.ubaud@gmail.com",p_role:"owner",p_telegram_user_id:null});
  if(linked.error||!linked.data?.ok)return json({error:linked.data?.status||"discord_link_failed",status:linked.data?.status||"discord_link_failed"},409);
  const meta=await admin.auth.admin.updateUserById(user.id,{app_metadata:{...(user.app_metadata||{}),role:"owner",is_owner:true,discord_id:discordId}});
  if(meta.error)return json({error:"role_metadata_update_failed"},500);
  return json({linked:true,verified:true,approved:true,gmail_approved:true,role:"owner",is_owner:true,discord_username:username});
 }
 const prior=await userClient.rpc("buyer_get_my_access_request_status"),priorStatus=prior.data?.status;
 if(priorStatus==="banned")return json({error:"banned",status:"banned",message:"Your access has been restricted. DM @Njr_edit_10."},403);
 if(priorStatus==="rejected")return json({error:"rejected",status:"rejected",message:"Your access request was rejected. DM @Njr_edit_10."},403);
 if(priorStatus==="pending")return json({error:"pending",status:"pending",message:"Your access request is still pending approval."},403);
 if(priorStatus==="approved"){
  const priorAccess=await userClient.rpc("buyer_get_my_access_state"),priorState=priorAccess.data||{};
  if(priorState.linked===true&&priorState.approved===true&&priorState.gmail_approved===true){
   return json({linked:true,verified:true,approved:true,gmail_approved:true,role:priorState.role||"buyer",is_owner:priorState.role==="owner",discord_username:username});
  }
 }
 const buyer=await admin.from("satfeed_buyers").select("telegram_user_id,telegram_username,gmail,status").eq("gmail",email).maybeSingle();
 if(buyer.error)return json({error:"membership_lookup_failed"},500);
 if(buyer.data?.status==="banned")return json({error:"banned",status:"banned",message:"Your access has been restricted. DM @Njr_edit_10."},403);
 if(buyer.data?.status==="pending"||!buyer.data){
  const request=await admin.rpc("buyer_upsert_discord_access_request_internal",{p_discord_id:discordId,p_discord_username:username,p_discord_avatar:avatar,p_gmail:email,p_auth_user_id:user.id,p_telegram_user_id:buyer.data?.telegram_user_id||null});
  if(request.error)return json({error:"access_request_failed"},500);
  const status=buyer.data?.status==="pending"?"pending":"not_registered";
  return json({error:status,status,message:status==="pending"?"Your access request is still pending approval.":"You are not a European Satfeed Premium buyer yet. DM @Njr_edit_10 to buy."},403);
 }
 if(buyer.data.status!=="approved")return json({error:"not_approved",status:"not_approved"},403);
 if(String(buyer.data.gmail||"").trim().toLowerCase()!==email)return json({error:"approved_gmail_mismatch",status:"approved_gmail_mismatch"},409);
 const linked=await admin.rpc("buyer_link_discord_internal",{p_user_id:user.id,p_discord_id:discordId,p_discord_username:username,p_discord_avatar:avatar,p_gmail:email,p_role:"buyer",p_telegram_user_id:buyer.data.telegram_user_id});
 if(linked.error||!linked.data?.ok)return json({error:linked.data?.status||"discord_link_failed",status:linked.data?.status||"discord_link_failed"},409);
 const meta=await admin.auth.admin.updateUserById(user.id,{app_metadata:{...(user.app_metadata||{}),role:"buyer",is_owner:false,discord_id:discordId}});
 if(meta.error)return json({error:"role_metadata_update_failed"},500);
 const access=await userClient.rpc("buyer_get_my_access_state"),state=access.data as {linked?:boolean;verified?:boolean;approved?:boolean;gmail_approved?:boolean;role?:string}|null;
 if(access.error||state?.linked!==true||state?.verified!==true||state?.approved!==true||state?.gmail_approved!==true||state?.role!=="buyer")return json({error:"membership_checks_failed"},403);
 return json({linked:true,verified:true,approved:true,gmail_approved:true,role:"buyer",is_owner:false,discord_username:username});
});