// Rules, scoring and the standard computer player
const S=11,PT=[1,2,3,4,3,2,1],ROW=[],NB=[],CELLS=[[],[],[],[],[],[],[]];
for(let i=0;i<16;i++){const a=i>>2,b=i&3;ROW[i]=a+b;CELLS[a+b].push(i);NB[i]=[a>0&&i-4,a<3&&i+4,b>0&&i-1,b<3&&i+1].filter(x=>x!==false)}
const rnd=n=>Math.floor(Math.random()*n);
function fresh(n){return{n,own:Array(16).fill(-2),val:Array(16).fill(0),racks:Array.from({length:n},()=>[0,1,2,3,4,5,6,7,8,9,10,S]),target:rnd(2)?3:12,chooser:-1,round:1,phase:'bid',last:null,log:[]}}
const copy=G=>({n:G.n,own:G.own.slice(),val:G.val.slice(),racks:G.racks.map(r=>r.slice()),target:G.target,chooser:G.chooser});
function spend(G,p,c){if(c===0)return;const r=G.racks[p],i=r.indexOf(c);if(i>=0)r.splice(i,1)}
function winners(act,v){const has=x=>act.some(p=>v[p]===x);let m=Math.max(...act.map(p=>v[p]));if(m===0)return[];if(m===10&&has(1))m=1;return act.filter(p=>v[p]===m)}
function score(G){
  const n=G.n,rows=Array(n).fill(0),grp=Array(n).fill(0),rw=[];
  for(let r=0;r<7;r++){let best=-1,bc=0,bs=0,tie=false;
    for(let p=0;p<n;p++){let c=0,s=0;for(const i of CELLS[r])if(G.own[i]===p){c++;s+=G.val[i]}
      if(c&&(c>bc||c===bc&&s>bs)){best=p;bc=c;bs=s;tie=false}else if(c&&c===bc&&s===bs)tie=true}
    if(best>=0&&!tie){rows[best]+=PT[r];rw[r]=best}else rw[r]=-1}
  const seen=Array(16).fill(false);
  for(let i=0;i<16;i++)if(!seen[i]&&G.own[i]>=0){const p=G.own[i],q=[i];seen[i]=true;for(let k=0;k<q.length;k++)for(const j of NB[q[k]])if(!seen[j]&&G.own[j]===p){seen[j]=true;q.push(j)}if(q.length>grp[p])grp[p]=q.length}
  return{rows,grp,rw,tot:rows.map((x,p)=>x+grp[p])}}
function champs(G){const t=score(G).tot,k=t.map((x,p)=>(G.quit&&G.quit.includes(p)?-1e9:0)+x*1e6+G.racks[p].length*1e3+G.val.reduce((s,v,i)=>s+(G.own[i]===p?v:0),0)),m=Math.max(...k);return k.flatMap((x,p)=>x===m?[p]:[])}
function need(G,p,s){
  const c=[0,0,0,0];let e=0;for(const i of CELLS[ROW[s]]){const o=G.own[i];if(o===-2)e++;else if(o>=0)c[o]++}
  let o=0;for(let q=0;q<G.n;q++)if(q!==p&&c[q]>o)o=c[q];
  let v=(o>c[p]+e||c[p]>o+e)?0:PT[ROW[s]]/e,th=0;const a=[0,0,0,0];
  for(const j of NB[s])if(G.own[j]>=0)a[G.own[j]]++;
  for(let q=0;q<G.n;q++)if(q!==p&&a[q]>th)th=a[q];
  return v+a[p]*.8+th*.35+.15}
function policy(G,p){const r=G.racks[p];let f=need(G,p,G.target)/3.8+(Math.random()-.5)*.6;f=Math.max(0,Math.min(1,f));return r[Math.round(f*(r.length-1))]}
function starPolicy(G,p,known){
  const r=G.racks[p].filter(c=>c!==S),m=Math.max(0,...known);
  if(m===10&&r.includes(1))return 1;
  const w=r.filter(c=>c>m&&!(c===10&&known.includes(1)));return w.length?w[0]:0}
function claim(G,w,v){if(w<0){G.own[G.target]=-1;if(G.chooser<0)G.chooser=rnd(G.n)}else{G.own[G.target]=w;G.val[G.target]=v;G.chooser=w}}
function simBattle(G,act,pre,rep){
  for(;;){const v={};
    for(const p of act)v[p]=pre&&p in pre?pre[p]:policy(G,p);
    const st=act.filter(p=>v[p]===S);
    if(st.length){const kn=act.filter(p=>v[p]!==S).map(p=>v[p]);for(const p of st){v[p]=rep&&p in rep?rep[p]:starPolicy(G,p,kn);spend(G,p,S)}}
    for(const p of act)spend(G,p,v[p]);
    const w=winners(act,v);
    if(!w.length)return claim(G,-1);if(w.length===1)return claim(G,w[0],v[w[0]]);
    act=w;pre=rep=null}}
function bestSpot(G,p){let b=-1,bv=-1;for(let i=0;i<16;i++)if(G.own[i]===-2){const v=need(G,p,i)+Math.random()*.6;if(v>bv){bv=v;b=i}}return b}
function rollout(G,me){
  for(;;){const s=bestSpot(G,G.chooser);if(s<0)break;G.target=s;simBattle(G,G.racks.map((_,p)=>p))}
  const t=score(G).tot;let o=0;t.forEach((x,p)=>{if(p!==me&&x>o)o=x});
  return(champs(G).includes(me)?1:0)+.03*(t[me]-o)}
function search(cands,sim,ms){
  if(cands.length<2)return cands[0];
  const t=cands.map(()=>0),end=Date.now()+ms;let k=0;
  do{cands.forEach((c,i)=>t[i]+=sim(c));k++}while(Date.now()<end||k<8);
  return cands[t.indexOf(Math.max(...t))]}
function aiBid(G,p,act,lv,ms=220){if(!lv)return policy(G,p);
  return search(G.racks[p].slice(),c=>{const H=copy(G);simBattle(H,act,{[p]:c});return rollout(H,p)},ms)}
function aiStar(G,p,act,v,lv,ms=220){
  const kn=act.filter(q=>v[q]!==S).map(q=>v[q]);if(!lv)return starPolicy(G,p,kn);
  return search(G.racks[p].filter(c=>c!==S),c=>{const H=copy(G);simBattle(H,act,v,{[p]:c});return rollout(H,p)},ms)}
function aiSpot(G,p,lv,ms=220){if(!lv)return bestSpot(G,p);
  const e=G.own.flatMap((o,i)=>o===-2?[i]:[]);
  return search(e,s=>{const H=copy(G);H.target=s;simBattle(H,G.racks.map((_,q)=>q));return rollout(H,p)},ms)}
