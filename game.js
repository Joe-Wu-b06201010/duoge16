// Host-authoritative game. The host's page runs the rules and the computer seats; every page draws from the same public state.
// Transport: MQTT over WebSocket through public brokers, each message AES-GCM encrypted with a key that exists only in the invite link.
(()=>{
const $=i=>document.getElementById(i),face=c=>c===S?'★':c,pause=ms=>new Promise(r=>setTimeout(r,ms));
const esc=s=>String(s).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const LS={get(k){try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}},del(k){try{localStorage.removeItem(k)}catch(e){}}};
const hex=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),b=>b.toString(16).padStart(2,'0')).join('');
const cid=LS.get('dg-cid')||hex(8);LS.set('dg-cid',cid);
const clean=s=>String(s||'').replace(/^[#\s]+/,'').replace(/\s+/g,' ').trim().slice(0,8);
const BROKERS=window.BROKERS||['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt','wss://test.mosquitto.org:8081/mqtt'];
const MS=350;
let want=null,role='',st=null,H=null,net=null,sel=null,sent=null,lastState=0,note='',seen=0;
// role: 'solo' | 'host' | 'guest'. st: the public state every page draws. H: the host's private side.

/* ---------- network ---------- */
async function open(code,onMsg){
  const raw=new Uint8Array(code.match(/../g).map(x=>parseInt(x,16)));
  const key=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt']);
  const id=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)),b=>b.toString(16).padStart(2,'0')).join('').slice(0,24);
  const base='duoge16/'+id,subs=[base+'/s',base+'/c'];
  const cs=BROKERS.map(u=>{const c=mqtt.connect(u,{clientId:'dg'+hex(8),clean:true,reconnectPeriod:2000,connectTimeout:8000,keepalive:30});
    c.on('connect',()=>{c.subscribe(subs);draw()});c.on('close',()=>draw());c.on('error',()=>{});
    c.on('message',async(t,p)=>{if(!p.length)return;try{const b=new Uint8Array(p),d=await crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(0,12)},key,b.slice(12));onMsg(t.endsWith('/s')?'s':'c',JSON.parse(new TextDecoder().decode(d)))}catch(e){}});return c});
  return{up:()=>cs.some(c=>c.connected),
    async send(ch,o){const iv=crypto.getRandomValues(new Uint8Array(12)),e=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(JSON.stringify(o)))),b=new Uint8Array(12+e.length);b.set(iv);b.set(e,12);
      for(const c of cs)if(c.connected)c.publish(base+'/'+ch,b,{retain:ch==='s'})},
    close(wipe){for(const c of cs){if(wipe&&c.connected)c.publish(base+'/s','',{retain:true});c.end()}}}}

/* ---------- host: rules, computer seats ---------- */
const push=()=>{if(role==='host'&&net){st.v=Date.now();st.chat=Social.log();net.send('s',st)}draw()};
// save(true) marks the start of a phase; anything saved during it keeps that starting point plus the choices made since.
const save=mark=>{if(mark){H.snap=JSON.stringify(st.G);H.tape=[]}store()};
const store=()=>{const G=st.phase==='play'&&H.snap?JSON.parse(H.snap):st.G;if(role==='solo')LS.set('dg-solo',{tape:H.tape,foe:st.foe,phase:st.phase,wins:st.wins,G,seats:st.seats,lv:st.lv});if(role==='host')LS.set('dg-host',{tape:H.tape,code:H.code,players:H.players,phase:st.phase,G,seats:st.seats,lv:st.lv,bots:st.bots,ana:st.ana,rank:st.rank,lim:st.lim,wins:st.wins})};
const top=()=>st.lv===2&&st.G.n===2;
// None of these receive a hidden pick: G holds only the board and the remaining chips.
// Computer seats plan on the basis that anyone who surrendered has only a 0 left.
const view=()=>st.G.quit&&st.G.quit.length?{...st.G,racks:st.G.racks.map((r,p)=>gaveUp(p)?[0]:r)}:st.G;
const foe=()=>role==='solo'&&st.foe!=null?Bots[st.foe]:null;
const bidOf=(p,act)=>foe()?foe().bid(st.G,p,act):top()?Brain.bid(view(),p,MS):aiBid(view(),p,act,Math.min(st.lv,1));
const starOf=(p,act,v)=>foe()?foe().star(st.G,p,act,v):top()?Brain.star(view(),p,v[1-p],MS):aiStar(view(),p,act,v,Math.min(st.lv,1));
const spotOf=p=>foe()?foe().spot(st.G,p):top()?Brain.spot(view(),p,MS):aiSpot(view(),p,Math.min(st.lv,1));
const gaveUp=p=>!!(st&&st.G&&st.G.quit&&st.G.quit.includes(p));
// Someone who has surrendered stays in the round and always plays 0; if the flag is still theirs to place, it goes to a random space.
const fold=p=>{if(H.submit&&st.ask&&st.ask.need.includes(p)&&!st.ask.done.includes(p))H.submit(p,st.ask.id,st.ask.mode==='place'?empties()[rnd(empties().length)]:0)};
function surrender(p){const G=st.G;if(st.phase!=='play'||p<0||gaveUp(p))return;(G.quit=G.quit||[]).push(p);
  const left=st.seats.filter((_,q)=>!gaveUp(q));if(left.length<2||left.every(s=>s.bot)){H.tok++;H.submit=H.bot=null;st.ask=null;finish()}else{if(H.snap){const o=JSON.parse(H.snap);o.quit=G.quit;H.snap=JSON.stringify(o)}fold(p);save();push()}}
const empties=()=>st.G.own.flatMap((o,i)=>o===-2?[i]:[]);
function legal(seat,x){const m=st.ask.mode;return m==='place'?st.G.own[x]===-2:st.G.racks[seat].includes(x)&&!(m==='star'&&x===S)}
// Ask seats for a hidden choice; resolves once every one of them has locked in.
function collect(mode,seats,bot,extra){
  const old=H.replay&&H.replay.shift();if(old&&old.mode===mode&&seats.every(p=>p in old.got)){H.tape.push(old);store();return Promise.resolve(old.got)}H.replay=null;
  st.ask={id:hex(4),mode,need:seats,done:[],...extra};
  if(role==='host'&&st.lim){const id=st.ask.id;setTimeout(()=>{if(!st||!st.ask||st.ask.id!==id)return;for(const p of seats)if(H&&H.bot&&st.ask&&st.ask.id===id&&!st.ask.done.includes(p))H.bot(p)},st.lim*1000+1500)}
  return new Promise(res=>{const got={};
    H.submit=(seat,id,x)=>{if(!st.ask||id!==st.ask.id||!seats.includes(seat)||seat in got||!legal(seat,x))return;got[seat]=x;st.ask.done.push(seat);if(st.ask.done.length===seats.length){H.submit=null;H.bot=null;st.ask=null;(H.tape=H.tape||[]).push({mode,got});store();res(got)}push()};
    H.bot=seat=>{if(st.ask&&seats.includes(seat)&&!(seat in got))H.submit(seat,st.ask.id,bot(seat))};
    push();
    (async()=>{const id=st.ask.id;for(const p of seats)if(st.seats[p].bot||gaveUp(p)){await pause(mode==='place'?500:30);if(!st||!st.ask||st.ask.id!==id)return;if(gaveUp(p))fold(p);else H.bot(p)}})()})}
// Put the cards on show and give every page time to turn them over before anything else changes.
async function reveal(seats,v,final){const open=flipGroups(seats,v);st.show={id:hex(4),open};push();await pause(flipTime(open.length,final))}
async function battle(t){
  const G=st.G;let act=G.racks.map((_,p)=>p);const steps=[];
  for(;;){
    // Computer seats lock in without ever being passed anyone else's pick.
    const v=await collect('pick',act,p=>bidOf(p,act),{tie:steps.length>0});if(t!==H.tok)return;
    const star={},stars=act.filter(p=>v[p]===S);
    if(stars.length){G.last=[...steps,act.map(p=>({p,c:v[p]}))];await reveal(act,v,false);if(t!==H.tok)return;st.show=null;for(const p of stars)spend(G,p,S);
      const r=await collect('star',stars,p=>starOf(p,act,v));if(t!==H.tok)return;
      for(const p of stars){star[p]=true;v[p]=r[p]}}
    const w=winners(act,v),row=act.map(p=>({p,c:v[p],star:star[p],w:w.includes(p)}));
    row.push({gk:act.some(p=>v[p]===1)&&act.some(p=>v[p]===10),k:w.length>1?'tie':w.length?'win':'zero',q:w[0]});
    steps.push(row);G.last=steps.slice();await reveal(stars.length?stars:act,v,true);if(t!==H.tok)return;st.show=null;
    for(const p of act)spend(G,p,v[p]);banter(row,w);
    if(w.length>1){act=w;continue}
    G.log.push({r:G.round,s:G.target,by:G.chooser,b:steps.map(x=>x.filter(e=>'c'in e).map(e=>[e.p,e.c,e.star?1:0]))});
    claim(G,w.length?w[0]:-1,w.length?v[w[0]]:0);G.round++;G.phase='place';return}}
async function run(){
  const t=++H.tok;st.show=null;let again=H.replay;H.replay=null;H.submit=H.bot=null;st.ask=null;st.phase='play';const G=st.G;
  while(G.round<=16){save(true);if(again){H.replay=again;again=null}
    if(G.phase==='bid')await battle(t);
    else{const e=empties();let s=e[0];if(e.length>1)s=(await collect('place',[G.chooser],spotOf))[G.chooser];if(t!==H.tok)return;G.target=s;G.phase='bid'}
    if(t!==H.tok)return}
  finish()}
// Places among the people in the room, computers left out. Nobody is 1 when a computer won.
function rows(G){const val=G.racks.map((r,p)=>(gaveUp(p)?-1e9:0)+score(G).tot[p]*1e6+r.length*1e3+G.val.reduce((s,v,i)=>s+(G.own[i]===p?v:0),0)),top=Math.max(...val),tot=score(G).tot;
  return st.seats.flatMap((s,p)=>s.cid||st.foe!=null?[[s.cid||role==='host'?s.name:p?'#'+st.foe:myName(),1+val.filter((v,q)=>v>val[p]).length,tot[p]]]:[])}
function finish(){st.delta=st.G.rk&&(role==='host'||foe())?Board.add(st.G.id,rows(st.G)):null;st.show=null;st.phase='end';st.ready=[];const c=champs(st.G);st.wins=st.wins||{};if(c.length===1){const n=st.seats[c[0]].name;st.wins[n]=(st.wins[n]||0)+1}save();push()}
// Computer players sometimes react to what just happened.
function banter(row,w){const v=row[row.length-1];for(let p=0;p<st.seats.length;p++){if(!st.seats[p].bot||Math.random()>.3)continue;const e=row.find(e=>e.p===p);if(!e)continue;const won=w.length===1&&w[0]===p;const x=v.gk?(won?8:5):won&&e.c<=4?0:won&&e.c>=9?2:!won&&e.c>=8?5:!won&&e.c===0&&v.k==='win'?1:-1;if(x<0)continue;const m=Social.bot(p,st.seats[p].name,x);setTimeout(()=>{if(!st)return;Social.hear(m);if(role==='host'&&net)net.send('c',m)},500);return}}
function deal(){st.ready=[];st.delta=null;st.G=fresh(st.seats.length);st.G.id=hex(4);if(role==='host'){st.G.rk=st.rank&&!st.ana&&players().length>1?1:0;if(st.G.rk)Board.wake()}else if(foe())st.G.rk=1;sel=null;run()}

/* ---------- host: room ---------- */
const seatsFrom=()=>{const s=H.players.slice(0,4).map(p=>({name:p.name,cid:p.cid,bot:false,on:true}));for(let k=0;k<st.bots&&s.length<4;k++)s.push({name:'電腦'+'甲乙丙'[k],bot:true,on:true});return s};
const lobby=()=>{H.tok++;H.submit=H.bot=null;st.phase='lobby';st.G=null;st.ask=null;st.show=null;const now=Date.now();H.players=H.players.filter(p=>p.cid===cid||now-p.at<15000);roster();save();push()};
function roster(){st.bots=Math.max(0,Math.min(st.bots,4-H.players.length));if(st.phase==='lobby')st.seats=seatsFrom();if(st.lv===2&&H.players.length+st.bots>2)st.lv=1}
const players=()=>st.seats.filter(s=>s.cid&&!s.bot);
function ready(c){if(st.phase!=='end'||!players().some(s=>s.cid===c))return;st.ready=st.ready||[];if(!st.ready.includes(c))st.ready.push(c);allReady()||push()}
function allReady(){if(role==='host'&&st.phase==='end'&&players().every(s=>s.on&&(st.ready||[]).includes(s.cid))){deal();return true}return false}
function hostHear(ch,m){
  if(ch!=='c'||!m||typeof m.cid!=='string'||m.cid===cid||m.cid==='bot')return;
  let p=H.players.find(p=>p.cid===m.cid);const now=Date.now(),name=clean(m.name)||'朋友';
  if(m.t==='bye'){if(p){p.at=0;if(st.phase==='lobby'){H.players=H.players.filter(q=>q!==p);roster();save();push()}else tick()}return}
  if(!p){if(H.players.length>=12)return;let nm=name,k=2;while(H.players.some(q=>q.name===nm))nm=name.slice(0,7)+k++;p={cid:m.cid,name:nm,at:now};H.players.push(p);roster();save();push()}
  p.at=now;const s=st.seats.findIndex(s=>s.cid===m.cid);
  if(s>=0&&(!st.seats[s].on||st.seats[s].bot)){st.seats[s].on=true;st.seats[s].bot=false;push()}
  if(m.t==='quit'&&s>=0&&st.G&&m.id===st.G.id)surrender(s);
  if(m.t==='ready'&&st.G&&m.id===st.G.id)ready(m.cid);
  if(m.t==='chat'&&Social.hear(m)&&m.k==='say')push();
  if(m.t==='ans'&&s>=0&&H.submit)H.submit(s,m.id,m.x)}
function tick(){ // notice who has gone quiet
  if(role==='host'&&net&&allReady())return;
  if(role!=='host')return;const now=Date.now();let ch=false;
  for(const s of st.seats)if(s.cid&&s.cid!==cid&&!s.bot){const p=H.players.find(p=>p.cid===s.cid),on=!!p&&now-p.at<13000;if(on!==s.on){s.on=on;ch=true}}
  if(st.phase==='lobby'){const n=H.players.length;H.players=H.players.filter(p=>p.cid===cid||now-p.at<20000);if(H.players.length!==n){roster();ch=true}}
  if(ch||now-(st.v||0)>4500)push()}
async function host(code,old){
  role='host';H={code,tok:0,players:old?old.players.map(p=>({...p,at:Date.now()})):[{cid,name:myName(),at:Date.now()}]};
  st={v:0,phase:'lobby',bots:old&&old.bots||0,ana:!!(old&&old.ana),rank:!old||old.rank!==false,delta:null,lim:old&&old.lim||0,wins:old&&old.wins||{},chat:[],lv:old?old.lv:1,seats:[],ask:null,G:null,host:cid};
  if(old&&old.G){st.G=old.G;st.seats=old.seats;st.phase=old.phase;H.replay=old.tape;H.tape=old.tape}else roster();
  history.replaceState(null,'','#'+code);draw();
  net=await open(code,hostHear);save();
  if(st.phase==='play')run();else push()}
/* ---------- guest ---------- */
async function guest(code){role='guest';st=null;note='';draw();
  net=await open(code,(ch,m)=>{if(ch==='c'&&m&&m.t==='chat')return Social.hear(m);if(ch!=='s'||!m||!(m.v>seen))return;seen=m.v;lastState=Date.now();if(sent&&(!m.ask||m.ask.id!==sent.id))sent=null;if(st&&st.ask&&(!m.ask||m.ask.id!==st.ask.id))sel=null;st=m;if(want&&(!m.G||m.G.id!==want.id||(want.t==='quit'?m.phase!=='play'||(m.G.quit||[]).includes(seat()):m.phase!=='end'||(m.ready||[]).includes(cid))))want=null;Social.history(m.chat);draw()});
  lastState=Date.now()}
let hiAt=0;
setInterval(()=>{if(role==='host')tick();
  if(role==='guest'&&net){const now=Date.now();if(want)net.send('c',want);if(sent)net.send('c',sent);else if(now-hiAt>3500){hiAt=now;net.send('c',{t:'hi',cid,name:myName()})}if(now-lastState>13000)draw()}},1500);
addEventListener('pagehide',()=>{});

/* ---------- drawing ---------- */
const myName=()=>clean(LS.get('dg-name'))||'玩家';
const seat=()=>role==='solo'?0:st&&st.seats?st.seats.findIndex(s=>s.cid===cid):-1;
const nm=p=>p===seat()?'你':st.seats[p].name;
const myAsk=()=>{const a=st&&st.ask,m=seat();return a&&m>=0&&a.need.includes(m)&&!a.done.includes(m)&&!(sent&&sent.id===a.id)?a:null};
const XY=i=>{const a=i>>2,b=i&3;return[186+(a-b)*43,36+(a+b)*54.5]};
let ckId='',ckAt=0;
function clock(){const a=st&&st.ask;if(!a||!st.lim)return'';if(a.id!==ckId){ckId=a.id;ckAt=Date.now()}return`（${Math.max(0,Math.ceil(st.lim-(Date.now()-ckAt)/1000))} 秒）`}
setInterval(()=>{if(st&&st.ask&&st.lim&&!$('game').hidden)$('msg').textContent=says()+clock()},500);
function says(){
  if(role==='guest'&&Date.now()-lastState>13000)return'跟房主斷線了，等他回來會自動接上';
  if(role==='host'&&net&&!net.up())return'連線中斷，重新連線中…';
  const G=st.G,a=st.ask,mine=myAsk();
  if(st.phase==='end'){const c=champs(G),q=(G.quit||[]);if(q.length&&G.round<=16&&c.length===1)return q.map(nm).join('、')+' 投降，'+(c[0]===seat()?'你贏了！':nm(c[0])+' 獲勝');return c.length>1?c.map(nm).join('、')+' 並列獲勝':c[0]===seat()?'你贏了！':nm(c[0])+' 獲勝'}
  if(mine)return mine.mode==='pick'?(mine.tie?'平手加賽，再出一枚':`第 ${G.round} 回合，爭 ${PT[ROW[G.target]]} 分排`):mine.mode==='star'?'看過大家的數字，選一枚換上':'換你插旗，點棋盤選下一格';
  if(st.show)return`第 ${G.round} 回合開牌`;
  if(!a)return'下一步…';const w=a.need.filter(p=>!a.done.includes(p)&&p!==seat()).map(nm).join('、');
  return(sent||a.done.includes(seat())?'已蓋牌，':'')+(w?`等 ${w} ${a.mode==='place'?'選格':a.mode==='star'?'換 ★':'出牌'}`:'等待中…')}
function draw(){
  const v=!role?(location.hash.length>20?'join':'home'):role==='guest'&&!st?'wait':st.phase==='lobby'?'lobby':'game';
  for(const k of['home','join','wait','lobby','game'])$(k).hidden=k!==v;
  $('out').hidden=!role;$('rules').hidden=v==='wait';
  if(v==='home'){const o=LS.get('dg-solo'),r=o&&o.foe!=null&&o.phase==='play';$('resume').hidden=!o||o.phase==='end';$('resume').textContent=r?`繼續跟${Bots[o.foe].n}的排位局`:'繼續上次的練習局';$('open').hidden=!r||!o.G.log.length&&!(o.tape||[]).some(t=>t.mode==='pick')}
  if(v==='wait')$('wmsg').textContent=net&&lastState&&Date.now()-lastState>12000?'還沒找到房主。請他把遊戲頁面打開，這裡會自動接上。':'連線中…';
  if(v==='lobby')drawLobby();if(v==='game')drawGame();
  $('anl').hidden=v!=='game'||!st.ana||st.phase!=='play';if(v==='game')Coach.update({st,seat:seat(),ask:myAsk(),sel,on:!!st.ana&&$('an').checked,name:nm});
  const a=v==='game'?myAsk():null,G=v==='game'?st.G:null,over=!!G&&st.phase==='end',last=G&&G.last?G.last[G.last.length-1]:null;
  Social.watch({hold:!!(G&&st.show),view:v,solo:role==='solo',ask:a?a.id:'',key:G?[G.log.length,G.last?G.last.length:0,over].join():'',over,won:over&&champs(G)[0]===seat()&&champs(G).length===1,last:last?last.find(e=>'k'in e):null})}
function drawLobby(){
  const h=role==='host',m=seat();
  $('ls').innerHTML=st.seats.map((s,p)=>`<li style="background:var(--p${p})">${esc(s.name)}${s.cid===cid?'（你）':''}${s.cid===st.host?'　房主':''}${s.bot?'':''}</li>`).join('')+(st.seats.length<4?`<li class="free">${st.seats.length<2?'等朋友加入…':'還可以再加入 '+(4-st.seats.length)+' 人'}</li>`:'');
  $('inv').hidden=!h;$('hc').hidden=!h;
  $('lmsg').textContent=h?(net&&net.up()?(st.seats.filter(s=>!s.bot).length<2?'把連結傳給朋友，他們點開就會出現在這裡。':'到齊就可以開始。'):'連線中…'):m<0?'位子滿了，先觀戰。':'已加入，等房主開始。';
  if(h){$('url').value=location.href;$('n').value=st.bots;for(const o of $('n').options)o.disabled=+o.value>4-H.players.length;$('lw').hidden=!st.bots;$('l').value=st.lv;$('li').value=st.lim;$('la').value=st.ana?1:0;$('lr').value=st.rank&&!st.ana?1:0;$('lr').disabled=st.ana;$('l').options[2].disabled=st.seats.length>2;$('go').disabled=st.seats.length<2;$('go').textContent=st.seats.length<2?'等朋友加入':`開始（${st.seats.length} 人${st.bots?'，含電腦 '+st.bots:''}）`}}
function drawGame(){
  const G=st.G,me=seat(),over=st.phase==='end',sc=score(G),as=$('as').checked,mine=myAsk(),a=st.ask,placing=mine&&mine.mode==='place';
  $('ps').innerHTML=G.racks.map((r,p)=>{const s=st.seats[p],tag=gaveUp(p)?'已投降':!s.on&&!s.bot?'離線':'';return`<div class="p" style="background:var(--p${p})"><span class="nm">${esc(nm(p))}</span><b>${sc.tot[p]} 分</b><small>${as&&p!==me?'剩 '+r.map(face).join(' '):'剩 '+r.length+' 枚'}</small>${tag?`<small>${tag}</small>`:''}</div>`}).join('');
  let h='<path d="M186 -14L400 199.500L186 413L-28 199.500Z" fill="var(--board)"/>';
  for(let i=0;i<16;i++)for(const j of NB[i])if(j>i){const[x,y]=XY(i),[c,d]=XY(j),same=G.own[i]>=0&&G.own[i]===G.own[j];h+=`<line x1="${x}" y1="${y}" x2="${c}" y2="${d}" stroke="${same?`var(--p${G.own[i]})`:'#c9976a'}" stroke-width="${same?9:3}"/>`}
  for(let i=0;i<16;i++){const[x,y]=XY(i),o=G.own[i],go=placing&&o===-2,t=!over&&G.phase==='bid'&&i===G.target;
    h+=`<g ${go?`class="go" tabindex="0" role="button" data-i="${i}" aria-label="第 ${ROW[i]+1} 排，${PT[ROW[i]]} 分"`:''}><circle class="s" cx="${x}" cy="${y}" r="25" fill="${o>=0?`var(--p${o})`:o===-1?'var(--n)':t?'var(--hot)':'#fff3e2'}" stroke="${t?'var(--dark)':'#c9976a'}" stroke-width="${o>-2?0:t?4:2}"/>`;
    if(o>=0)h+=`<text x="${x}" y="${y}" fill="#fff" font-size="20">${+G.val[i]}</text>`;
    if(o===-1)h+=`<text x="${x}" y="${y}" fill="#fff" font-size="15">中立</text>`;
    if(t)h+=`<path d="M${x-6} ${y+15}V${y-16}L${x+13} ${y-8}L${x-6} ${y}" fill="#d63a22" stroke="var(--dark)" stroke-width="3" stroke-linejoin="round"/>`;
    h+='</g>'}
  PT.forEach((p,r)=>{const w=sc.rw[r],y=36+r*54.5;h+=`<circle cx="380" cy="${y}" r="17" fill="${w>=0?`var(--p${w})`:'var(--deep)'}"/><text x="380" y="${y}" fill="#fff" font-size="17">${p}</text>`});
  $('bd').innerHTML=h;$('msg').textContent=says()+clock();
  Table.draw({st,seat:me,name:nm,sent:!!sent,peek:my.G===G.id&&my.r===G.round?my.x:null,live:()=>!$('game').hidden&&!!st&&!!st.G});
  const pick=mine&&mine.mode!=='place';if(!pick)sel=null;
  $('rk').hidden=$('ok').hidden=me<0||over||gaveUp(me);$('gu').hidden=me<0||over||gaveUp(me)||!!(want&&want.t==='quit');$('rk').className=pick?'':'off';
  if(me>=0)$('rk').innerHTML=[0,1,2,3,4,5,6,7,8,9,10,S].map(c=>{const has=G.racks[me].includes(c),u=has&&pick&&!(mine.mode==='star'&&c===S);return`<button data-c="${c}" style="--me:var(--p${me})" class="${has?'':'x'}${sel===c?' on':''}" ${u?'':'disabled'} aria-pressed="${sel===c}" aria-label="${c===S?'星':c}${has?'':' 已用掉'}">${face(c)}</button>`}).join('');
  $('ok').disabled=!(pick&&sel!==null);
  const off=role==='host'?st.seats.flatMap((s,p)=>!s.on&&!s.bot?[p]:[]):[];
  $('sub').hidden=!off.length||over;$('sub').innerHTML=off.map(p=>`<button data-p="${p}">${esc(nm(p))} 離線了，先讓電腦代打</button>`).join('');
  $('end').hidden=!over;
  if(over){const P=players(),rd=st.ready||[],mine=rd.includes(cid)||!!(want&&want.t==='ready'),off=P.filter(s=>!s.on).map(s=>s.name),wait=P.filter(s=>s.on&&!rd.includes(s.cid)&&s.cid!==cid).map(s=>s.name),ek=JSON.stringify([sc.tot,st.wins,G.id,rd,mine,off,G.quit,st.delta]);
    const note=role==='solo'?'':off.length?`${off.join('、')} 離線了，${role==='host'?'可以回房間重新開始。':'等他回來，或等房主重開。'}`:mine?`你準備好了，等 ${wait.join('、')||'開始'}`:rd.length?`${P.filter(s=>rd.includes(s.cid)).map(s=>s.name).join('、')} 想再來一局`:'所有人都按「再來一局」就會開始。';
    const R=(n,a)=>`<tr><td>${n}</td>${a.map(x=>`<td>${x}</td>`).join('')}</tr>`;
    if($('end').dataset.k!==ek){$('end').dataset.k=ek;
    $('end').innerHTML=`<table><tr><th></th>${G.racks.map((_,p)=>`<th>${esc(nm(p))}</th>`).join('')}</tr>${R('橫排',sc.rows)+R('相連',sc.grp)+R('總分',sc.tot)+(Object.keys(st.wins||{}).length?R('勝場',st.seats.map(s=>+(st.wins[s.name]||0))):'')+(Array.isArray(st.delta)?R('積分',st.seats.map(s=>{const d=(s.cid||role==='solo'&&!s.bot)&&st.delta.find(d=>d[0]===(role==='solo'?myName():s.name).toLowerCase());return d?(d[1]>0?'+':'')+ +d[1]:''})):'')}</table>${st.foe!=null&&st.foe<Bots.length-1&&champs(G).join()==='0'?`<button id="nextb">挑戰下一個：${Bots[st.foe+1].e}${Bots[st.foe+1].n} ${Bots[st.foe+1].elo}</button>`:''}${Array.isArray(st.delta)?'<button id="tolb">看排行榜</button>':''}${note?`<p id="rn">${esc(note)}</p>`:''}${me<0&&role!=='solo'?'':`<button id="again" ${mine?'disabled':''}>${mine?'已準備':'再來一局'}</button>`}${role==='host'?'<button id="tolobby">回房間（換人、改設定）</button>':''}${G.log.length?'<button id="rvb">復盤分析</button><div id="rv"></div>':''}<button id="cp">複製棋譜</button><textarea id="rec" aria-label="棋譜" readonly hidden></textarea>`;if(Coach.shown())setTimeout(Coach.draw)}}
  else $('end').dataset.k=''}
const record=()=>{const G=st.G;return['奪格十六 棋譜',`${G.n} 人，總分 ${score(G).tot.map((x,p)=>nm(p)+' '+x).join('、')}`,
  ...G.log.map(x=>`R${x.r} 格${x.s} 選格:${x.by<0?'-':nm(x.by)} | ${x.b.map(b=>b.map(([p,c,t])=>nm(p)+' '+(t?'★':'')+c).join('、')).join(' 加賽 ')}`),
  '終盤 '+G.own.map((o,i)=>`${i}:${o<0?'中立':nm(o)+' '+G.val[i]}`).join('、'),...(G.quit?['投降 '+G.quit.map(nm).join('、')]:[]),'剩牌 '+G.racks.map((r,p)=>nm(p)+'['+r.map(face).join(',')+']').join(' ')].join('\n')};
async function copy(text,btn,box,ok){try{await navigator.clipboard.writeText(text);btn.textContent=ok}catch(e){box.hidden=false;box.value=text;box.focus();box.select();btn.textContent='請手動複製'}}

/* ---------- controls ---------- */
let my={};
function answer(x){const a=myAsk();if(!a)return;sel=null;if(a.mode!=='place')my={G:st.G.id,r:st.G.round,x};
  if(role==='guest'){sent={t:'ans',cid,name:myName(),id:a.id,x};net.send('c',sent);draw()}
  else if(H.submit)H.submit(seat(),a.id,x)}
$('rk').onclick=e=>{const b=e.target.closest('button');if(!b||b.disabled)return;sel=+b.dataset.c;draw();$('rk').querySelector(`[data-c="${sel}"]`).focus({preventScroll:true})};
$('ok').onclick=()=>{if(sel!==null)answer(sel)};
const spot=e=>{const g=e.target.closest('.go');if(g)answer(+g.dataset.i)};
$('bd').onclick=spot;$('bd').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();spot(e)}};
$('as').checked=!!LS.get('dg-as');$('as').onchange=()=>{LS.set('dg-as',$('as').checked);draw()};
$('sub').onclick=e=>{const b=e.target.closest('button');if(!b)return;const p=+b.dataset.p;st.seats[p].bot=true;if(H.bot&&st.ask&&st.ask.need.includes(p)&&!st.ask.done.includes(p))H.bot(p);else push()};
$('end').onclick=e=>{const i=e.target.id;if(i==='again'){if(role==='solo')deal();else if(role==='host')ready(cid);else{want={t:'ready',cid,name:myName(),id:st.G.id};net.send('c',want);draw()}}if(i==='nextb'&&st.foe+1<=Board.level())return solo(null,st.foe+1);if(i==='tolb')Board.open();if(i==='tolobby')lobby();if(i==='rvb'){e.target.hidden=true;Coach.review()}if(i==='cp')copy(record(),e.target,$('rec'),'已複製')};
for(const i of['name','name2']){$(i).value=clean(LS.get('dg-name'))||'';$(i).oninput=()=>{LS.set('dg-name',$(i).value);$('need').hidden=true;Board.redraw()}}
$('create').onclick=()=>{LS.del('dg-host');host(hex(16))};
$('join1').onclick=()=>guest(location.hash.slice(1));
// Walking away from a ranked game against the computer and starting another counts as a loss.
function forfeit(old){const o=LS.get('dg-solo');if(old||!o||o.foe==null||o.phase!=='play'||!o.G||!o.G.rk||!o.G.log.length&&!(o.tape||[]).some(t=>t.mode==='pick'))return;const t=score(o.G).tot;Board.add(o.G.id,[[myName(),2,t[0]],['#'+o.foe,1,t[1]]]);LS.del('dg-solo')}
const solo=(old,bot)=>{forfeit(old);role='solo';H={tok:0,tape:[],replay:old&&old.tape||null};const n=+$('sn').value;st=old?{foe:old.foe,ana:old.foe==null,wins:old.wins||{},phase:old.phase||(old.G.round>16?'end':'play'),lv:old.lv,seats:old.seats,G:old.G,ask:null}:bot!=null?{foe:bot,ana:false,wins:{},phase:'play',lv:1,ask:null,G:null,seats:[{name:'你',bot:false,on:true},{name:Bots[bot].e+Bots[bot].n,bot:true,on:true}]}:{ana:true,wins:{},phase:'play',lv:+$('sl').value,ask:null,G:null,seats:Array.from({length:n},(_,p)=>p?{name:'電腦'+'甲乙丙'[p-1],bot:true,on:true}:{name:'你',bot:false,on:true})};if(!old)deal();else if(st.phase==='play')run();else draw()};
$('solo').onclick=()=>solo();
$('bots').onclick=e=>{const b=e.target.closest('button');if(!b||b.disabled)return;if(!clean(LS.get('dg-name'))){$('need').hidden=false;$('name').focus();$('name').scrollIntoView({block:'center'});return}if(+b.dataset.b<=Board.level())solo(null,+b.dataset.b)};$('resume').onclick=()=>solo(LS.get('dg-solo'));
$('sl').onchange=()=>{if($('sl').value==='2')$('sn').value='2'};$('sn').onchange=()=>{if($('sn').value!=='2'&&$('sl').value==='2')$('sl').value='1'};
$('n').onchange=()=>{st.bots=+$('n').value;roster();save();push()};
$('lr').onchange=()=>{st.rank=$('lr').value==='1';save();push()};
$('la').onchange=()=>{st.ana=$('la').value==='1';save();push()};
$('an').checked=!!LS.get('dg-an');$('an').onchange=()=>{LS.set('dg-an',$('an').checked);draw()};
$('li').onchange=()=>{st.lim=+$('li').value;save();push()};
$('l').onchange=()=>{st.lv=+$('l').value;save();push()};
$('go').onclick=()=>{st.seats=seatsFrom();if(st.seats.length<2)return;deal()};
$('copy').onclick=()=>copy(location.href,$('copy'),$('url'),'已複製');
$('share').hidden=!navigator.share;$('share').onclick=()=>navigator.share({title:'奪格十六',text:'來玩一局奪格十六',url:location.href}).catch(()=>{});
let ga=0;
$('gu').onclick=()=>{ // second press confirms
  if(!ga){$('gu').textContent='確定投降？';ga=setTimeout(()=>{ga=0;$('gu').textContent='投降'},3000);return}
  clearTimeout(ga);ga=0;$('gu').textContent='投降';if(!st||st.phase!=='play')return;
  if(role==='guest'){want={t:'quit',cid,name:myName(),id:st.G.id};net.send('c',want);draw()}else surrender(seat())};
let arm=0;
$('out').onclick=()=>{ // second press confirms
  if(role!=='solo'&&!arm){arm=setTimeout(()=>{arm=0;$('out').textContent='離開'},3000);$('out').textContent=role==='host'?'關閉房間？':'確定離開？';return}
  clearTimeout(arm);arm=0;$('out').textContent='離開';if(H)H.tok++;
  if(role==='guest'&&net)net.send('c',{t:'bye',cid});if(role==='host')LS.del('dg-host');
  const n=net,w=role==='host';net=null;Social.reset();role='';st=null;H=null;sent=null;want=null;seen=0;lastState=0;history.replaceState(null,'',location.pathname);if(n)setTimeout(()=>n.close(w),300);draw()};
addEventListener('hashchange',()=>location.reload());
document.addEventListener('visibilitychange',()=>{if(!document.hidden){hiAt=0;if(role==='host')push()}});
Social.init({cid,name:myName,seat,seats:()=>st&&st.seats||[],live:()=>!!st&&role!=='solo',send:m=>{if(net){net.send('c',m);if(role==='host'&&m.k==='say')push()}}});
const code=location.hash.slice(1);
if(/^[0-9a-f]{32}$/.test(code)){const o=LS.get('dg-host');if(o&&o.code===code)host(code,o);else if(LS.get('dg-in')===code)guest(code);else draw();
  const j=$('join1').onclick;$('join1').onclick=()=>{LS.set('dg-in',code);j()}}
else{if(code)history.replaceState(null,'',location.pathname);draw()}
})();
