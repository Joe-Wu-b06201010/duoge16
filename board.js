const BOARD_KEY='fbf82e57a0a0fe428e1a034ab606c20b',BOARD_BASE='duoge16/board1';
// Shared leaderboard without a server. Every finished game is one small record; the list only grows. One relay keeps the latest list for each month,
// every browser keeps a full copy too, and whoever opens the page tops up whichever side is missing records. Ratings are worked out from the records
// in time order, so everyone with the same records sees the same table.
const Board=(()=>{
const $=i=>document.getElementById(i),esc=s=>String(s).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const BR=window.BROKERS||['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt','wss://test.mosquitto.org:8081/mqtt'];
const CAP=1500,K=32,BASE=1000,HIDE=[]; // HIDE: ids of games to leave out
let recs=new Map(),cs=[],key=null,idle=0,tab='month',sort='pts',synced=false,onChange=()=>{};
const month=t=>new Date(t+288e5).toISOString().slice(0,7),now=()=>month(Date.now());
// Record: [id, time, [[name, place, score], ...]] with place 1 for the winner; 9 stands for "a computer won".
const good=r=>Array.isArray(r)&&/^[0-9a-f]{8}$/.test(r[0])&&Number.isInteger(r[1])&&r[1]>1.79e12&&r[1]<Date.now()+864e5&&Array.isArray(r[2])&&r[2].length>1&&r[2].length<5&&r[2].every(p=>Array.isArray(p)&&typeof p[0]==='string'&&p[0].length>0&&p[0].length<=8&&Number.isInteger(p[1])&&p[1]>0&&p[1]<10&&Number.isInteger(p[2])&&p[2]>=0&&p[2]<99)&&!HIDE.includes(r[0]);
try{for(const r of JSON.parse(localStorage.getItem('dg-lb'))||[])if(good(r))recs.set(r[0],r)}catch(e){}
const keep=()=>{try{localStorage.setItem('dg-lb',JSON.stringify([...recs.values()]))}catch(e){}};
const of=m=>[...recs.values()].filter(r=>month(r[1])===m).sort((a,b)=>a[1]-b[1]||(a[0]<b[0]?-1:1)).slice(-CAP);
const un=h=>new Uint8Array(h.match(/../g).map(x=>parseInt(x,16)));
async function pack(l){const iv=crypto.getRandomValues(new Uint8Array(12)),e=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(JSON.stringify(l)))),b=new Uint8Array(12+e.length);b.set(iv);b.set(e,12);return b}
const unpack=async b=>JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(0,12)},key,b.slice(12))));
// Send a month to every relay that lacks something we have.
async function fill(m){const l=of(m);if(!l.length)return;let b=null;for(const c of cs){const h=c.have[m];if(!c.q.connected||h&&l.every(r=>h.has(r[0])))continue;b=b||await pack(l);c.have[m]=new Set(l.map(r=>r[0]));c.q.publish(BOARD_BASE+'/'+m,b,{retain:true,qos:1})}}
const later={};const soon=(m,ms)=>{clearTimeout(later[m]);later[m]=setTimeout(()=>fill(m),ms)};
async function wake(){clearTimeout(idle);idle=setTimeout(sleep,120000);if(cs.length||!self.crypto||!crypto.subtle)return;cs=BR.map(u=>({u,have:{},q:{connected:false}}));
  key=key||await crypto.subtle.importKey('raw',un(BOARD_KEY),'AES-GCM',false,['encrypt','decrypt']);
  for(const c of cs){c.q=mqtt.connect(c.u,{clientId:'dgb'+Math.random().toString(36).slice(2),clean:true,reconnectPeriod:5000,connectTimeout:8000,keepalive:40});c.q.on('error',()=>{});
    c.q.on('connect',()=>{c.have={};c.q.subscribe(BOARD_BASE+'/+',{qos:1});setTimeout(()=>{synced=true;draw();for(const m of new Set([...recs.values()].map(r=>month(r[1]))))if(!c.have[m])soon(m,Math.random()*2500)},3500)});
    c.q.on('message',async(t,p)=>{const m=t.split('/').pop();if(!/^\d{4}-\d\d$/.test(m)||p.length<20||p.length>4e5)return;let l;try{l=await unpack(new Uint8Array(p))}catch(e){return}if(!Array.isArray(l))return;
      l=l.filter(r=>good(r)&&month(r[1])===m);c.have[m]=new Set(l.map(r=>r[0]));let n=0;for(const r of l)if(!recs.has(r[0])){recs.set(r[0],r);n++}synced=true;if(n)keep();draw();if(n)onChange();if(of(m).some(r=>!c.have[m].has(r[0]))||n)soon(m,600+Math.random()*3000)})}}
function sleep(){if(!$('lb').hidden){idle=setTimeout(sleep,120000);return}for(const c of cs)c.q.end&&c.q.end();cs=[]}
/* ratings: Elo from 1000; with three or four people every pair counts, shared out so one game is worth the same */
function table(l){const P={},at={};for(const r of l){const ps=r[2].map(([n,pl,sc])=>{const k=n.toLowerCase();const p=P[k]=P[k]||{n,pts:BASE,g:0,w:0,sc:0,run:0,vs:{}};p.n=n;return{p,k,pl,sc}});if(new Set(ps.map(x=>x.k)).size<ps.length)continue;const d=ps.map(()=>0),best=Math.min(...ps.map(x=>x.pl));
    ps.forEach((a,i)=>ps.forEach((b,j)=>{if(i===j)return;const e=1/(1+10**((b.p.pts-a.p.pts)/400)),s=a.pl<b.pl?1:a.pl>b.pl?0:.5;d[i]+=K/(ps.length-1)*(s-e)}));
    ps.forEach((a,i)=>{const p=a.p,won=a.pl===1;p.pts+=d[i];p.g++;p.sc+=a.sc;if(won)p.w++;p.run=won?Math.max(1,p.run+1):Math.min(-1,p.run-1)});at[r[0]]=ps.map((a,i)=>[a.k,d[i]])}
  return{P:Object.values(P),at}}
const by={pts:(a,b)=>b.pts-a.pts,rate:(a,b)=>(b.g>=3)-(a.g>=3)||b.w/b.g-a.w/a.g||b.g-a.g,w:(a,b)=>b.w-a.w||b.pts-a.pts};
const list=t=>t==='month'?of(now()):[...recs.values()].sort((a,b)=>a[1]-b[1]||(a[0]<b[0]?-1:1));
const ranked=(t,s)=>table(list(t)).P.sort((a,b)=>by[s](a,b)||(a.n<b.n?-1:1));
const show=(p,s)=>s==='pts'?Math.round(p.pts):s==='rate'?Math.round(100*p.w/p.g)+'%':p.w;
function draw(){
  const top=ranked('month','pts').slice(0,3);$('lbt').innerHTML=top.length?top.map((p,i)=>`<li><b>${i+1}</b><span>${esc(p.n)}</span><strong>${Math.round(p.pts)}</strong></li>`).join(''):`<li class="no">${synced?'這個月還沒有人上榜，來當第一個。':'讀取中…'}</li>`;
  if($('lb').hidden)return;const me=(()=>{try{return(JSON.parse(localStorage.getItem('dg-name'))||'').trim().toLowerCase()}catch(e){return''}})();
  for(const b of $('lbs').querySelectorAll('button'))b.setAttribute('aria-pressed',b.dataset.t===tab||b.dataset.s===sort);
  const l=list(tab),P=ranked(tab,sort);
  $('lbl').innerHTML=P.length?P.map((p,i)=>`<li class="${p.n.toLowerCase()===me?'me':''}"><b>${i+1}</b><span>${esc(p.n)}${p.run>=3?`<i>${p.run} 連勝</i>`:''}<small>${p.g} 場 ${p.w} 勝，勝率 ${Math.round(100*p.w/p.g)}%，平均 ${(p.sc/p.g).toFixed(1)} 分${p.g<3?'，場次還少':''}</small></span><strong>${show(p,sort)}</strong></li>`).join(''):`<li class="no">${synced?'還沒有紀錄。開房間跟朋友打完一局就會出現。':'讀取中…'}</li>`;
  $('lbr').innerHTML=l.slice(-8).reverse().map(r=>{const d=new Date(r[1]),z=x=>String(x).padStart(2,'0');return`<li><small>${d.getMonth()+1}/${d.getDate()} ${z(d.getHours())}:${z(d.getMinutes())}</small>${[...r[2]].sort((a,b)=>a[1]-b[1]).map(p=>`${p[1]===1?'<b>':''}${esc(p[0])} ${p[2]}${p[1]===1?'</b>':''}`).join('、')}</li>`}).join('')||'<li>沒有</li>'}
function open(){$('lb').hidden=false;wake();draw();$('lbx').focus()}
$('lbo').onclick=open;$('lbx').onclick=()=>{$('lb').hidden=true};addEventListener('keydown',e=>{if(e.key==='Escape')$('lb').hidden=true});
$('lbs').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.t)tab=b.dataset.t;if(b.dataset.s)sort=b.dataset.s;draw()};
draw();wake();
return{open,wake,
  // Store a finished game and return each player's rating change this month, by name.
  add(id,rows){const r=[id,Date.now(),rows];if(!good(r)||recs.has(id))return null;recs.set(id,r);keep();wake();soon(month(r[1]),300);draw();const a=table(of(month(r[1]))).at[id];return a?a.map(([k,d])=>[k,Math.round(d)]):null}}
})();
