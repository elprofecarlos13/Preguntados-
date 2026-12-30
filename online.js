/* SPDX-License-Identifier: GPL-3.0-or-later
 * Preguntados Educativo — modo en línea.
 * Autor: Profesor Carlos Simancas. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const errors = {
    room_unavailable:'Ese código no está activo. Consulta al docente.',
    room_full:'La sala alcanzó su capacidad.',
    alias_unavailable:'Ese apodo ya está registrado; utiliza otro.',
    invalid_session:'La sesión ya no está activa. Vuelve a entrar.',
    rate_limit:'Hay demasiadas solicitudes. Inténtalo más tarde.',
    round_limit:'Has alcanzado el límite diario de rondas.',
    answer_already_recorded:'Esta pregunta ya se respondió. Reanuda tu ronda.',
    question_out_of_order:'La ronda se actualizó. Regresa al inicio para reanudarla.',
    round_open:'Hay una ronda pendiente. Reanúdala antes de jugar otra.',
    invalid_request:'Verifica el código y el apodo.',
    bank_unavailable:'El banco de preguntas no está disponible en este momento.'
  };
  const state = {token:null, alias:'', roomName:'', points:0, round:null, pending:null, next:null, busy:false, mode:'class'};
  const tokenKey = 'preguntados_online_current_v2';
  const readSession = () => { try { return JSON.parse(sessionStorage.getItem(tokenKey) || 'null'); } catch { return null; } };
  const storeSession = () => { try { sessionStorage.setItem(tokenKey,JSON.stringify({token:state.token, mode:state.mode})); } catch {} };
  function show(id) {
    document.querySelectorAll('.screen').forEach(s=>s.classList.toggle('active',s.id===id));
    const heading = $(id).querySelector('h2'); heading?.focus({preventScroll:true});
    window.scrollTo(0,0);
  }
  function notice(s='', bad=false) {
    $('notice').hidden=!s; $('notice').textContent=s; $('notice').dataset.error=String(bad);
  }
  function fmt(n) { const val=Number(n);return Number.isFinite(val)?String(Math.max(0,Math.trunc(val))):'0'; }
  async function api(action, data={}) {
    const config=globalThis.PREGUNTADOS_API;
    if (!config?.url || !config?.key) throw Error('El servidor no está configurado.');
    const control=new AbortController();
    const timer=setTimeout(()=>control.abort(),12000);
    try {
      const response=await fetch(config.url, {
        method:'POST', headers:{'Content-Type':'application/json',apikey:config.key},
        body:JSON.stringify({action,...(action==='join'?{}:{token:state.token}),...data}), signal:control.signal
      });
      let result; try {result=await response.json();} catch {throw Error('El servidor no respondió correctamente.');}
      if(!response.ok || result.error) {
        const code=result?.error; const e=Error(errors[code] || 'No se pudo completar la solicitud. Inténtalo nuevamente.');
        e.code=code; throw e;
      }
      return result;
    } catch(e) {
      if(e.name==='AbortError'||e instanceof TypeError) throw Error('Sin conexión con el ranking. Puedes reintentar o volver al modo local; tus puntos locales se mantienen separados.');
      throw e;
    } finally {clearTimeout(timer);}
  }
  async function run(task) {
    if(state.busy)return;
    state.busy=true; notice(); document.body.setAttribute('aria-busy','true');
    try {await task();} catch(e){notice(e.message,true);}
    finally {state.busy=false;document.body.removeAttribute('aria-busy');}
  }
  function categoryLabel(cat) {return BANCO_PREGUNTAS[cat]?.nombre || 'Materia';}
  function updateIdentity(s) {
    state.alias=s.alias; state.roomName=s.roomName; state.points=Number(s.points)||0;
    if(s.roomKind==='general'||s.roomKind==='class')state.mode=s.roomKind;
    $('room-name').textContent=state.roomName; $('online-alias').textContent=state.alias; $('total-points').textContent=fmt(state.points)+' pts';
  }
  function resetPlayer() {
    state.token=null;state.round=null;state.pending=null;state.next=null;
    try{sessionStorage.removeItem(tokenKey);}catch{}
    $('alias').value='';notice();show('online-join');
  }
  function modeChange() {
    state.mode=document.querySelector('input[name="mode"]:checked').value;
    $('class-field').hidden=state.mode==='general';$('room-code').required=state.mode==='class';
  }
  function renderQuestion(round) {
    state.round=round;state.pending=null;state.next=null;
    const q=round.question;
    if(!q || !Array.isArray(q.options))throw Error('La ronda no incluye una pregunta válida.');
    $('online-round-points').textContent=fmt(round.points);
    $('online-count').textContent=String(q.index+1)+' / '+round.total;
    $('online-badge').textContent=categoryLabel(round.category);
    $('online-question-text').textContent=q.text;
    $('protected-zone').textContent=q.index<2?'Zona segura: los errores no descuentan puntos.':'Desde esta pregunta, un error resta hasta 2 puntos.';
    const grid=$('online-options');grid.replaceChildren();
    q.options.forEach((option,i)=>{
      const b=document.createElement('button');b.type='button';b.className='option-btn';b.textContent=option;
      b.addEventListener('click',()=>answer(i));grid.append(b);
    });
    $('online-feedback').textContent='';delete $('online-feedback').dataset.correct;
    $('online-next').hidden=true;$('online-retry').hidden=true;$('online-exit').disabled=false;
    show('online-question');
  }
  async function start(cat) {await run(async()=>renderQuestion(await api('start',{category:cat})));}
  function answer(i) {
    if(state.busy||state.pending||state.next||!state.round)return;
    state.pending={index:state.round.question.index,option:i};
    submitAnswer();
  }
  function submitAnswer() {
    if(state.busy||!state.pending||!state.round)return;
    const buttons=[...$('online-options').children];buttons.forEach(b=>b.disabled=true);
    $('online-retry').hidden=true;$('online-exit').disabled=true;
    run(async()=>{
      const pending=state.pending;
      let r;
      try{r=await api('answer',{roundId:state.round.roundId,...pending});}
      catch(e){$('online-retry').hidden=false;$('online-exit').disabled=false;throw e;}
      state.pending=null;state.next=r;state.points=Number(r.playerPoints)||0;
      $('total-points').textContent=fmt(state.points)+' pts';$('online-round-points').textContent=fmt(r.points);
      buttons[r.correctOption]?.classList.add('correct');
      if(!r.correct)buttons[pending.option]?.classList.add('incorrect');
      $('online-feedback').dataset.correct=String(Boolean(r.correct));
      $('online-feedback').textContent=r.correct?'¡Correcto! +5 puntos':'La respuesta correcta era: '+buttons[r.correctOption]?.textContent;
      $('online-next').textContent=r.done?'Ver resultados →':'Siguiente →';$('online-next').hidden=false;$('online-exit').disabled=false;
      $('online-next').focus();
    });
  }
  function showReport(summary=null) {
    $('online-summary').hidden=!summary;
    if(summary){
      $('summary-points').textContent=fmt(summary.points);$('summary-correct').textContent=fmt(summary.correctAnswers)+' / 5';$('summary-total').textContent=fmt(summary.playerPoints);
      state.points=Number(summary.playerPoints)||0;$('total-points').textContent=fmt(state.points)+' pts';
    }
    state.round=null;state.next=null;state.pending=null;
    $('ranking-room').textContent=state.roomName+' · Top 50 por puntos acumulados';
    show('online-report');
  }
  async function refreshRanking() {
    $('ranking-meta').textContent='Consultando clasificación…';
    const body=$('online-ranking-body');body.replaceChildren();
    try{
      const r=await api('ranking',{category:$('ranking-category').value||null});
      const ranking=Array.isArray(r.ranking)?r.ranking:[];
      ranking.forEach((row,i)=>{
        const tr=document.createElement('tr');
        [i+1,row.alias,fmt(row.points),fmt(row.correctAnswers),fmt(row.bestRound)].forEach(value=>{
          const td=document.createElement('td');td.textContent=String(value);tr.append(td);
        });body.append(tr);
      });
      $('ranking-meta').textContent=ranking.length?'Clasificación actualizada. En empate: aciertos y fecha de actualización.':'Todavía no hay puntuaciones en esta clasificación.';
    } catch(e){$('ranking-meta').textContent='No se pudo consultar el ranking. Pulsa Actualizar para reintentar.';throw e;}
  }
  function report(summary){showReport(summary);run(refreshRanking);}
  $('join-form').addEventListener('submit',e=>{
    e.preventDefault();
    run(async()=>{
      const alias=$('alias').value.trim();if(!/^[\p{L}\p{N}_-]{2,20}$/u.test(alias))throw Error(errors.invalid_request);
      const roomCode=state.mode==='general'?'GENERAL':$('room-code').value.trim().toUpperCase();
      if(!roomCode)throw Error('Escribe el código del salón.');
      $('join-button').disabled=true;
      try{
        const s=await api('join',{roomCode,alias});state.token=s.token;updateIdentity(s);storeSession();show('online-categories');
      }finally{$('join-button').disabled=false;}
    });
  });
  $('resume-form').addEventListener('submit', e=>{
    e.preventDefault();
    run(async()=>{
      state.token=$('resume-code').value.trim();
      try{
        const s=await api('session');updateIdentity(s);storeSession();$('resume-code').value='';
        if(s.activeRound)renderQuestion(s.activeRound);else show('online-categories');
      }catch(e){state.token=null;throw e;}
    });
  });
  $('copy-token').onclick=()=>run(async()=>{
    if(!state.token)throw Error('No hay sesión activa.');
    if(!navigator.clipboard)throw Error('Tu navegador no permite copiar el código.');
    await navigator.clipboard.writeText(state.token);
    notice('Código privado copiado. Guárdalo en un lugar seguro; no lo compartas.');
  });
  document.querySelectorAll('input[name="mode"]').forEach(el=>el.addEventListener('change',modeChange));
  for(const [key,c] of Object.entries(BANCO_PREGUNTAS)){
    const b=document.createElement('button');b.className='category-card '+c.color;
    const icon=document.createElement('span');icon.className='category-icon';icon.textContent=c.icono;
    const name=document.createElement('span');name.className='category-name';name.textContent=c.nombre;b.append(icon,name);
    b.onclick=()=>start(key);$('online-category-grid').append(b);
    const opt=document.createElement('option');opt.value=key;opt.textContent=c.nombre;$('ranking-category').append(opt);
  }
  $('online-next').onclick=()=>{
    if(state.busy||!state.next)return;
    const r=state.next;
    if(r.done)report(r);else renderQuestion({...state.round,...r});
  };
  $('online-retry').onclick=submitAnswer;
  $('online-exit').onclick=()=>{
    if(state.busy||!state.round)return;
    if(!window.confirm('¿Salir de esta ronda? Se guardarán las respuestas ya registradas.'))return;
    run(async()=>{const summary=await api('cancel',{roundId:state.round.roundId});showReport(summary);await refreshRanking();});
  };
  $('view-ranking').onclick=()=>report(null);
  $('refresh-ranking').onclick=()=>run(refreshRanking);
  $('ranking-category').onchange=()=>run(refreshRanking);
  $('another-round').onclick=()=>show('online-categories');
  $('switch-player').onclick=resetPlayer;$('report-change').onclick=resetPlayer;
  const fromUrl=new URLSearchParams(location.search).get('mode');
  if(fromUrl==='general')document.querySelector('input[value="general"]').checked=true;
  modeChange();
  const saved=readSession();
  if(saved?.token && (!fromUrl||fromUrl===saved.mode)){
    state.token=saved.token;state.mode=saved.mode;
    run(async()=>{
      try{
        const s=await api('session');updateIdentity(s);storeSession();
        if(s.activeRound)renderQuestion(s.activeRound);else show('online-categories');
      }catch(e){if(e.code==='invalid_session')resetPlayer();throw e;}
    });
  }
})();
