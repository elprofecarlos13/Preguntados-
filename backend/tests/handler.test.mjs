import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createHandler} from '../supabase/functions/preguntados/handler.js';
const origin='https://elprofecarlos13.github.io';
const fakeEnv={
 SUPABASE_URL:'https://example.invalid',SUPABASE_SERVICE_ROLE_KEY:'sb_secret_test_not_real',
 PREGUNTADOS_RATE_SECRET:'test-only-rate-secret-0123456789012345'
};
const token='a'.repeat(64), roundId='12345678-1234-1234-1234-123456789012';
function setup(response={alias:'Azul_1',roomName:'Sala Azul'}) {
 const calls=[];
 const handler=createHandler({env:key=>fakeEnv[key],fetcher:async (url,opts)=>{
   calls.push({url,headers:opts.headers,body:JSON.parse(opts.body)});
   return new Response(JSON.stringify(response),{status:200});
 }});
 const send=(body,headers={})=>handler(new Request('https://example.invalid/preguntados',{
   method:'POST',headers:{origin,'content-type':'application/json','cf-connecting-ip':'192.0.2.1',...headers},
   body:JSON.stringify(body)
 }));
 return {calls,handler,send};
}
test('join normalizes code, returns random token and sends only token/code hashes',async()=>{
 const {send,calls}=setup();
 const response=await send({action:'join',alias:'Azul_1',roomCode:' abcd1234 ',points:99999});
 assert.equal(response.status,200);
 assert.equal(response.headers.get('access-control-allow-origin'),origin);
 const body=await response.json();
 assert.match(body.token,/^[0-9a-f]{64}$/);
 assert.equal(calls[0].body.p_data.codeHash,createHash('sha256').update('ABCD1234').digest('hex'));
 assert.equal(calls[0].body.p_data.newTokenHash,createHash('sha256').update(body.token).digest('hex'));
 assert.equal(calls[0].body.p_data.points,undefined);
 assert.match(calls[0].body.p_ip_hash,/^[0-9a-f]{64}$/);
 assert(!JSON.stringify(calls[0].body).includes('192.0.2.1'));
 assert(!JSON.stringify(calls[0].body).includes(body.token));
 assert.equal(calls[0].headers.Authorization,undefined);
});
test('general requires explicit GENERAL join, does not transmit clear code',async()=>{
 const {send,calls}=setup();
 assert.equal((await send({action:'join',alias:'Azul_2',roomCode:'GENERAL'})).status,200);
 assert.equal(calls[0].body.p_data.codeHash,createHash('sha256').update('GENERAL').digest('hex'));
 assert.equal((await send({action:'join',alias:'Azul_2'})).status,400);
});
test('reject personal full-name format and malformed room token before DB request',async()=>{
 const {send,calls}=setup();
 assert.equal((await send({action:'join',alias:'Nombre Completo',roomCode:'ABCD1234'})).status,400);
 assert.equal((await send({action:'session',token:'Azul_1'})).status,401);
 assert.equal(calls.length,0);
});
test('server gets only authorized answer and no client score, identity, category spoof',async()=>{
 const {send,calls}=setup({correct:true,points:5});
 assert.equal((await send({action:'answer',token,roundId,index:0,option:1,points:999,playerId:'other',roomId:'other'})).status,200);
 assert.deepEqual(calls[0].body.p_data,{tokenHash:createHash('sha256').update(token).digest('hex'),roundId,index:0,option:1});
});
test('bad ordering/option types and unknown origin reject early',async()=>{
 const {send,calls}=setup();
 assert.equal((await send({action:'answer',token,roundId,index:5,option:0})).status,400);
 assert.equal((await send({action:'answer',token,roundId,index:0,option:'1'})).status,400);
 assert.equal((await send({action:'ranking',token},{origin:'https://other.invalid'})).status,403);
 assert.equal(calls.length,0);
});
test('ranking needs token and whitelists category',async()=>{
 const {send,calls}=setup({ranking:[]});
 assert.equal((await send({action:'ranking'})).status,401);
 assert.equal((await send({action:'ranking',token,category:'other'})).status,400);
 assert.equal((await send({action:'ranking',token,category:'tecnologia',roomId:'other'})).status,200);
 assert.equal(calls[0].body.p_data.category,'tecnologia');
 assert.equal(calls[0].body.p_data.roomId,undefined);
});
test('DB errors map to safe HTTP status without internal details',async()=>{
 const {send}=setup({error:'answer_already_recorded',status:409,debug:'not forwarded'});
 const response=await send({action:'answer',token,roundId,index:0,option:2});
 assert.equal(response.status,409);
 assert.deepEqual(await response.json(),{error:'answer_already_recorded'});
});
test('no service secret configuration fails closed',async()=>{
 const h=createHandler({env:()=>undefined});
 const r=await h(new Request('https://example.invalid',{method:'POST',body:'{}'}));
 assert.equal(r.status,503);
});
test('body size limited and no unconfigured origin preflight',async()=>{
 const {send,calls,handler}=setup();
 assert.equal((await send({action:'join',alias:'X'.repeat(9000),roomCode:'ABCD1234'})).status,413);
 assert.equal((await handler(new Request('https://example.invalid',{method:'OPTIONS',headers:{origin:'https://other.invalid'}}))).status,403);
 assert.equal(calls.length,0);
});
test('HKDF fallback works without custom Supabase secret and keeps IP pseudonymous',async()=>{
 let payload;
 const h=createHandler({env:key=>key==='PREGUNTADOS_RATE_SECRET'?undefined:fakeEnv[key],
   fetcher:async(_url,opts)=>{payload=JSON.parse(opts.body);return new Response('{"ranking":[]}');}});
 const r=await h(new Request('https://example.invalid',{
   method:'POST',headers:{origin,'cf-connecting-ip':'192.0.2.2'},body:JSON.stringify({action:'ranking',token})
 }));
 assert.equal(r.status,200);
 assert.match(payload.p_ip_hash,/^[a-f0-9]{64}$/);
 assert(!JSON.stringify(payload).includes('192.0.2.2'));
});
test('new cultura category is available for start and ranking',async()=>{
 const {send,calls}=setup({ranking:[]});
 assert.equal((await send({action:'start',token,category:'cultura'})).status,200);
 assert.equal((await send({action:'ranking',token,category:'cultura'})).status,200);
 assert.deepEqual(calls.map(c=>c.body.p_data.category),['cultura','cultura']);
});
