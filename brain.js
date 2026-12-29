// Two-player opponent. Looks only at public information: the board, both racks (every spent chip was shown) and whose choice it is.
// Each bid is solved as a simultaneous-move matrix game, so the reply is a mixed strategy that cannot be read or exploited.
const Brain=(()=>{
const F=1160,H=64,K=32,PT=[1,2,3,4,3,2,1],RM=[0,0,0,0,0,0,0];for(let i=0;i<16;i++)RM[(i>>2)+(i&3)]|=1<<i;
const PC=new Uint8Array(65536),MC=new Uint8Array(65536);
for(let m=1;m<65536;m++){PC[m]=PC[m>>1]+(m&1);let l=m,b=0;while(l){let c=l&-l;for(;;){const d=(c|(c&0x7777)<<1|(c&0xEEEE)>>1|c<<4|c>>4)&m;if(d===c)break;c=d}const k=PC[c];if(k>b)b=k;l&=~c}MC[m]=b}
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const nets=NET.map(([a,b])=>{const q=new Int8Array(bytes(a).buffer),f=new Float32Array(bytes(b).buffer),w1=new Float32Array(F*H);for(let i=0;i<F;i++)for(let j=0;j<H;j++)w1[i*H+j]=q[i*H+j]*f[i];
  let o=F;const t=n=>f.subarray(o,o+=n);return{w1,b1:t(H),w2:t(H*K),b2:t(K),w3:t(K),b3:t(1)[0]}});
const sum=(g,m)=>{let s=0;while(m){const i=31-Math.clz32(m&-m);s+=g.val[i];m&=m-1}return s};
function diff(g){const[M,O]=g.m;let d=MC[M]-MC[O];for(let r=0;r<7;r++){let a=PC[M&RM[r]],b=PC[O&RM[r]];if(a===b&&a){a=sum(g,M&RM[r]);b=sum(g,O&RM[r])}d+=a>b?PT[r]:a<b?-PT[r]:0}return d}
function term(g){const d=diff(g),x=d||PC[g.r[0]]-PC[g.r[1]]||sum(g,g.m[0])-sum(g,g.m[1]);return .9*Math.sign(x)+.1*Math.max(-1,Math.min(1,d/15))}
const h1=new Float32Array(H),h2=new Float32Array(K);let W;
function add(i,v){i*=H;if(v===1)for(let j=0;j<H;j++)h1[j]+=W[i+j];else for(let j=0;j<H;j++)h1[j]+=W[i+j]*v}
function ev(g,s){
  const p=g.ch===1?1:0,q=1-p,N=nets[s>=0?1:0],M=g.m[p],O=g.m[q],U=g.neu,E=0xFFFF&~(M|O|U);W=N.w1;h1.set(N.b1);let sd=0;
  for(let i=0;i<16;i++){if(M>>i&1)add(i*3,1);else if(O>>i&1)add(i*3+1,1);else if(U>>i&1)add(i*3+2,1)}
  for(let r=0;r<7;r++){const a=PC[M&RM[r]],b=PC[O&RM[r]],c=PC[U&RM[r]];add(48+r*125+a*25+b*5+c,1);let df=0;if(a||b){df=sum(g,M&RM[r])-sum(g,O&RM[r]);if(df)add(944+r,df*.1)}
    if(a===b&&a){add(923+r*3+(df>0?0:df<0?2:1),1);sd+=Math.sign(df)*PT[r]}else sd+=a>b?PT[r]:a<b?-PT[r]:0}
  const A=g.r[p],B=g.r[q];for(let c=0;c<12;c++){if(A>>c&1)add(951+c,1);if(B>>c&1)add(963+c,1)}
  add(975+PC[A],1);add(988+PC[B],1);add(1001+PC[E],1);add(1018+MC[M],1);add(1035+MC[O],1);add(1052+MC[M|E],1);add(1069+MC[O|E],1);
  const a=A&2047,b=B&2047;add(1086+PC[a>>(32-Math.clz32(b))],1);add(1097+PC[b>>(32-Math.clz32(a))],1);
  if(s>=0){add(1108+s,1);add(1124+MC[M|1<<s],1);add(1141+MC[O|1<<s],1)}
  add(1158,(sd+MC[M]-MC[O])*.2);if(g.ch>1)add(1159,1);
  h2.set(N.b2);const w2=N.w2;for(let j=0;j<H;j++){const v=h1[j];if(v>0)for(let l=0,k=j*K;l<K;l++)h2[l]+=w2[k+l]*v}
  let o=N.b3;for(let l=0;l<K;l++)if(h2[l]>0)o+=h2[l]*N.w3[l];o=Math.tanh(o);return p?-o:o}
let end=Infinity,cnt=0;
function solve(M,T=100){const a=M.length,b=M[0].length,z=n=>new Float64Array(n),ra=z(a),rb=z(b),sa=z(a),sb=z(b),pa=z(a),pb=z(b),w=z(b),u=z(a);
  const nz=(r,p,n)=>{let s=0;for(let i=0;i<n;i++)s+=r[i];for(let i=0;i<n;i++)p[i]=s>0?r[i]/s:1/n};
  for(let t=1;t<=T;t++){nz(ra,pa,a);w.fill(0);for(let i=0;i<a;i++)if(pa[i])for(let j=0;j<b;j++)w[j]+=pa[i]*M[i][j];
    nz(rb,pb,b);let v=0;for(let j=0;j<b;j++)v+=pb[j]*w[j];for(let j=0;j<b;j++)rb[j]=Math.max(0,rb[j]+v-w[j]);nz(rb,pb,b);
    v=0;for(let i=0;i<a;i++){let x=0;for(let j=0;j<b;j++)x+=M[i][j]*pb[j];u[i]=x;v+=pa[i]*x}for(let i=0;i<a;i++)ra[i]=Math.max(0,ra[i]+u[i]-v);
    for(let i=0;i<a;i++)sa[i]+=t*pa[i];for(let j=0;j<b;j++)sb[j]+=t*pb[j]}
  const Z=T*(T+1)/2;let v=0;for(let i=0;i<a;i++)sa[i]/=Z;for(let j=0;j<b;j++)sb[j]/=Z;for(let i=0;i<a;i++)for(let j=0;j<b;j++)v+=sa[i]*sb[j]*M[i][j];return{v,x:sa,y:sb}}
const cl=(g,a,b)=>({m:g.m.slice(),neu:g.neu,r:[a,b],ch:g.ch,val:g.val.slice()});
const lst=r=>{const o=[];for(let i=0;i<12;i++)if(r>>i&1)o.push(i);return o};
function out(g,r0,r1,s,i,j,d){
  if(!(++cnt&63)&&Date.now()>end)throw 0;
  const t=cl(g,i?r0&~(1<<i):r0,j?r1&~(1<<j):r1);
  if(i===j){if(i)return d>0?valU(t,s,d-1):ev(t,s);t.neu|=1<<s;if(t.ch>1){t.ch=0;const a=valV(t,d);t.ch=1;return(a+valV(t,d))/2}return valV(t,d)}
  const w=i===1&&j===10?0:j===1&&i===10?1:i<j?1:0;t.m[w]|=1<<s;t.val[s]=w?j:i;t.ch=w;return valV(t,d)}
function mat(g,s,d){const r0=g.r[0],r1=g.r[1],a=lst(r0),b=lst(r1),n0=r0&2047,n1=r1&2047,A=lst(n0),B=lst(n1),sa=a.length>A.length,sb=b.length>B.length;
  const M=A.map(i=>B.map(j=>out(g,r0,r1,s,i,j,d)));
  if(sb)A.forEach((i,k)=>M[k].push(Math.min(...B.map(j=>out(g,r0,n1,s,i,j,d)))));
  if(sa)M.push(B.map(j=>Math.max(...A.map(i=>out(g,n0,r1,s,i,j,d)))));
  if(sa&&sb)M[A.length].push(solve(A.map(i=>B.map(j=>out(g,n0,n1,s,i,j,d)))).v);
  return{M,a,b}}
const valU=(g,s,d)=>solve(mat(g,s,d).M).v;
function rank(g){const E=0xFFFF&~(g.m[0]|g.m[1]|g.neu),sg=g.ch?-1:1,o=[];for(let i=0;i<16;i++)if(E>>i&1)o.push([sg*ev(g,i),i]);return o.sort((a,b)=>b[0]-a[0])}
function best(g,d,top=3){const sg=g.ch?-1:1,o=rank(g);if(!d)return{v:sg*o[0][0],s:o[0][1]};let bv=-9,s=0;for(const[,i]of o.slice(0,top)){const u=sg*valU(g,i,d-1);if(u>bv){bv=u;s=i}}return{v:sg*bv,s}}
function valV(g,d){if((g.m[0]|g.m[1]|g.neu)===0xFFFF)return term(g);return d?best(g,d).v:ev(g,-1)}
const conv=G=>{const g={m:[0,0],neu:0,r:G.racks.map(r=>r.reduce((a,c)=>a|1<<c,0)),ch:G.chooser<0?2:G.chooser,val:G.val.slice()};G.own.forEach((o,i)=>{if(o>=0)g.m[o]|=1<<i;else if(o===-1)g.neu|=1<<i});return g};
let depth=0;
function deepen(f,ms){end=Infinity;let r=f(0);end=Date.now()+ms;depth=0;for(let d=1;d<=16;d++){try{r=f(d);depth=d}catch(e){if(e!==0)throw e;break}if(Date.now()>end-ms*.8)break}end=Infinity;return r}
// Lean toward punishing mistakes: assume that with chance LEAN the rival plays a plausible but imperfect bid (softmax of its payoffs), otherwise a perfect one.
let LEAN=0,TEMP=.15;
function lean(M,p){ // rows = player 0; returns the strategy of player p
  const z=solve(M,300);if(!LEAN)return p?z.y:z.x;
  const a=M.length,b=M[0].length,n=p?a:b,u=Array(n).fill(0);
  for(let i=0;i<a;i++)for(let j=0;j<b;j++)p?u[i]+=z.y[j]*M[i][j]:u[j]-=z.x[i]*M[i][j];
  const m=Math.max(...u),q=u.map(v=>Math.exp((v-m)/TEMP)),t=q.reduce((x,y)=>x+y);
  if(p){const e=Array(b).fill(0);for(let i=0;i<a;i++)for(let j=0;j<b;j++)e[j]+=q[i]/t*M[i][j];return solve(M.map(r=>r.map((v,j)=>(1-LEAN)*v+LEAN*e[j])),300).y}
  return solve(M.map(r=>{const e=r.reduce((x,v,j)=>x+v*q[j]/t,0);return r.map(v=>(1-LEAN)*v+LEAN*e)}),300).x}
function pick(x){let m=0;for(const v of x)if(v>m)m=v;const y=Array.from(x,v=>v<.03&&v<m?0:v);let r=Math.random()*y.reduce((a,b)=>a+b);for(let i=0;i<y.length;i++){r-=y[i];if(r<0)return i}return y.indexOf(Math.max(...y))}
return{
  bid(G,p,ms){const g=conv(G),e=PC[0xFFFF&~(g.m[0]|g.m[1]|g.neu)];return deepen(d=>{const{M,a,b}=mat(g,G.target,Math.min(d,e)),x=lean(M,p);return[x,p?b:a]},ms).reduce((x,c)=>c[pick(x)])},
  star(G,p,opp,ms){const g=conv(G),s=G.target;const n=[g.r[0],g.r[1]];n[p]&=2047;if(opp===11)n[1-p]&=2047;const A=lst(n[p]&2047);
    if(opp===11){const B=lst(n[1-p]);const x=deepen(d=>{const M=p?B.map(i=>A.map(j=>out(g,n[0],n[1],s,i,j,d))):A.map(i=>B.map(j=>out(g,n[0],n[1],s,i,j,d)));return lean(M,p)},ms);return A[pick(x)]}
    return deepen(d=>{const v=A.map(c=>p?-out(g,n[0],n[1],s,opp,c,d):out(g,n[0],n[1],s,c,opp,d));return A[v.indexOf(Math.max(...v))]},ms)},
  spot(G,p,ms){const g=conv(G);return deepen(d=>best(g,d,d?6:3).s,ms)},
  // Analysis from player 0's side. mode: pick | star | place. known: what each player showed (11 = star). Values are win rates in percent.
  look(G,mode,known,ms){const g=conv(G),s=G.target,e=PC[0xFFFF&~(g.m[0]|g.m[1]|g.neu)],W=v=>Math.max(0,Math.min(100,50*(v/.92+1)));
    const game=(M,a,b)=>{const z=solve(M,400);return{v:W(z.v),sides:[a.map((c,i)=>({c,f:z.x[i],v:W(b.reduce((t,_,j)=>t+z.y[j]*M[i][j],0))})),b.map((c,j)=>({c,f:z.y[j],v:100-W(a.reduce((t,_,i)=>t+z.x[i]*M[i][j],0))}))]}};
    if(mode==='place'){const q=g.ch?1:0,E=[];for(let i=0;i<16;i++)if(G.own[i]===-2)E.push(i);
      const r=deepen(d=>E.map(i=>[i,d?valU(g,i,Math.min(d-1,e)):ev(g,i)]),ms).map(([c,v])=>({c,v:q?100-W(v):W(v)})).sort((x,y)=>y.v-x.v);return{v:q?100-r[0].v:r[0].v,spots:r,by:q}}
    if(mode==='star'){const n=g.r.map(r=>r&2047),k=[known[0]===11,known[1]===11];
      if(k[0]&&k[1]){const A=lst(n[0]),B=lst(n[1]);return game(deepen(d=>A.map(i=>B.map(j=>out(g,n[0],n[1],s,i,j,Math.min(d,e)))),ms),A,B)}
      const q=k[0]?0:1,A=lst(n[q]),r=deepen(d=>A.map(c=>q?out(g,n[0],n[1],s,known[0],c,Math.min(d,e)):out(g,n[0],n[1],s,c,known[1],Math.min(d,e))),ms).map((v,i)=>({c:A[i],f:0,v:q?100-W(v):W(v)}));
      const m=r.reduce((x,y)=>y.v>x.v?y:x);m.f=1;const o={v:q?100-m.v:m.v,sides:[null,null]};o.sides[q]=r;return o}
    const t=deepen(d=>mat(g,s,Math.min(d,e)),ms);return game(t.M,t.a,t.b)},
  _:{tune(l,t){LEAN=l;TEMP=t},conv,ev,valU,best,term,get depth(){return depth}}}
})();
