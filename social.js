// Chat, emotes, thrown things, sounds and announcements. game.js calls Social.init with the few things it needs.
const Social=(()=>{
const $=i=>document.getElementById(i);
const EMO=[['😏','就這？'],['🥱','好了沒'],['😎','穩了'],['🤡','小丑是你'],['😱','你認真？'],['😭','還我大牌'],['🙏','拜託出 0'],['🔥','來啊'],['🧠','早料到了'],['💀','我沒了'],['👏','好牌'],['🤝','打得好']];
const THROW=['🍅','🥚','🌹','💣'],SPLAT=['💥','🍳','💖','🔥'];
const calm=matchMedia('(prefers-reduced-motion:reduce)');
let X,open=false,unread=0,target=-1,lastSent=0,seen=new Set(),rate={},list=[],ac=null,mute=false,lastKey='',lastAsk='',firstState=true,lock=null;
const id=()=>Math.random().toString(36).slice(2,10);
/* sound: short synthesized tones, no files */
function tone(f,t=0,d=.12,type='sine',v=.12){if(mute)return;try{ac=ac||new(window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume();const o=ac.createOscillator(),g=ac.createGain(),s=ac.currentTime+t;o.type=type;o.frequency.setValueAtTime(f,s);g.gain.setValueAtTime(v,s);g.gain.exponentialRampToValueAtTime(.001,s+d);o.connect(g).connect(ac.destination);o.start(s);o.stop(s+d)}catch(e){}}
const SND={turn(){tone(660);tone(880,.12)},msg(){tone(520,0,.08,'triangle')},emo(){tone(330,0,.09,'square',.05);tone(250,.09,.14,'square',.05)},splat(){tone(120,0,.18,'sawtooth',.12)},wow(){[523,659,784,1047].forEach((f,i)=>tone(f,i*.08,.16,'triangle'))},lose(){[392,330,262].forEach((f,i)=>tone(f,i*.14,.2,'triangle',.08))}};
/* effects live in a fixed layer because the player cards are redrawn */
const rect=p=>{const c=$('ps').children[p];return c&&c.offsetParent?c.getBoundingClientRect():null};
function bubble(p,big,text){const r=rect(p);if(!r)return;for(const o of $('fx').querySelectorAll(`[data-b="${p}"]`))o.remove();const b=document.createElement('div');b.className='bub';b.dataset.b=p;if(big){const e=document.createElement('i');e.textContent=big;b.append(e)}b.append(text);$('fx').append(b);
  b.style.top=r.bottom+6+'px';b.style.left=Math.max(6,Math.min(innerWidth-b.offsetWidth-6,r.left+r.width/2-b.offsetWidth/2))+'px';setTimeout(()=>b.remove(),2800)}
function fly(a,b,k){const s=rect(a),e=rect(b);if(!e)return;const d=document.createElement('div');d.className='fly';d.textContent=THROW[k];$('fx').append(d);
  const ex=e.left+e.width/2-22,ey=e.top+e.height/2-26,sx=s?s.left+s.width/2-22:innerWidth/2,sy=s?s.top+s.height/2-26:innerHeight;
  const hit=()=>{d.textContent=SPLAT[k];SND.splat();const c=$('ps').children[b];if(c&&!calm.matches)c.animate([{transform:'translateX(-5px)'},{transform:'translateX(5px)'},{transform:'none'}],{duration:90,iterations:3});setTimeout(()=>d.remove(),700)};
  d.style.transform=`translate(${ex}px,${ey}px)`;if(calm.matches)return hit();
  d.animate([{transform:`translate(${sx}px,${sy}px)`},{transform:`translate(${(sx+ex)/2}px,${Math.min(sy,ey)+110}px) scale(1.7) rotate(220deg)`},{transform:`translate(${ex}px,${ey}px) rotate(420deg)`}],{duration:650,easing:'ease-in'}).onfinish=hit}
function banner(t){const d=document.createElement('div');d.className='ban';d.textContent=t;$('fx').append(d);setTimeout(()=>d.remove(),1600)}
function rain(){if(calm.matches)return;for(let i=0;i<26;i++){const d=document.createElement('div');d.className='fly';d.textContent='🎉✨🎊'.match(/./gu)[i%3];$('fx').append(d);const x=Math.random()*innerWidth;d.animate([{transform:`translate(${x}px,-50px)`},{transform:`translate(${x+(Math.random()-.5)*120}px,${innerHeight+50}px) rotate(500deg)`}],{duration:1600+Math.random()*1400,delay:Math.random()*700,fill:'both'}).onfinish=()=>d.remove()}}
/* messages */
const text=s=>String(s||'').replace(/\s+/g,' ').trim().slice(0,80);
const seatOf=m=>m.cid==='bot'?m.seat:X.seats().findIndex(s=>s.cid===m.cid);
function row(m){const p=seatOf(m),l=document.createElement('li'),n=document.createElement('b');n.textContent=m.cid===X.cid?'你':text(m.name).slice(0,8)||'朋友';if(p>=0)n.style.background=`var(--p${p})`;l.append(n,m.k==='say'?text(m.x):m.k==='emo'?EMO[m.x].join(' '):'丟了 '+THROW[m.x]);if(m.cid===X.cid)l.className='me';return l}
function add(m){list.push(m);if(list.length>60)list.shift();const L=$('cl');const end=L.scrollHeight-L.scrollTop-L.clientHeight<60;L.append(row(m));while(L.children.length>60)L.firstChild.remove();if(end||m.cid===X.cid)L.scrollTop=L.scrollHeight;$('ce').hidden=true}
function valid(m){return m&&typeof m.id==='string'&&typeof m.cid==='string'&&!seen.has(m.id)&&(m.k==='say'?!!text(m.x):Number.isInteger(m.x)&&m.x>=0&&m.x<(m.k==='emo'?EMO.length:m.k==='throw'?THROW.length:0))}
function hear(m,quiet){if(!valid(m))return false;const now=Date.now(),r=(rate[m.cid]||[]).filter(t=>now-t<4000);if(!quiet&&r.length>=8)return false;r.push(now);rate[m.cid]=r;seen.add(m.id);add(m);if(quiet)return true;
  const p=seatOf(m),mine=m.cid===X.cid;
  if(m.k==='say'){if(!open){if(!mine){unread++;badge()}if(p>=0)bubble(p,'',text(m.x))}if(!mine)SND.msg()}
  if(m.k==='emo'){SND.emo();if(p>=0)bubble(p,EMO[m.x][0],EMO[m.x][1])}
  if(m.k==='throw'&&Number.isInteger(m.to))fly(p,m.to,m.x);return true}
function send(o){const now=Date.now();if(now-lastSent<(o.k==='say'?150:500))return false;lastSent=now;const m={t:'chat',id:id(),cid:X.cid,name:X.name(),...o};hear(m);X.send(m);return true}
const badge=()=>{$('cb').textContent=unread?`聊天 ${unread>9?'9+':unread}`:'聊天';$('cb').classList.toggle('hot',unread>0)};
function toggle(v){open=v;$('chat').hidden=!v;$('cb').setAttribute('aria-expanded',v);if(v){unread=0;badge();tray(false);$('cl').scrollTop=1e6}}
function tray(v){$('tray').hidden=!v;$('eb').setAttribute('aria-expanded',v);if(v){if(open)toggle(false);targets()}}
function targets(){const me=X.seat(),S=X.seats(),o=S.map((_,p)=>p).filter(p=>p!==me);if(!o.includes(target))target=o[0];$('tt').innerHTML='';$('tw').hidden=me<0||!o.length;
  for(const p of o){const b=document.createElement('button');b.textContent=S[p].name;b.style.background=`var(--p${p})`;b.setAttribute('aria-pressed',p===target);b.onclick=()=>{target=p;targets()};$('tt').append(b)}}
async function awake(on){try{if(on&&!lock&&navigator.wakeLock&&!document.hidden){lock=await navigator.wakeLock.request('screen');lock.addEventListener('release',()=>lock=null)}else if(!on&&lock){lock.release();lock=null}}catch(e){lock=null}}
return{
  init(x){X=x;try{mute=localStorage.getItem('dg-mute')==='1'}catch(e){}
    $('et').innerHTML=EMO.map((e,i)=>`<button data-e="${i}"><i>${e[0]}</i>${e[1]}</button>`).join('');$('th').innerHTML=THROW.map((e,i)=>`<button data-t="${i}" aria-label="丟 ${e}"><i>${e}</i></button>`).join('');
    $('et').onclick=e=>{const b=e.target.closest('button');if(b&&send({k:'emo',x:+b.dataset.e}))tray(false)};
    $('th').onclick=e=>{const b=e.target.closest('button');if(b&&target>=0)send({k:'throw',x:+b.dataset.t,to:target})};
    $('cb').onclick=()=>toggle(!open);$('cx').onclick=()=>toggle(false);$('eb').onclick=()=>tray($('tray').hidden);
    $('cf').onsubmit=e=>{e.preventDefault();const v=text($('ci').value);if(v&&send({k:'say',x:v}))$('ci').value=''};
    const m=()=>{$('mu').textContent=mute?'音效：關':'音效：開';$('mu').setAttribute('aria-pressed',!mute)};m();$('mu').onclick=()=>{mute=!mute;try{localStorage.setItem('dg-mute',mute?'1':'0')}catch(e){}m();if(!mute)SND.turn()};
    document.addEventListener('keydown',e=>{if(e.key==='Escape'){toggle(false);tray(false)}});document.addEventListener('visibilitychange',()=>{if(!document.hidden&&X.live())awake(true)})},
  flip(k){tone(300+k*70,0,.07,'triangle',.1);tone(160,0,.05,'square',.03)},glow(e){if(e.k==='win')[660,880].forEach((f,i)=>tone(f,i*.09,.16,'triangle',.09))},
  hear,history(h){if(Array.isArray(h))for(const m of h)hear(m,true)},
  log:()=>list.filter(m=>m.k==='say').slice(-30).map(m=>({...m,x:text(m.x).slice(0,80)})),
  // Called after every draw with what is on screen now.
  watch(v){const on=v.view==='game'||v.view==='lobby';$('eb').hidden=v.view!=='game';$('cb').hidden=!on||v.solo;if(v.view!=='game')tray(false);if(!on&&open)toggle(false);awake(on&&!v.solo);
    if(v.ask!==lastAsk){lastAsk=v.ask;if(v.ask){SND.turn();if(navigator.vibrate&&!mute)try{navigator.vibrate(60)}catch(e){}}}
    document.title=v.ask?'換你了｜奪格十六':'奪格十六';
    if(!v.hold&&v.key!==lastKey){const f=!lastKey||!v.key;lastKey=v.key;if(!f&&v.key){if(v.over){if(v.won){banner('你贏了！');SND.wow();rain()}else SND.lose()}else if(v.last&&v.last.gk){banner('以小勝大！');SND.wow()}else if(v.last&&v.last.k==='tie')banner('平手，加賽！')}}},
  reset(){list=[];seen=new Set();rate={};unread=0;lastKey='';lastAsk='';$('cl').innerHTML='';$('ce').hidden=false;badge();toggle(false);tray(false);$('fx').innerHTML=''},
  bot:(p,name,x)=>({t:'chat',id:id(),cid:'bot',seat:p,name,k:'emo',x})}
})();
