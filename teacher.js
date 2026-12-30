/* SPDX-License-Identifier: GPL-3.0-or-later */
(() => {
 'use strict';
 const $=id=>document.getElementById(id);
 let key='',busy=false,roomCode='';
 const errors={invalid_teacher:'Clave docente incorrecta.',rate_limit:'Demasiadas solicitudes. Intenta más tarde.',room_limit:'Ya tienes 50 salones activos.',invalid_request:'Revisa los datos.',room_unavailable:'El salón no está disponible.'};
 function notice(text='',error=false){$('teacher-notice').hidden=!text;$('teacher-notice').textContent=text;$('teacher-notice').dataset.error=String(error);}
 async function api(action,data={}){
  const cfg=globalThis.PREGUNTADOS_API;
  if(!cfg?.teacherUrl)throw Error('Servidor no configurado.');
  let response;
  try{response=await fetch(cfg.teacherUrl,{method:'POST',headers:{'Content-Type':'application/json',apikey:cfg.key},body:JSON.stringify({action,teacherKey:key,...data}),signal:AbortSignal.timeout(12000)});}catch{throw Error('No se pudo conectar al servidor.');}
  let json;try{json=await response.json();}catch{throw Error('Respuesta inválida del servidor.');}
  if(!response.ok||json.error)throw Error(errors[json.error]||'No se pudo completar la solicitud. Intenta otra vez.');
  return json;
 }
 async function run(fn){if(busy)return;busy=true;notice();try{await fn();}catch(e){notice(e.message,true);}finally{busy=false;}}
 function code(){return Array.from(crypto.getRandomValues(new Uint8Array(8)),b=>b.toString(16).padStart(2,'0')).join('').toUpperCase();}
 function renderRooms(rooms){
  const list=$('room-list');list.replaceChildren();
  if(!rooms.length){list.textContent='No hay salones. Crea el primero.';return;}
  for(const r of rooms){
   const row=document.createElement('article');row.className='online-info';row.style.textAlign='left';
   const heading=document.createElement('strong');heading.textContent=r.name;row.append(heading);
   const detail=document.createElement('p');const active=r.enabled&&new Date(r.expiresAt)>new Date();detail.textContent=(active?'Activo':'Cerrado o vencido')+' · '+r.players+'/'+r.capacity+' jugadores · '+new Date(r.expiresAt).toLocaleDateString('es-CO');row.append(detail);
   const rank=document.createElement('button');rank.className='btn btn-secondary';rank.textContent='Ver ranking';rank.onclick=()=>run(async()=>{
      const data=await api('teacher_rank',{roomId:r.id});$('teacher-ranking-title').textContent=data.roomName;
      const tbody=$('teacher-ranking-body');tbody.replaceChildren();
      if(!data.ranking.length){const tr=document.createElement('tr'),td=document.createElement('td');td.colSpan=4;td.textContent='Sin puntuaciones aún.';tr.append(td);tbody.append(tr);}
      for(const x of data.ranking){let tr=document.createElement('tr');for(const v of [x.alias,x.points,x.correctAnswers,x.bestRound]){let td=document.createElement('td');td.textContent=String(v);tr.append(td);}tbody.append(tr);}
      $('teacher-ranking').hidden=false;$('teacher-ranking').scrollIntoView({block:'start'});
   });row.append(rank);
   if(active&&r.kind==='class'){const close=document.createElement('button');close.className='btn btn-secondary';close.textContent='Cerrar salón';close.onclick=()=>{if(confirm('¿Cerrar '+r.name+'? Los alumnos no podrán entrar, pero se conservarán los resultados.'))run(async()=>{await api('teacher_close',{roomId:r.id});await load();});};row.append(close);}
   list.append(row);
  }
 }
 async function load(){const data=await api('teacher_list');renderRooms(data.rooms);}
 $('teacher-login-form').onsubmit=e=>{e.preventDefault();run(async()=>{key=$('teacher-key').value.trim();try{await load();}catch(e){key='';throw e;}$('teacher-key').value='';$('teacher-login').hidden=true;$('teacher-panel').hidden=false;});};
 $('create-room').onsubmit=e=>{e.preventDefault();run(async()=>{roomCode=code();await api('teacher_create',{name:$('room-label').value.trim(),days:Number($('room-duration').value),capacity:Number($('room-capacity').value),roomCode});$('room-code-text').textContent=roomCode;$('created-code').hidden=false;$('room-label').value='';await load();notice('Salón creado. Copia el código antes de salir.');});};
 $('copy-room').onclick=()=>run(async()=>{await navigator.clipboard.writeText(roomCode);notice('Código de salón copiado.');});
 $('refresh-rooms').onclick=()=>run(load);
 $('teacher-logout').onclick=()=>{key='';roomCode='';$('room-code-text').textContent='';$('created-code').hidden=true;$('teacher-panel').hidden=true;$('room-list').replaceChildren();$('teacher-ranking-body').replaceChildren();$('teacher-ranking').hidden=true;$('teacher-login').hidden=false;notice();};
})();
