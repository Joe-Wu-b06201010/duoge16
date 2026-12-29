// Runs all analysis off the page's thread. Uses only public information: board, racks, whose turn.
importScripts('net.js','brain.js?v=8','engine.js?v=8');
// Three and four players: no solved strategy exists, so play the position out many times with the standard computer.
function sims(G,mode,act,known,seat,ms){
  const n=G.n,all=G.racks.map((_,p)=>p),end=Date.now()+ms,mk=()=>{const H=copy(G);H.quit=G.quit;return H};
  const finish=H=>{for(;;){const s=bestSpot(H,H.chooser);if(s<0)break;H.target=s;simBattle(H,all)}return champs(H)};
  const stars=mode==='star'?act.filter(p=>known[p]===S):[];
  const first=(H,c)=>{if(mode==='place'){H.target=c===undefined?bestSpot(H,H.chooser):c;simBattle(H,all)}
    else if(mode==='star')simBattle(H,act,known,c===undefined?null:{[seat]:c});else simBattle(H,act,c===undefined?null:{[seat]:c})};
  let C=[];if(seat>=0){if(mode==='place'){if(G.chooser===seat)C=G.own.flatMap((o,i)=>o===-2?[i]:[])}else if(mode==='star'?stars.includes(seat):act.includes(seat))C=G.racks[seat].filter(c=>mode!=='star'||c!==S)}
  const w=Array(n).fill(0),t=C.map(()=>0);let k=0,m=0;
  do{for(let r=0;r<4;r++){const H=mk();first(H);const c=finish(H);for(const p of c)w[p]+=1/c.length;k++}
    C.forEach((c,i)=>{const H=mk();first(H,c);const x=finish(H);if(x.includes(seat))t[i]+=1/x.length});m++}while(Date.now()<end);
  const L=C.map((c,i)=>({c,v:100*t[i]/m})).sort((a,b)=>b.v-a.v);
  return{win:w.map(x=>100*x/k),list:mode==='place'?null:L,spots:mode==='place'&&C.length?L:null,rough:true}}
function live(q,ms){const{G,mode,act,known,seat}=q;
  if(G.n===2){const r=Brain.look(G,mode,known||{},ms);return{win:[r.v,100-r.v],list:r.sides&&seat>=0?r.sides[seat]:null,spots:r.spots&&r.by===seat?r.spots:null}}
  return sims(G,mode,act,known,seat,ms)}
function review(q){
  const L=q.G.log,n=q.G.n,G=fresh(n),all=G.racks.map((_,p)=>p),pts=[],moves=[];
  L.forEach((x,k)=>{G.target=x.s;G.chooser=x.by;let act=all;
    x.b.forEach((b,t)=>{const v={},first={};for(const[p,c,s]of b){v[p]=c;first[p]=s?S:c}
      if(n===2){const r=Brain.look(G,'pick',{},220);if(!t)pts.push([r.v,100-r.v]);
        const loss=[0,1].map(p=>{const l=r.sides[p],m=Math.max(...l.map(e=>e.v)),e=l.find(e=>e.c===first[p]);return e?m-e.v:0}),tip=r.sides.map(l=>l.filter(e=>e.f>=.05).sort((a,b)=>b.f-a.f).slice(0,3).map(e=>[e.c,e.f]));
        if(first[0]===S||first[1]===S){for(const p of all)if(first[p]===S)spend(G,p,S);const z=Brain.look(G,'star',first,220);for(const p of all)if(z.sides[p]){const l=z.sides[p],e=l.find(e=>e.c===v[p]);if(e)loss[p]+=Math.max(...l.map(e=>e.v))-e.v}}
        moves.push({r:x.r,t,c:[v[0],v[1]],star:[first[0]===S,first[1]===S],loss,tip,gk:v[0]===1&&v[1]===10?0:v[1]===1&&v[0]===10?1:-1})}
      else{if(!t)pts.push(sims(G,'pick',act,null,-1,160).win);for(const p of act)if(first[p]===S)spend(G,p,S)}
      for(const p of act)spend(G,p,v[p]);const w=winners(act,v);if(w.length>1)act=w;else claim(G,w.length?w[0]:-1,w.length?v[w[0]]:0)});
    postMessage({id:q.id,k:'progress',at:(k+1)/L.length})});
  const c=champs(q.G);pts.push(all.map(p=>c.includes(p)?100/c.length:0));return{pts,moves}}
onmessage=e=>{const q=e.data;try{if(q.k==='review')return postMessage({id:q.id,k:'review',...review(q)});
  postMessage({id:q.id,k:'live',...live(q,120)});postMessage({id:q.id,k:'live',deep:true,...live(q,800)})}catch(x){postMessage({id:q.id,k:'error',m:String(x)})}};
