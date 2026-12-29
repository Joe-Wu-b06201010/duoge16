// Live win rate, suggested plays and the after-game review. The maths runs in worker.js.
const Coach=(()=>{
const $=i=>document.getElementById(i),face=c=>c===11?'★':c,pc=v=>Math.round(v)+'%',esc=s=>String(s).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
let W=null,dead=false,busy=false,next=null,key='',res=null,V=null,rev=null,revKey='',prog=0;
function start(){if(W||dead)return W;try{W=new Worker('worker.js?v=8');W.onmessage=got;W.onerror=()=>{dead=true;W=null;busy=false;paint()}}catch(e){dead=true}return W}
function ask(q){if(!start())return;if(busy){next=q;return}busy=true;W.postMessage(q)}
function done(){busy=false;if(next){const q=next;next=null;ask(q)}}
function got(e){const m=e.data;if(m.k==='progress'){if(m.id===revKey){prog=m.at;drawReview()}return}
  if(m.k==='review'){if(m.id===revKey){rev=m;drawReview()}return done()}
  if(m.k==='error'){if(m.id===revKey){rev={err:true};drawReview()}return done()}
  if(m.id===key){res=m;paint()}if(m.deep)done()}
const known=st=>{const o={},l=st.G.last&&st.G.last[st.G.last.length-1];if(l)for(const e of l)if('c'in e)o[e.p]=e.c;return o};
function paint(){
  const st=V&&V.st,on=!!(V&&V.on&&st&&st.phase==='play'&&!dead);$('wb').hidden=!on;$('tip').hidden=!on;if(!on)return;
  if(res&&res.win){$('wb').innerHTML=res.win.map((w,p)=>`<i style="flex-grow:${Math.max(w,.01)};background:var(--p${p})">${w>=12?pc(w):''}</i>`).join('');$('wb').setAttribute('aria-label','勝率 '+res.win.map((w,p)=>V.name(p)+' '+pc(w)).join('，'))}
  const a=V.ask,fresh=res&&res.id===key;let h='';
  if(!a)h='輪到你時會顯示建議。';else if(!fresh)h='計算中…';
  else if(a.mode==='place'&&res.spots){h='<b>建議選格</b>（數字是選了之後的勝率）';res.spots.slice(0,3).forEach((s,i)=>{const g=document.querySelector(`#bd .go[data-i="${s.c}"]`);if(!g)return;const c=g.querySelector('circle'),t=document.createElementNS('http://www.w3.org/2000/svg','text');t.setAttribute('x',c.getAttribute('cx'));t.setAttribute('y',c.getAttribute('cy'));t.setAttribute('font-size','15');t.setAttribute('fill','#23211f');t.textContent=pc(s.v);if(!i)c.setAttribute('fill','#ffe14d');g.append(t)})}
  else if(res.list){const L=res.list,mix=L.some(e=>'f'in e),top=(mix?L.filter(e=>e.f>=.04).sort((x,y)=>y.f-x.f):L).slice(0,mix?5:3);
    h=`<b>${mix?(top.length>1?'建議混著出':'建議'):'建議（粗估）'}</b><ul>${top.map(e=>`<li><span class="c" style="background:var(--p${V.seat})">${face(e.c)}</span>${mix?`<em><u style="width:${Math.round(e.f*100)}%"></u></em><strong>${pc(e.f*100)}</strong>`:'<em></em>'}<small>勝率 ${pc(e.v)}</small></li>`).join('')}</ul>`;
    const s=L.find(e=>e.c===V.sel);if(s){const d=Math.max(...L.map(e=>e.v))-s.v;h+=`<p>你選 ${face(s.c)}：勝率 ${pc(s.v)}${d>=1?`，比最好的少 ${pc(d)}`:'，跟最好的一樣'}</p>`}}
  $('tip').innerHTML=h}
/* review */
const grade=(m,p)=>m.gk===p?['神手','#7b2d7d']:m.loss[p]<=2?['最佳','#1f7a4d']:m.loss[p]<=5?['不錯','#2b3a9b']:m.loss[p]<=10?['失誤','#a86a00']:['大失誤','#d63a22'];
function drawReview(){const b=$('rv');if(!b||!V||!V.st||!V.st.G)return;
  if(!rev){b.innerHTML=`<p>分析中… ${pc(prog*100)}</p>`;return}if(rev.err){b.innerHTML='<p>這局沒辦法分析。</p>';return}
  const me=V.seat<0?0:V.seat,N=rev.pts.length-1,x=i=>30+i*(300/Math.max(1,N)),y=v=>12+(100-v)*1.26,ps=rev.pts[0].length===2?[me]:rev.pts[0].map((_,p)=>p);
  let h=`<h3>${rev.pts[0].length===2?esc(V.name(me))+'的勝率走勢':'每個人的勝率走勢（粗估）'}</h3><svg viewBox="0 0 340 162" role="img" aria-label="勝率走勢圖">${[0,50,100].map(v=>`<line x1="30" x2="330" y1="${y(v)}" y2="${y(v)}" stroke="#23211f" stroke-opacity="${v===50?.5:.2}"/><text x="26" y="${y(v)+4}" text-anchor="end">${v}</text>`).join('')}${ps.map(p=>`<polyline fill="none" stroke="var(--p${p})" stroke-width="3.5" stroke-linejoin="round" points="${rev.pts.map((r,i)=>x(i)+','+y(r[p])).join(' ')}"/>`).join('')}${rev.pts.map((_,i)=>i<N&&(i%3===0)?`<text x="${x(i)}" y="157" text-anchor="middle">${i+1}</text>`:'').join('')}</svg>`;
  if(rev.moves.length){const avg=p=>rev.moves.reduce((s,m)=>s+m.loss[p],0)/rev.moves.length;
    h+=`<p>平均每手少掉的勝率：${[0,1].map(p=>`${esc(V.name(p))} ${avg(p).toFixed(1)}%`).join('、')}。越低越接近最強電腦。</p><ol>${rev.moves.map(m=>{const g=grade(m,me),o=1-me;return`<li><b>R${m.r}${m.t?' 加賽':''}</b><span>${esc(V.name(me))} ${m.star[me]?'★':''}${face(m.c[me])}　${esc(V.name(o))} ${m.star[o]?'★':''}${face(m.c[o])}</span><i style="background:${g[1]}">${g[0]}</i>${m.loss[me]>5?`<small>少 ${pc(m.loss[me])}，建議 ${m.tip[me].map(([c,f])=>`${face(c)}（${pc(f*100)}）`).join('、')}</small>`:''}</li>`}).join('')}</ol><p>評價只看出牌選得好不好，不看運氣。前半局是估計值，差 5% 以內不用太在意。</p>`}
  b.innerHTML=h}
return{
  update(v){V=v;const st=v.st;
    if(v.on&&st&&st.phase==='play'&&st.ask&&st.G){const G=st.G,a=st.ask,q=G.quit||[],k=[G.id,G.log.length,a.mode,G.last?G.last.length:0,v.seat,q.length].join('|');
      if(k!==key){key=k;ask({k:'live',id:k,mode:a.mode,act:a.mode==='star'?Object.keys(known(st)).map(Number):a.need,known:a.mode==='star'?known(st):null,seat:v.seat,G:{n:G.n,own:G.own,val:G.val,racks:G.racks.map((r,p)=>q.includes(p)?[0]:r),target:G.target,chooser:G.chooser,quit:q}})}}
    paint()},
  review(){const G=V.st.G;const k='rev|'+G.id+G.log.length;if(k!==revKey){revKey=k;rev=null;prog=0;ask({k:'review',id:k,G:{n:G.n,own:G.own,val:G.val,racks:G.racks,chooser:G.chooser,quit:G.quit||[],log:G.log}})}drawReview()},
  shown:()=>revKey&&V&&V.st&&V.st.G&&revKey==='rev|'+V.st.G.id+V.st.G.log.length,draw:drawReview,ok:()=>!dead}
})();
