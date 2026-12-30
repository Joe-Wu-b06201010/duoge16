// The cards on the table: face down once a player has locked in, then turned over in order 0, 2 to 10, 1, star, and the winner lights up.
const FLIP={first:450,step:520,glow:1300,star:550};
const flipRank=c=>c===11?12:c===1?11:c;
// Seats to turn over, grouped so that equal numbers open together.
const flipGroups=(seats,v)=>[...new Set(seats.map(p=>flipRank(v[p])))].sort((a,b)=>a-b).map(r=>seats.filter(p=>flipRank(v[p])===r));
const flipTime=(n,final)=>FLIP.first+(n-1)*FLIP.step+(final?FLIP.glow:FLIP.star);
const Table=(()=>{
const box=document.getElementById('bt'),face=c=>c===11?'★':String(+c);
box.innerHTML='<div class="cards"></div><p class="ln"></p>';
const row=box.firstChild,line=box.lastChild;let els={},sig='',show='',t0=0,timers=[],V=null,rung=0;
function card(p){const d=document.createElement('div');d.className='cd';d.style.setProperty('--pc',`var(--p${p})`);d.innerHTML='<div class="slot"><div class="flip"><div class="bk"><i></i><small></small></div><div class="fr"><b></b><em></em></div></div></div><span></span>';return d}
function set(p,s,c,o={}){const d=els[p],was=d.dataset.s;
  if(s==='front'){d.querySelector('b').textContent=face(c);d.querySelector('em').textContent=o.star?'★':''}
  d.dataset.s=s;d.classList.toggle('win',!!o.win);d.classList.toggle('dim',!!o.dim);d.querySelector('small').textContent=s==='back'&&o.peek!=null?face(o.peek):'';
  d.querySelector('span').textContent=V.name(p);if(s==='empty'&&was!=='empty')setTimeout(()=>{if(d.dataset.s==='empty')d.querySelector('b').textContent=''},300)}
const verdict=e=>(e.gk?'以小勝大！':'')+(e.k==='tie'?'平手，加賽':e.k==='win'?V.name(e.q)+'拿下':'全出 0，放中立籌碼');
const brief=r=>r.filter(e=>'c'in e).map(e=>`${V.name(e.p)} ${e.star?'★':''}${face(e.c)}`).join('、');
function draw(v){V=v;const st=v.st,G=st.G,a=st.ask,L=G.last,R=L&&L.length?L[L.length-1]:null,C=R?R.filter(e=>'c'in e):[],end=R?R.find(e=>'k'in e):null;
  const picking=a&&a.mode==='pick',seats=picking?a.need:C.length?C.map(e=>e.p):G.racks.map((_,p)=>p),s=[G.id,seats].join();
  if(s!==sig){sig=s;els={};row.innerHTML='';for(const p of seats)row.append(els[p]=card(p))}
  const mine=p=>p===v.seat?v.peek:null,S=st.show;
  if(S&&S.id!==show){show=S.id;t0=Date.now();rung=0;timers.forEach(clearTimeout);const n=S.open.length;timers=S.open.map((_,i)=>setTimeout(again,FLIP.first+i*FLIP.step+5));if(end)timers.push(setTimeout(again,FLIP.first+(n-1)*FLIP.step+380))}
  if(S){const el=Date.now()-t0,n=S.open.length,k=Math.max(0,Math.min(n,Math.floor((el-FLIP.first)/FLIP.step)+1)),fin=end&&el>=FLIP.first+(n-1)*FLIP.step+370;
    const shut=new Set(S.open.slice(k).flat());for(const e of C)set(e.p,shut.has(e.p)?'back':'front',e.c,{star:e.star,win:fin&&e.w,dim:fin&&!e.w,peek:mine(e.p)});
    if(k>rung){rung=k;if(typeof Social!=='undefined')Social.flip(k)}line.textContent=fin?verdict(end):'開牌…';if(fin&&rung<99){rung=99;if(typeof Social!=='undefined')Social.glow(end)}return}
  if(picking){for(const p of seats)set(p,a.done.includes(p)||p===v.seat&&v.sent?'back':'empty',0,{peek:mine(p)});
    line.textContent=!R?'數字最大的人拿下插旗的格子。':a.tie?`平手：${brief(R)}`:`上回合：${verdict(end)}（${brief(R)}）`;return}
  if(a&&a.mode==='star'){for(const e of C){const s=a.need.includes(e.p),d=s&&(a.done.includes(e.p)||e.p===v.seat&&v.sent);set(e.p,d?'back':'front',e.c,{peek:mine(e.p)})}line.textContent='出 ★ 的人換牌中';return}
  for(const e of C)set(e.p,'front',e.c,{star:e.star,win:e.w,dim:end&&!e.w});if(!C.length)for(const p of seats)set(p,'empty',0);line.textContent=end?verdict(end):''}
const again=()=>{if(V&&V.st&&V.st.G&&V.live())draw(V)};
return{draw}})();
