// Preguntados Educativo - GNU GPL-3.0-or-later
// This module is runtime-agnostic; tested by Node and run by the Deno Edge runtime.
const MAX_BODY = 8192;
const CATEGORIES = new Set(['lengua','naturales','sociales','matematicas','tecnologia','entretenimiento','cultura']);
const TOKEN = /^[a-f0-9]{64}$/;
const CODE = /^(?:GENERAL|[A-Z0-9]{8,32})$/;
const ALIAS = /^[\p{L}\p{N}_-]{2,20}$/u;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const enc = new TextEncoder();
const hex = (bytes) => Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2,'0')).join('');
async function digest(value) {
  return hex(await crypto.subtle.digest('SHA-256',enc.encode(value)));
}
async function opaqueToken() {
  return hex(crypto.getRandomValues(new Uint8Array(32)));
}
async function hashIP(value,secret,serviceKey) {
  // Explicit dedicated secret preferred. Otherwise HKDF derives a domain-separated key
  // from the existing server-only credential; neither credential nor key is stored.
  let key;
  if(secret) key=await crypto.subtle.importKey('raw',enc.encode(secret), {name:'HMAC',hash:'SHA-256'},false,['sign']);
  else {
    const material=await crypto.subtle.importKey('raw',enc.encode(serviceKey),'HKDF',false,['deriveKey']);
    key=await crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:enc.encode('Preguntados rate limit v1'),info:enc.encode('IP HMAC key')},material,{name:'HMAC',hash:'SHA-256',length:256},false,['sign']);
  }
  return hex(await crypto.subtle.sign('HMAC',key,enc.encode(value)));
}
async function limitedBody(req) {
  if (!req.body) throw new Error('invalid_request');
  const reader = req.body.getReader();
  const decoder = new TextDecoder();
  let total=0, txt='';
  while(true) {
    const {done,value} = await reader.read();
    if(done) break;
    total += value.byteLength;
    if(total>MAX_BODY) { await reader.cancel(); throw new Error('body_too_large'); }
    txt += decoder.decode(value,{stream:true});
  }
  txt += decoder.decode();
  let data;
  try { data=JSON.parse(txt); } catch { throw new Error('invalid_request'); }
  if(!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('invalid_request');
  return data;
}

export function createHandler({env,fetcher=fetch}) {
  const permittedOrigins = new Set((env('PREGUNTADOS_ALLOWED_ORIGINS') || 'https://elprofecarlos13.github.io').split(',').map(x=>x.trim()).filter(Boolean));
  return async function handle(req) {
    const origin=req.headers.get('origin');
    const cors = {
      'Access-Control-Allow-Methods':'POST, OPTIONS',
      'Access-Control-Allow-Headers':'content-type, apikey, authorization, x-client-info',
      'Cache-Control':'no-store','Vary':'Origin',
      'X-Content-Type-Options':'nosniff'
    };
    if(origin && permittedOrigins.has(origin)) cors['Access-Control-Allow-Origin']=origin;
    const send=(obj,status=200)=>new Response(JSON.stringify(obj),{
      status,headers:{...cors,'Content-Type':'application/json; charset=utf-8'}
    });
    if(origin && !permittedOrigins.has(origin)) return send({error:'origin_not_allowed'},403);
    if(req.method==='OPTIONS') return new Response(null,{status:204,headers:cors});
    if(req.method!=='POST') return send({error:'method_not_allowed'},405);
    const apiUrl=env('SUPABASE_URL');
    const serviceKey=env('SUPABASE_SERVICE_ROLE_KEY');
    const rateSecret=env('PREGUNTADOS_RATE_SECRET');
    if (!apiUrl || !serviceKey || (rateSecret && rateSecret.length<32)) return send({error:'unavailable'},503);
    let raw;
    try { raw=await limitedBody(req); }
    catch(e) { return send({error:e.message==='body_too_large'?'body_too_large':'invalid_request'},e.message==='body_too_large'?413:400); }
    const {action}=raw;
    let payload={},newToken;
    if(action==='join') {
      const alias=typeof raw.alias==='string'?raw.alias.trim().normalize('NFC'):'';
      const roomCode=typeof raw.roomCode==='string'?raw.roomCode.trim().toUpperCase():'';
      if(!ALIAS.test(alias)||!CODE.test(roomCode)) return send({error:'invalid_request'},400);
      // No names, room codes, raw session tokens, or untrusted score fields cross into the database.
      newToken=await opaqueToken();
      payload={alias,codeHash:await digest(roomCode),newTokenHash:await digest(newToken)};
    } else if(new Set(['session','start','answer','cancel','ranking','logout']).has(action)) {
      if(typeof raw.token!=='string'||!TOKEN.test(raw.token)) return send({error:'invalid_session'},401);
      payload.tokenHash=await digest(raw.token);
      if(action==='start'||action==='ranking') {
        if(raw.category!==undefined && raw.category!==null && raw.category!=='' && !CATEGORIES.has(raw.category))
          return send({error:'invalid_category'},400);
        if(action==='start' && !CATEGORIES.has(raw.category)) return send({error:'invalid_category'},400);
        payload.category=raw.category||null;
      }
      if(action==='answer'||action==='cancel') {
        if(typeof raw.roundId!=='string'||!UUID.test(raw.roundId)) return send({error:'invalid_round'},400);
        payload.roundId=raw.roundId;
      }
      if(action==='answer') {
        if(!Number.isInteger(raw.index)||raw.index<0||raw.index>4||!Number.isInteger(raw.option)||raw.option<0||raw.option>3)
          return send({error:'invalid_answer'},400);
        payload.index=raw.index;payload.option=raw.option;
      }
    } else return send({error:'invalid_action'},400);
    // IP is a best-effort abuse signal, not an identity. Global/player/room quotas also apply.
    // Bound length and store only HMAC, never an IP address. Proxy header trust depends on deployment.
    const address=(req.headers.get('cf-connecting-ip')||req.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim()||'unknown').slice(0,128);
    const ipHash=await hashIP(address,rateSecret,serviceKey);
    try {
      const headers={'apikey':serviceKey,'Content-Type':'application/json'};
      // Legacy service_role is a JWT; newer sb_secret keys must NOT be used as bearer tokens.
      if(!serviceKey.startsWith('sb_secret_')) headers.Authorization='Bearer '+serviceKey;
      const res=await fetcher(apiUrl.replace(/\/$/,'')+'/rest/v1/rpc/preguntados_action',{
        method:'POST',headers,body:JSON.stringify({p_action:action,p_data:payload,p_ip_hash:ipHash}),
        signal:AbortSignal.timeout(12000)
      });
      if(!res.ok) return send({error:'unavailable'},503);
      const result=await res.json();
      if(!result || typeof result!=='object' || Array.isArray(result)) return send({error:'unavailable'},503);
      if(result.error) return send({error:result.error},[400,401,404,409,429,503].includes(result.status)?result.status:503);
      if(action==='join') result.token=newToken;
      return send(result);
    } catch{return send({error:'unavailable'},503);}
  };
}
