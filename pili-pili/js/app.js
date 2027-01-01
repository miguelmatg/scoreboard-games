/*
 * Interfaz del marcador de Pili Pili: pasos de configuración, rondas, resultado y menú.
 * Depende de assets/js/core.js (SB), js/rules.js (PiliRules) y js/icons.js (PiliIcons).
 */
{
const { $, esc, mod, toast, reducedMotion: RM } = SB;
const R_ = PiliRules;
const { MISSIONS: MIS, MISSION: MM } = R_;
const { MISSION: ICON, NONE, CHILI, DIR: DIRSVG, DICE, CHECK, CLOCK } = PiliIcons;
const KEY = 'pilipili-v5';
const STORE = SB.store(KEY);
const COLORS = ['#d7261e','#1e6fd9','#2f8f3a','#f28c00','#8e44ad','#0f9d9a','#c2185b','#6d4c41','#455a64','#e0a800'];

let S,needleDeg=0;
const fresh=()=>({step:'names',players:[],dir:1,first:0,limit:7,rounds:[],cur:null});
/* Salir al menú de juegos: confirma si hay partida a medias (ver assets/js/exit.js). */
const playing=()=>n()>=2&&(S.rounds.length>0||ROUND.includes(S.step))&&!(S.step==='result'&&over());
const syncExit=SB.exitToMenu({slug:'pili-pili',inProgress:()=>!!S&&playing(),status:()=>S.step==='result'?`Tras la ronda ${S.rounds.length}`:`Ronda ${rn()}`});
const save=()=>{STORE.save(S);syncExit()};
const n=()=>S.players.length;
const z=v=>S.players.map(()=>v);
const P=i=>S.players[i];
const av=(i,cls='')=>`<span class="av ${cls}" style="--c:${P(i).c}">${esc([...P(i).n][0].toUpperCase())}</span>`;
const nm=i=>esc(P(i).n);

function blank(){
 const prev=S.rounds[S.rounds.length-1];
 const starter=prev?mod(prev.starter+S.dir,n()):S.first;
 return {mission:null,cards:prev?prev.cards:5,starter,b:z(null),t:z(0),a:z(0),cursed:z(0),pair:z(null),first:null,last:null,log:[],bt:0,curse:false,paired:false};
}
const order=c=>R_.order(c.starter,S.dir,n());

/* Puntuación: ver js/rules.js */
const own=R_.own,rp=R_.roundPoints;
const totals=(rs=S.rounds)=>R_.totals(rs,n());
const over=()=>R_.isOver(S.rounds,n(),S.limit);
const banned=(c,i)=>R_.bannedBets(c,order(c),i);
const betErr=c=>S.players.map((_,i)=>c.b[i]!=null&&banned(c,i)[c.b[i]]).findIndex(Boolean);

const SETUP=['names','table','limit'],ROUND=['round','mission','bet','play','result'];
const rn=()=>S.rounds.length+(['result','edit'].includes(S.step)?0:1);
const STEPS={
 names:{lbl:'Configurar · 1 de 3',title:'¿Quién juega?',next:'Siguiente'},
 table:{lbl:'Configurar · 2 de 3',title:'La mesa',next:'Siguiente'},
 limit:{lbl:'Configurar · 3 de 3',title:'¿A cuántos chilis?',next:'Empezar partida'},
 round:{lbl:'Nueva ronda',title:()=>`Ronda ${rn()}`,next:'Elegir carta'},
 mission:{lbl:'Carta de misión',title:()=>`Ronda ${rn()}`,next:'A apostar'},
 bet:{lbl:'Apuestas',title:()=>`Ronda ${rn()}`,next:'Empezar la ronda'},
 play:{lbl:'Jugando',title:()=>`Ronda ${rn()}`,next:'Ver resultado'},
 result:{lbl:'Resultado',title:()=>over()?'¡Fin de la partida!':`Tras la ronda ${S.rounds.length}`,next:()=>over()?'Revancha':`Ronda ${S.rounds.length+1}`},
 edit:{lbl:'Corregir',title:()=>`Ronda ${S.rounds.length}`,next:'Guardar cambios'}
};
const val=x=>typeof x==='function'?x():x;
const stp=(k,i,v,lab)=>`<div class="stp"><button data-k="${k}" data-i="${i}" data-d="-1" aria-label="${lab} menos">−</button><b>${k==='a'&&v>0?'+'+v:v}</b><button data-k="${k}" data-i="${i}" data-d="1" aria-label="${lab} más">+</button></div>`;
const chips=(key,i,sel,excl)=>`<div class="chips">${S.players.map((p,j)=>j===excl?'':`<button data-pick="${key}" data-i="${i}" data-j="${j}" aria-pressed="${sel===j}">${av(j)}${nm(j)}</button>`).join('')}</div>`;

/* Mesa (configuración) */
const seatAngle=i=>-90+i*360/n();
function needleTo(i,spin){
 let d=((seatAngle(i)+90-needleDeg)%360+540)%360-180;
 needleDeg+=d+(spin?360*4:0);
 const e=$('needle');e.classList.toggle('spin',!!spin);e.style.transform=`rotate(${needleDeg}deg)`;
}
function drawTable(){
 const R=n()>6?40:38;
 $('seats').innerHTML=S.players.map((p,i)=>{const a=seatAngle(i)*Math.PI/180;return `<button class="seat ${i===S.first?'on':''}" style="left:${50+R*Math.cos(a)}%;top:${50+R*Math.sin(a)}%" data-seat="${i}" aria-label="Empieza ${nm(i)}">${av(i)}<span class="nm">${nm(i)}</span></button>`}).join('');
 $('ring').style.transform=`scaleX(${S.dir})`;
 needleTo(S.first);
}

function render(){
 const st=S.step,c=S.cur,N=n();
 const show={sNames:['names'],sTable:['table'],sLimit:['limit'],sRound:['round'],sMission:['mission'],sBet:['bet'],sPlay:['play'],sResult:['result'],sEdit:['edit']};
 for(const id in show)$(id).classList.toggle('hide',!show[id].includes(st));
 const cfg=STEPS[st];
 $('stepLbl').textContent=cfg.lbl;
 $('title').textContent=val(cfg.title);
 $('nextBtn').textContent=val(cfg.next);
 const showTag=c&&['bet','play'].includes(st);
 $('misTag').classList.toggle('hide',!showTag);
 if(showTag){const m=MM[c.mission];$('misTag').innerHTML=`${m?ICON[m.id]:NONE}${m?esc(m.n):'Sin misión'} · ${c.cards} cartas${m?.extraTricks?` + ${m.extraTricks}`:''}`}
 const ph=SETUP.includes(st)?SETUP:ROUND,ix=ph.indexOf(st==='edit'?'result':st);
 $('dots').innerHTML=ph.map((s,k)=>`<i class="${ix>=k?'on':''}"></i>`).join('');
 $('backBtn').classList.toggle('hide',st==='names'||(st==='round'&&!S.rounds.length&&false));
 $('backBtn').textContent=st==='result'?'Corregir':st==='edit'?'Cancelar':'Atrás';
 $('nextBtn').classList.toggle('hide',st==='play'&&c&&c.log.length<R_.tricks(c));
 let why='';

 if(st==='names'){
  $('plist').innerHTML=S.players.map((p,i)=>`<li><button class="av" style="--c:${p.c}" data-col="${i}" aria-label="Cambiar color de ${nm(i)}">${esc([...p.n][0].toUpperCase())}</button><span class="t">${nm(i)}</span><button class="ib" data-mv="${i}" data-d="-1" ${i?'':'disabled'} aria-label="Subir ${nm(i)}">↑</button><button class="ib" data-mv="${i}" data-d="1" ${i<N-1?'':'disabled'} aria-label="Bajar ${nm(i)}">↓</button><button class="x" data-del="${i}" aria-label="Quitar ${nm(i)}">×</button></li>`).join('');
  if(N<2)why=`Añade ${2-N} jugador${N===1?'':'es'} más`;
 }
 if(st==='table'){
  $('tblHint').textContent='Así estáis sentados. Elige hacia dónde se juega y toca quién apuesta primero en la ronda 1.';
  drawTable();
  $('tblExtra').innerHTML=`<div class="dirs">${[[1,'Agujas del reloj'],[-1,'Al contrario']].map(([d,l])=>`<button data-dir="${d}" aria-pressed="${S.dir===d}">${DIRSVG(d)}${l}</button>`).join('')}</div><button class="undo" id="spinBtn" style="background:var(--gold);color:#2a1210;display:flex;align-items:center;justify-content:center;gap:8px">${DICE}Sortear quién empieza</button>`;
 }
 if(st==='limit')$('lims').innerHTML=[5,6,7,8,9,10].map(x=>`<button aria-pressed="${S.limit===x}" data-lim="${x}">${x}<small>chilis</small></button>`).join('');
 if(st==='round'){
  $('rBig').textContent=rn();
  $('rWho').innerHTML=`${av(c.starter)}<div><small>Reparte y apuesta primero</small><b>${nm(c.starter)}</b><small>Se juega ${S.dir===1?'en el sentido de las agujas del reloj':'en sentido contrario'}</small></div><button id="chgStarter">Cambiar</button>`;
  $('rPick').innerHTML=chips('starter',-1,c.starter);
  $('cV').textContent=c.cards;
 }
 if(st==='mission'){
  $('mList').innerHTML=MIS.map(m=>`<button class="mc" data-mis="${m.id}" aria-pressed="${c.mission===m.id}">${ICON[m.id]}${m.n}<small>${m.s}</small></button>`).join('')+`<button class="mc wide" data-mis="" aria-pressed="${c.mission===null}">${NONE}<span>Otra carta o sin misión<br><small>Se juega con su efecto en la mesa; aquí se cuenta normal.</small></span></button>`;
 }
 if(st==='bet'){
  const o=order(c),e=betErr(c),sum=c.b.reduce((a,b)=>a+(b??0),0),tm=MM[c.mission]?.timer;
  $('betTimer').innerHTML=tm?`<div class="tmr"><button class="tmr-go" id="timerBtn">${CLOCK}<span>Empezar cuenta atrás<small>${esc(MM[c.mission].n)} · ${timerSecs(c)} s para mirar</small></span></button><div class="stp"><button data-ts="-1" aria-label="Menos segundos">−</button><b>${timerSecs(c)}</b><button data-ts="1" aria-label="Más segundos">+</button></div></div>`:'';
  $('betStrip').innerHTML=o.map((i,k)=>`<button class="${k===c.bt?'on':''} ${e===i?'err':''}" data-bt="${k}">${av(i)}${nm(i)}<b>${c.b[i]??'·'}</b></button>`).join('');
  if(c.bt>=0){
   const i=o[c.bt],ban=banned(c,i),bans=Object.entries(ban).map(([v,r])=>`${v} (${r})`).join(', ');
   $('betTurn').innerHTML=`<div class="turn" data-key="${c.bt}"><h2>${av(i)}${nm(i)}</h2><p class="sub">${c.bt===0?'Apuesta primero':c.bt===o.length-1?'Apuesta el último':`Apuesta ${c.bt+1}º`} · ¿cuántas bazas ganará?${bans?`<br><span class="bad">No puede apostar ${bans}</span>`:''}</p><div class="pad">${Array.from({length:R_.tricks(c)+1},(_,v)=>`<button data-pad="${v}" aria-pressed="${c.b[i]===v}" ${ban[v]?'disabled':''}>${v}</button>`).join('')}</div></div>`;
  }else $('betTurn').innerHTML=`<div class="turn"><p class="done">${CHECK}Apuestas hechas</p><p class="sumrow"><span>Total apostado</span><span>${sum} de ${c.cards}</span></p><p class="sub">Toca un nombre arriba para cambiar su apuesta.</p></div>`;
  if(e>=0)why=`${nm(e)}: ${Object.values(banned(c,e))[0]}`;
  else if(c.b.some(v=>v==null))why='Faltan apuestas';
 }
 if(st==='play')renderPlay();
 if(st==='result')renderResult();
 if(st==='edit')renderEdit();
 $('why').classList.toggle('hide',!why);$('why').textContent=why;
 $('nextBtn').disabled=!!why;
 save();
}

function renderPlay(){
 const c=S.cur,o=order(c),m=MM[c.mission];
 $('playMis').innerHTML=m?`<div class="mbox">${ICON[m.id]}<div><b>${m.n}</b><p>${m.t}</p></div></div>`:'';
 if(c.mission==='pareja'&&!c.paired){
  $('playBody').innerHTML=`<div class="pair"><h2 style="font-size:24px;margin-bottom:4px">¿A quién elige cada uno?</h2>${o.map(i=>`<div class="row"><b>${av(i)}${nm(i)} elige a…</b>${chips('pair',i,c.pair[i],i)}</div>`).join('')}<button class="undo" id="pairDone" style="background:var(--red);color:#fff" ${c.pair.some(p=>p==null)?'disabled':''}>Empezar a jugar</button></div>`;
  return;
 }
 const k=c.log.length,T=R_.tricks(c),done=k>=T;
 const leader=k?c.log[k-1].w:c.starter;
 const dots=Array.from({length:T},(_,j)=>`<i class="${j<k?'d':j===k?'now':''}" style="${j<k?'--c:'+P(c.log[j].w).c:''}"></i>`).join('');
 const grid=o.map(i=>{const d=c.b[i]-c.t[i];return `<button data-win="${i}" ${done?'disabled':''}>${av(i)}<span><b>${nm(i)}</b><small class="${d===0?'ok':d<0?'bad':''}">${c.t[i]} de ${c.b[i]}${d===0?' ✓':d<0?' · se pasa':''}</small></span></button>`}).join('');
 $('playBody').innerHTML=`<div class="trick">${done?`<p class="done">${CHECK}Ronda terminada</p><p class="sub" style="color:var(--mute);font-weight:700">Pulsa «Ver resultado».</p>`:`<h2>Baza ${k+1} de ${T}</h2><p class="lead">Sale ${av(leader)}${nm(leader)}</p>`}<div class="tdots">${dots}</div>${done?'':'<p class="hint" style="margin:6px 0 0">¿Quién ha ganado esta baza?</p>'}${c.mission==='malditos'&&!done?`<button class="curse" id="curseBtn" aria-pressed="${c.curse}"><span class="bx">${c.curse?'✓':''}</span>Tiene un número maldito</button>`:''}<div class="pgrid">${grid}</div>${k?`<button class="undo" id="undoTrick">Deshacer la última baza</button>`:''}</div>`;
}

/* Cuenta atrás de las misiones con tiempo («3 segundos», «A ciegas»). */
const timerSecs=c=>c.timerSecs??MM[c.mission]?.timer?.seconds??3;
function runTimer(){
 const c=S.cur,m=MM[c.mission];
 if(m?.timer)Countdown.start({...m.timer,seconds:timerSecs(c),delay:1500});
}

/* El aviso de baza ganada tapa la pantalla y se quita solo o al tocarlo. Un toque de más justo
   después caería en un jugador y le apuntaría otra baza: se ignora hasta que haya una pausa. */
const CALMA=350;
let calmaHasta=0;
const calma=()=>{calmaHasta=Date.now()+CALMA};

function winTrick(i){
 if(Date.now()<calmaHasta){calma();return}
 const c=S.cur,k=c.log.length;
 if(!R_.addTrick(c,i))return;
 const T=R_.tricks(c);
 const extras=[];
 if(c.mission==='primera'&&k===0)extras.push('+1 chili por la primera baza');
 if(c.mission==='primera'&&k===T-1)extras.push('+1 chili por la última baza');
 if(c.log[k].cu)extras.push('+1 chili por número maldito');
 if(c.mission==='intercambio'&&k<T-1)extras.push('Cambia una carta con quien elijas');
 const d=c.b[i]-c.t[i];
 showBig(i,`Gana la baza ${k+1}`,`Lleva ${c.t[i]} de ${c.b[i]}${d===0?' · ¡justo!':d<0?' · se ha pasado':''}`,extras);
 render();
 if(c.log.length>=T)setTimeout(()=>{if(S.step==='play'&&S.cur.log.length>=R_.tricks(S.cur))finishRound()},RM?400:1700);
}
let bigT;
function showBig(i,h,p,extras){
 const e=$('big');e.style.setProperty('--c',P(i).c);
 e.innerHTML=`<div class="in">${av(i)}<h2>${nm(i)}</h2><p>${h}</p><p>${p}</p>${extras.map(x=>`<span class="plus">${x}</span>`).join('<br>')}</div>`;
 e.classList.remove('hide');navigator.vibrate?.(40);
 clearTimeout(bigT);bigT=setTimeout(hideBig,RM?900:1500);
}
function hideBig(){clearTimeout(bigT);$('big').classList.add('hide');calma()}
$('big').addEventListener('click',hideBig);
function undoTrick(){
 if(R_.undoTrick(S.cur))render();
}
function finishRound(){S.rounds.push(JSON.parse(JSON.stringify(S.cur)));animateResult=true;go('result')}

let animateResult=false;
/* Número y dibujos suben a la vez, y por muchos chilis que caigan no tardan más de un segundo. */
const ESPERA=450,paso=d=>Math.min(160,900/Math.max(1,Math.abs(d)));
function renderResult(){
 const t=totals(),prevT=totals(S.rounds.slice(0,-1)),r=S.rounds[S.rounds.length-1];
 const rank=tt=>S.players.map((_,i)=>i).sort((a,b)=>tt[a]-tt[b]||a-b);
 const ord=rank(t),prevOrd=rank(prevT),min=t[ord[0]],o=over();
 $('resRows').innerHTML=ord.map((i,k)=>{
  const d=r?rp(r,i):0;
  const parts=[];
  if(r){parts.push(`apostó ${r.b[i]}, hizo ${r.t[i]}`);if(r.mission==='pareja'&&r.pair[i]!=null)parts.push(`${Math.max(0,own(r,r.pair[i]))} de ${nm(r.pair[i])}`)}
  let ch='';
  for(let j=0;j<S.limit;j++)ch+=CHILI.replace('<svg',`<svg class="${j<t[i]?'on':''} ${animateResult&&j>=prevT[i]&&j<t[i]?'new':''}" style="animation-delay:${((j-prevT[i])*paso(t[i]-prevT[i])+ESPERA)/1000}s"`);
  const left=S.limit-t[i],danger=!o&&left<=2;
  return `<div class="rr ${t[i]===min?'lead1':''} ${danger?'danger':''}" data-from="${prevOrd.indexOf(i)}" data-to="${k}"><span class="pos">${k+1}</span>${av(i)}<div><div class="nm">${nm(i)}${danger?`<span class="tag">a ${left} del final</span>`:''}</div><div class="dl ${d>0?'bad':'ok'}">${d>0?'+'+d:d===0?'Sin chilis':d} · ${parts.join(' · ')}</div><div class="chil">${ch}</div></div><span class="tot ${t[i]/S.limit>=.7?'hot':''}" style="--h:${Math.min(1,t[i]/S.limit).toFixed(2)}" data-to="${t[i]}" data-from="${prevT[i]}">${animateResult&&!RM?prevT[i]:t[i]}</span></div>`;
 }).join('');
 if(animateResult&&!RM){
  const rows=[...$('resRows').children],h=rows[0]?rows[0].offsetHeight+8:0;
  rows.forEach(e=>{e.style.transition='none';e.style.transform=`translateY(${(e.dataset.from-e.dataset.to)*h}px)`});
  $('resRows').offsetWidth;
  setTimeout(()=>rows.forEach(e=>{e.style.transition='';e.style.transform=''}),350);
  rows.forEach(e=>{const el=e.querySelector('.tot'),a=+el.dataset.from,b=+el.dataset.to;for(let k=1;k<=Math.abs(b-a);k++)setTimeout(()=>{el.textContent=a+Math.sign(b-a)*k},ESPERA+(k-1)*paso(b-a))});
 }
 $('winBox').className=o?'win':'hide';
 if(o){
  const w=ord.filter(i=>t[i]===min);
  $('winBox').innerHTML=`${w.map(i=>av(i)).join('')}<div>${w.length>1?'Empate: '+w.map(nm).join(' y '):'¡Gana '+nm(w[0])+'!'}<small>Con ${min} chili${min===1?'':'s'} tras ${S.rounds.length} rondas.</small></div>`;
  if(animateResult)confetti();
 }
 $('stats').innerHTML=o?statsHTML():'';
 animateResult=false;
}

function statsHTML(){
 const R=S.rounds,N=n();
 const hits=S.players.map((_,i)=>R.filter(r=>r.b[i]===r.t[i]).length);
 const worst=S.players.map((_,i)=>{let m=-1,k=0;R.forEach((r,j)=>{const v=rp(r,i);if(v>m){m=v;k=j}});return [m,k]});
 const best=hits.indexOf(Math.max(...hits));
 const byM={};R.forEach(r=>{if(!r.mission)return;(byM[r.mission]=byM[r.mission]||[]).push(S.players.reduce((s,_,i)=>s+Math.max(0,rp(r,i)),0)/N)});
 let cruel=null,cv=-1;for(const [k,v] of Object.entries(byM)){const a=v.reduce((x,y)=>x+y,0)/v.length;if(a>cv){cv=a;cruel=k}}
 const cm=MM[cruel];
 return `<div class="stats"><h3>Estadísticas</h3>
 <div class="bigc">${CHECK}<div><b>Más certero: ${nm(best)}</b><br>Acertó ${hits[best]} de ${R.length} apuestas.</div></div>
 ${cm?`<div class="bigc" style="background:var(--ink);color:var(--bg)">${ICON[cm.id]}<div><b>Misión más cruel: ${esc(cm.n)}</b><br>${cv.toFixed(1).replace('.',',')} chilis por jugador de media.</div></div>`:''}
 ${S.players.map((_,i)=>`<div class="sc">${av(i)}<div><b>${nm(i)}</b><p>Acertó ${hits[i]} de ${R.length} · ${worst[i][0]>0?`peor ronda: la ${worst[i][1]+1}ª (+${worst[i][0]})`:'ni un chili en toda la partida'}</p><div class="bar"><i style="width:${R.length?hits[i]/R.length*100:0}%"></i></div></div></div>`).join('')}</div>`;
}

function renderEdit(){
 const c=S.cur,o=order(c),m=c.mission;
 let h=o.map(i=>`<div class="ed"><h3>${av(i)}${nm(i)}</h3><div class="erow"><span>Apuesta</span>${stp('b',i,c.b[i]??0,'Apuesta')}</div><div class="erow"><span>Bazas</span>${stp('t',i,c.t[i],'Bazas')}</div>${m==='malditos'?`<div class="erow"><span>Bazas malditas</span>${stp('cursed',i,c.cursed[i],'Malditas')}</div>`:''}<div class="erow"><span>Ajuste a mano</span>${stp('a',i,c.a[i],'Ajuste')}</div>${m==='pareja'?`<div class="erow" style="display:block"><span>Eligió a</span>${chips('pair',i,c.pair[i],i)}</div>`:''}</div>`).join('');
 if(m==='primera')h=`<div class="ed"><h3>Primera baza</h3>${chips('first',-1,c.first)}<h3 style="margin-top:10px">Última baza</h3>${chips('last',-1,c.last)}</div>`+h;
 const sum=c.t.reduce((a,b)=>a+b,0);
 $('edBody').innerHTML=(sum!==R_.tricks(c)?`<p class="bad" style="font-weight:800">Las bazas suman ${sum}, pero se jugaron ${R_.tricks(c)}.</p>`:'')+h;
}

function confetti(){
 if(RM)return;
 const box=$('confetti');box.innerHTML='';
 for(let k=0;k<46;k++)box.insertAdjacentHTML('beforeend',CHILI.replace('<svg',`<svg style="left:${Math.random()*100}%;animation-duration:${2.2+Math.random()*2}s;animation-delay:${Math.random()*1.2}s;--r:${(Math.random()*720-360)|0}deg;width:${18+Math.random()*22}px;height:auto"`));
 setTimeout(()=>box.innerHTML='',5000);
}

/* Un segundo toque en el botón de abajo caería en la pantalla siguiente: se saltaría el resultado
   o, al acabar la partida, empezaría la revancha y la borraría. */
let movedAt=0;
const tooSoon=()=>Date.now()-movedAt<(S.step==='result'?800:300);

function go(s,back){
 movedAt=Date.now();
 S.step=s;render();scrollTo({top:0});
 const e=$('stage');e.classList.remove('in','inb');e.offsetWidth;e.classList.add(back?'inb':'in');
}

function shareText(){
 const t=totals(),ord=S.players.map((_,i)=>i).sort((a,b)=>t[a]-t[b]);
 const head=over()?`🌶 Pili Pili · ¡Gana ${P(ord[0]).n}! (${S.rounds.length} rondas)`:`🌶 Pili Pili · tras ${S.rounds.length} ronda${S.rounds.length===1?'':'s'} (se acaba a ${S.limit})`;
 return [head,'',...ord.map((i,k)=>`${k+1}. ${P(i).n}: ${t[i]} ${'🌶'.repeat(Math.min(t[i],12))}`)].join('\n');
}
async function copyResult(){
 const txt=shareText();
 try{await navigator.clipboard.writeText(txt);toast('Copiado. Pégalo en WhatsApp')}
 catch(e){$('copyTxt').value=txt;$('copyDlg').showModal()}
}

/* Pantalla encendida */
let lock=null,wantLock=false;
async function setLock(on){
 wantLock=on;
 try{
  if(on){lock=await navigator.wakeLock.request('screen');lock.addEventListener('release',()=>{lock=null;wl()})}
  else if(lock){await lock.release();lock=null}
 }catch(e){wantLock=false;$('wlState').textContent='Este navegador no lo permite aquí. Puedes alargar el apagado en los ajustes del móvil.'}
 wl();
}
function wl(){$('wlBtn').setAttribute('aria-checked',!!lock);if(lock)$('wlState').textContent='Activado: el móvil no se apagará.'}
document.addEventListener('visibilitychange',()=>{if(wantLock&&!lock&&document.visibilityState==='visible')setLock(true)});
$('wlBtn').addEventListener('click',()=>setLock(!lock));

/* Navegación */
$('nextBtn').addEventListener('click',()=>{
 if(tooSoon())return;
 const st=S.step,c=S.cur;
 if(st==='names')go('table');
 else if(st==='table')go('limit');
 else if(st==='limit'){S.rounds=[];S.cur=blank();go('round');if(!lock&&'wakeLock' in navigator)setLock(true)}
 else if(st==='round')go('mission');
 else if(st==='mission'){c.b=c.b.map(v=>v>R_.tricks(c)?null:v);c.bt=c.b.findIndex(v=>v==null)<0?-1:order(c).findIndex(i=>c.b[i]==null);go('bet')}
 else if(st==='bet'){R_.fitLog(c);c.paired=c.mission!=='pareja'||!c.pair.some(p=>p==null)&&c.paired;go('play')}
 else if(st==='play')finishRound();
 else if(st==='result'){if(over())S.rounds=[];S.cur=blank();go('round')}
 else if(st==='edit'){S.rounds[S.rounds.length-1]=JSON.parse(JSON.stringify(c));animateResult=false;closeEdit();toast('Ronda corregida')}
});
$('backBtn').addEventListener('click',()=>{
 if(tooSoon())return;
 const st=S.step,prev={table:'names',limit:'table',mission:'round',bet:'mission'}[st];
 if(prev)go(prev,1);
 else if(st==='round')go(S.rounds.length?'result':'limit',1);
 else if(st==='play'){if(S.cur.log.length&&!confirmBack())return;go('bet',1)}
 else if(st==='result')openEdit();
 else if(st==='edit')closeEdit(1)
});
let backArmed=0;
function confirmBack(){if(Date.now()-backArmed<3000)return true;backArmed=Date.now();toast('Pulsa otra vez Atrás para volver a las apuestas');return false}
/* Corregir la última ronda. Si se abre desde el menú a mitad de otra, esa otra se guarda en
   S.pending (también si se recarga la página) y al terminar se sigue por donde iba. */
const MID=['round','mission','bet','play'];
function openEdit(){
 if(S.step==='edit')return;
 S.pending=MID.includes(S.step)?{step:S.step,cur:S.cur}:null;
 S.cur=JSON.parse(JSON.stringify(S.rounds[S.rounds.length-1]));go('edit');
}
function resume(){const p=S.pending;S.pending=null;if(p)S.cur=p.cur;return p&&!over()?p.step:'result'}
function closeEdit(back){go(resume(),back)}

$('addForm').addEventListener('submit',e=>{
 e.preventDefault();
 const x=$('newName').value.trim();
 if(!x)return;
 if(n()>=8){toast('Máximo 8 jugadores');return}
 const used=S.players.map(p=>p.c);
 S.players.push({n:x,c:COLORS.find(c=>!used.includes(c))||COLORS[n()%COLORS.length]});
 $('newName').value='';S.rounds=[];render();$('newName').focus();
});
$('plist').addEventListener('click',e=>{
 const d=e.target.closest('[data-del]'),m=e.target.closest('[data-mv]'),cl=e.target.closest('[data-col]');
 if(d)S.players.splice(+d.dataset.del,1);
 if(m){const i=+m.dataset.mv,j=i+ +m.dataset.d;[S.players[i],S.players[j]]=[S.players[j],S.players[i]]}
 if(cl){const p=S.players[+cl.dataset.col];p.c=COLORS[(COLORS.indexOf(p.c)+1)%COLORS.length]}
 if(d||m){S.rounds=[];S.cur=null;S.first=0}
 if(d||m||cl)render();
});
$('lims').addEventListener('click',e=>{const b=e.target.closest('[data-lim]');if(b){S.limit=+b.dataset.lim;render()}});

function nextUnset(){const c=S.cur,o=order(c);for(let k=1;k<=o.length;k++){const q=(c.bt+k)%o.length;if(c.b[o[q]]==null)return q}return -1}

document.querySelector('main').addEventListener('click',e=>{
 const el=e.target.closest('[data-ts],#timerBtn,[data-k],[data-mis],[data-seat],[data-dir],[data-pick],[data-pad],[data-bt],[data-win],#spinBtn,#chgStarter,#curseBtn,#undoTrick,#pairDone');
 if(!el)return;
 const c=S.cur,D=el.dataset;
 if(el.id==='spinBtn'){spin();return}
 if(el.id==='timerBtn'){runTimer();return}
 if(D.ts){c.timerSecs=Math.max(1,Math.min(10,timerSecs(c)+ +D.ts));render();return}
 if(el.id==='chgStarter'){$('rPick').classList.toggle('hide');return}
 if(el.id==='curseBtn'){c.curse=!c.curse}
 else if(el.id==='undoTrick'){undoTrick();return}
 else if(el.id==='pairDone'){c.paired=true}
 else if(D.win!=null){winTrick(+D.win);return}
 else if(D.k){const k=D.k,i=+D.i;let x=(c[k][i]??0)+ +D.d;if(k!=='a')x=Math.max(0,Math.min(x,R_.tricks(c)));c[k][i]=x}
 else if(D.mis!=null){c.mission=D.mis||null;render();setTimeout(()=>$('nextBtn').focus(),0);return}
 else if(D.seat!=null){S.first=+D.seat}
 else if(D.dir){S.dir=+D.dir}
 else if(D.bt!=null){c.bt=+D.bt}
 else if(D.pad!=null){c.b[order(c)[c.bt]]=+D.pad;c.bt=nextUnset()}
 else if(D.pick){const j=+D.j;if(D.pick==='pair')c.pair[+D.i]=j;else if(D.pick==='starter'){c.starter=j;$('rPick').classList.add('hide')}else c[D.pick]=c[D.pick]===j?null:j}
 render();
});

function spin(){
 const i=Math.floor(Math.random()*n());
 S.first=i;
 if(RM){render();toast(`Empieza ${P(i).n}`);return}
 needleTo(i,true);
 document.querySelectorAll('.seat').forEach(s=>s.classList.remove('on'));
 setTimeout(()=>{render();toast(`¡Empieza ${P(i).n}!`)},2650);
}
$('cM').addEventListener('click',()=>{S.cur.cards=Math.max(1,S.cur.cards-1);render()});
$('cP').addEventListener('click',()=>{S.cur.cards=Math.min(Math.floor(55/Math.max(1,n())),S.cur.cards+1);render()});
$('copyBtn').addEventListener('click',copyResult);
$('copyClose').addEventListener('click',()=>$('copyDlg').close());

const menu=$('menu');
function hist(){
 const t=totals(),has=S.rounds.length>0;
 $('histWrap').classList.toggle('hide',!has);
 if(has)$('hist').innerHTML=`<table class="hist"><thead><tr><th>Ronda</th>${S.players.map((_,i)=>`<th>${av(i)}</th>`).join('')}</tr></thead><tbody>${S.rounds.map((r,k)=>`<tr><td>${k+1}${r.mission?' · '+esc(MM[r.mission].n):''}</td>${S.players.map((_,i)=>{const x=rp(r,i);return `<td>${x>0?'+'+x:x}</td>`}).join('')}</tr>`).join('')}</tbody><tfoot><tr><td>Total</td>${t.map(x=>`<td>${x}</td>`).join('')}</tr></tfoot></table>`;
 for(const id of ['mEdit','mCopy','mUndo','mAgain'])$(id).classList.toggle('hide',!has);
}
$('menuBtn').addEventListener('click',()=>{hist();wl();menu.showModal()});
$('mClose').addEventListener('click',()=>menu.close());
$('mEdit').addEventListener('click',()=>{menu.close();openEdit()});
$('mCopy').addEventListener('click',()=>{menu.close();copyResult()});
$('mUndo').addEventListener('click',()=>{
 menu.close();
 const k=S.rounds.length;S.rounds.pop();
 const st=S.step==='edit'?resume():S.step;
 if(MID.includes(st)&&st!=='round')go(st,1); // la ronda que se está jugando no se pierde
 else{S.cur=blank();go(S.rounds.length?'result':'round',1)}
 toast(`Ronda ${k} borrada`);
});
$('mAgain').addEventListener('click',()=>{S.rounds=[];S.pending=null;S.cur=blank();menu.close();go('round')});
$('mReset').addEventListener('click',()=>{S.rounds=[];S.pending=null;S.cur=null;menu.close();go('names',1)});

function start(d){
 S=d&&Array.isArray(d.players)?d:null;
 let restored=false;
 if(!S){S=STORE.load();restored=!!S}
 if(!S||!Array.isArray(S.players)||!STEPS[S.step]){
  S=fresh();
  for(const k of ['pilipili-v4','pilipili-v3','pilipili-v2']){try{const old=JSON.parse(localStorage.getItem(k));if(old&&Array.isArray(old.players)&&old.players.length){S.players=old.players.map((p,i)=>typeof p==='string'?{n:p,c:COLORS[i%COLORS.length]}:p);S.limit=old.limit||7;break}}catch(e){}}
 }
 if(ROUND.includes(S.step)&&S.step!=='result'&&(!S.cur||S.cur.b.length!==n()))S.cur=blank();
 if(['result','edit'].includes(S.step)&&!S.rounds.length)S.step=n()>=2?'limit':'names';
 if(S.step==='edit')S.step=resume();
 render();
 if(restored&&(S.rounds.length||!SETUP.includes(S.step)))toast(`Partida recuperada · ${STEPS[S.step].lbl.toLowerCase()}`);
}
start();
}
