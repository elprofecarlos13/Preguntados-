// SPDX-License-Identifier: GPL-3.0-or-later
const enc=new TextEncoder();
const hex=(arr:ArrayBuffer)=>Array.from(new Uint8Array(arr),x=>x.toString(16).padStart(2,'0')).join('');
const digest=async(value:string)=>hex(await crypto.subtle.digest('SHA-256',enc.encode(value)));
const allowed=new Set((Deno.env.get('PREGUNTADOS_ALLOWED_ORIGINS')||'https://elprofecarlos13.github.io').split(','));
Deno.serve(async(req:Request)=>{
 const origin=req.headers.get('origin');
 const cors:Record<string,string>={'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'content-type, apikey, authorization','Vary':'Origin','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
 if(origin&&allowed.has(origin))cors['Access-Control-Allow-Origin']=origin;
 const send=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{...cors,'Content-Type':'application/json; charset=utf-8'}});
 if(origin&&!allowed.has(origin))return send({error:'origin_not_allowed'},403);
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 if(req.method!=='POST')return send({error:'method_not_allowed'},405);
 const url=Deno.env.get('SUPABASE_URL'),secret=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
 if(!url||!secret)return send({error:'unavailable'},503);
 try{
  const reader=req.body?.getReader();if(!reader)return send({error:'invalid_request'},400);
  let len=0,body='';const decoder=new TextDecoder();
  while(true){const {done,value}=await reader.read();if(done)break;len+=value.byteLength;if(len>8192){await reader.cancel();return send({error:'invalid_request'},413);}body+=decoder.decode(value,{stream:true});}
  body+=decoder.decode();
  let data;try{data=JSON.parse(body);}catch{return send({error:'invalid_request'},400);}
  if(typeof data?.teacherKey!=='string'||!(/^[0-9a-f]{64}$/.test(data.teacherKey)))return send({error:'invalid_teacher'},401);
  const action=data.action, payload:Record<string,unknown>={keyHash:await digest(data.teacherKey)};
  if(!['teacher_list','teacher_create','teacher_close','teacher_rank'].includes(action))return send({error:'invalid_request'},400);
  if(action==='teacher_create'){
   if(typeof data.name!=='string'||data.name.trim().length<1||data.name.trim().length>50||typeof data.roomCode!=='string'||!(/^[A-F0-9]{16}$/.test(data.roomCode))||!Number.isInteger(data.days)||data.days<1||data.days>180||!Number.isInteger(data.capacity)||data.capacity<2||data.capacity>100)return send({error:'invalid_request'},400);
   payload.name=data.name.trim();payload.codeHash=await digest(data.roomCode);payload.days=data.days;payload.capacity=data.capacity;
  }else if(action==='teacher_close'||action==='teacher_rank'){
   if(typeof data.roomId!=='string'||!(/^[0-9a-f-]{36}$/i.test(data.roomId)))return send({error:'invalid_request'},400);
   payload.roomId=data.roomId;
  }
  const material=await crypto.subtle.importKey('raw',enc.encode(secret),'HKDF',false,['deriveKey']);
  const key=await crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:enc.encode('preguntados-docente-v2'),info:enc.encode('rate-limit-ip-hmac')},material,{name:'HMAC',hash:'SHA-256',length:256},false,['sign']);
  const ip=(req.headers.get('cf-connecting-ip')||req.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim()||'unknown').slice(0,128);
  const ipHash=hex(await crypto.subtle.sign('HMAC',key,enc.encode(ip)));
  const headers:Record<string,string>={'apikey':secret,'Content-Type':'application/json'};
  if(!secret.startsWith('sb_secret_'))headers.Authorization='Bearer '+secret;
  const result=await fetch(url.replace(/\/$/,'')+'/rest/v1/rpc/preguntados_teacher',{method:'POST',headers,body:JSON.stringify({p_action:action,p_data:payload,p_ip_hash:ipHash}),signal:AbortSignal.timeout(12000)});
  if(!result.ok)return send({error:'unavailable'},503);
  const json=await result.json();if(!json||typeof json!=='object')return send({error:'unavailable'},503);
  return json.error?send({error:json.error},[400,401,404,409,429].includes(json.status)?json.status:503):send(json);
 }catch{return send({error:'unavailable'},503);}
});
