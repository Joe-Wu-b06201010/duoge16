// Ranked computer opponents, two players only. Each uses a fixed amount of work, so it plays the same on any phone.
// elo: measured by a round robin between the seven; it never moves, which is what anchors everyone else's rating.
const Bots=(()=>{
const any=a=>a[rnd(a.length)],free=G=>G.own.flatMap((o,i)=>o===-2?[i]:[]);
const wild={bid:(G,p)=>any(G.racks[p]),star:(G,p)=>any(G.racks[p].filter(c=>c!==S)),spot:G=>any(free(G))};
const calm={bid:(G,p)=>policy(G,p),star:(G,p,act,v)=>starPolicy(G,p,act.filter(q=>v[q]!==S).map(q=>v[q])),spot:(G,p)=>bestSpot(G,p)};
const hot={...calm,bid(G,p){const r=G.racks[p],f=Math.max(0,Math.min(1,need(G,p,G.target)/3.8+.28+(Math.random()-.5)*.5));return r[Math.round(f*(r.length-1))]},spot:(G,p)=>free(G).sort((a,b)=>PT[ROW[b]]-PT[ROW[a]]||Math.random()-.5)[0]};
const solved=ms=>({bid:(G,p)=>Brain.bid(G,p,ms),star:(G,p,act,v)=>Brain.star(G,p,v[1-p],ms),spot:(G,p)=>Brain.spot(G,p,ms)});
// Plays like a, but slips into b now and then.
const mix=(a,b,q)=>Object.fromEntries(['bid','star','spot'].map(k=>[k,(...x)=>(Math.random()<q?b:a)[k](...x)]));
const king=solved(self.BOTMS||150);
return[
  {e:'🎲',n:'隨緣仔',t:'閉著眼睛亂出',elo:800,...wild},
  {e:'🐣',n:'小菜鳥',t:'懂一點，常常手滑',elo:880,...mix(calm,wild,.4)},
  {e:'🙂',n:'路人甲',t:'四平八穩，不太會變通',elo:950,...calm},
  {e:'🔥',n:'衝動哥',t:'有格就搶，大牌花很快',elo:970,...hot},
  {e:'🧮',n:'算牌師',t:'算得到，但一半時間會分心',elo:1050,...mix(king,calm,.5)},
  {e:'🧊',n:'冷面教頭',t:'很少出錯，偶爾手軟',elo:1140,...mix(king,calm,.2)},
  {e:'👑',n:'格王',t:'混合策略，抓不到規律',elo:1250,...king}]})();
