// Function map: prep>ledger>stats>design>fitValue>loo/wfValue>stepwiseValue>fitOdds>tenFold/wfOdds>stepwiseOdds>calibrate>impliedValue>bootstrap>gas>farmPlan>planSize>minDeposit>build
// Token Launch Radar v7 model. Pure JS, no imports, no clock, no Math.random (seeded PRNG only).
(function () {
'use strict';
var clamp=(x,a,b)=>x<a?a:x>b?b:x;
var med=a=>{var s=a.slice().sort((x,y)=>x-y);var n=s.length;return n%2?s[(n-1)/2]:(s[n/2-1]+s[n/2])/2;};
var quant=(a,q)=>{var s=a.slice().sort((x,y)=>x-y);if(!s.length)return 0;var i=(s.length-1)*q,lo=Math.floor(i),hi=Math.ceil(i);return s[lo]+(s[hi]-s[lo])*(i-lo);};
var mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
var sd=a=>{var m=mean(a);return Math.sqrt(a.reduce((s,x)=>s+(x-m)*(x-m),0)/a.length)||1;};
var mulberry32=s=>()=>{s|=0;s=s+0x6D2B79F5|0;var t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
var fnv1a=s=>{var h=0x811c9dc5;for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,0x01000193);}return(h>>>0).toString(16).padStart(8,'0');};
function solve(A,b){var n=b.length;var M=A.map((r,i)=>r.concat([b[i]]));
  for(var c=0;c<n;c++){var p=c;for(var r=c+1;r<n;r++)if(Math.abs(M[r][c])>Math.abs(M[p][c]))p=r;var t=M[c];M[c]=M[p];M[p]=t;
    var d=M[c][c]||1e-12;for(var r2=0;r2<n;r2++){if(r2===c)continue;var f=M[r2][c]/d;for(var k=c;k<=n;k++)M[r2][k]-=f*M[c][k];}}
  return M.map((r,i)=>r[n]/(M[i][i]||1e-12));}
function bySlug(a,b){return a.slug<b.slug?-1:a.slug>b.slug?1:0;}
function byListed(a,b){var x=a.listed_at||'0000',y=b.listed_at||'0000';return x<y?-1:x>y?1:bySlug(a,b);}
var YR=365.25*864e5;
function prep(snap){var asOf=Date.parse(snap.as_of+'T00:00:00Z');
  var ages=snap.protocols.filter(p=>p.listed_at).map(p=>(asOf-Date.parse(p.listed_at+'T00:00:00Z'))/YR);
  var medAge=med(ages);
  return snap.protocols.map(p=>{var g=p.change_7d==null?0:clamp(p.change_7d/100,-0.25,0.25);
    var age=p.listed_at?(asOf-Date.parse(p.listed_at+'T00:00:00Z'))/YR:medAge;
    var token=p.gecko_id!=null||p.symbol!=null||p.mcap_usd!=null;
    var q=Object.assign({},p);q.g=g;q.age=age;q.token=token;q.priced=p.mcap_usd>0;q.w=snap.watchlist.indexOf(p.slug)>=0;return q;});}
function firstWord(name){return(name||'').toLowerCase().split(/[\s\-_.]+/)[0]||'';}
function ledger(prepped,snap){var floor=snap.floor_usd;var tokenFW={};
  prepped.forEach(p=>{if(p.token)tokenFW[firstWord(p.name)]=1;});
  var marker=/\b(wrapped|staked)\b|\sv\d+(\.\d+)?$/i;var maxNoTok={};
  prepped.forEach(p=>{if(!p.token){var fw=firstWord(p.name);if(!maxNoTok[fw]||p.tvl_usd>maxNoTok[fw])maxNoTok[fw]=p.tvl_usd;}});
  var counts={watch:0,early:0,off:0,peer:0,nocap:0,bridge:0,lst:0,cex:0,ver:0};
  prepped.forEach(p=>{var cat=p.category||'';var g;
    if(p.w)g='watch';
    else if(/bridge/i.test(cat))g='bridge';
    else if(/liquid (re)?staking/i.test(cat)||/^restaking$/i.test(cat))g='lst';
    else if(/^cex$/i.test(cat))g='cex';
    else if(p.priced)g='peer';
    else if(p.token)g='nocap';
    else{var fw=firstWord(p.name);var prod=fw.length>2&&(tokenFW[fw]||(marker.test(p.name)&&p.tvl_usd<maxNoTok[fw]));g=prod?'ver':(p.tvl_usd<floor?'early':'off');}
    p.group=g;counts[g]++;});
  return counts;}
var FEAT={size:p=>Math.log(p.tvl_usd),carry:p=>Math.log(p.tvl_usd*(1+p.g)),
  chains:p=>Math.log(Math.max(1,(p.chains||[]).length)),age:p=>p.age,growth:p=>p.g};
function statsOf(all){var o={};for(var k in FEAT){var v=all.map(FEAT[k]);o[k]={m:mean(v),s:sd(v)};}return o;}
function famList(pool,minFam){var c={};pool.forEach(p=>{if(p.category)c[p.category]=(c[p.category]||0)+1;});
  return Object.keys(c).filter(k=>c[k]>=minFam).sort();}
function design(rows,terms,fams,st){return rows.map(p=>{var r=[1];
  terms.forEach(t=>{if(t!=='fam')r.push((FEAT[t](p)-st[t].m)/st[t].s);});
  fams.forEach(f=>r.push(p.category===f?1:0));return r;});}
function ridge(X,y,w,lam,pen){var d=X[0].length;var A=[],b=[];
  for(var a=0;a<d;a++){A.push(new Array(d).fill(0));b.push(0);}
  for(var i=0;i<X.length;i++){var xi=X[i],wi=w[i];
    for(var a2=0;a2<d;a2++){b[a2]+=wi*xi[a2]*y[i];for(var c=0;c<d;c++)A[a2][c]+=wi*xi[a2]*xi[c];}}
  for(var a3=0;a3<d;a3++)A[a3][a3]+=lam*pen[a3];
  return solve(A,b);}
function winsorY(train){var r=train.map(p=>Math.log(p.mcap_usd/p.tvl_usd));
  var lo=quant(r,0.05),hi=quant(r,0.95);
  return train.map((p,i)=>Math.log(p.tvl_usd)+clamp(r[i],lo,hi));}
function fitValue(train,terms,st,iters,ff){var fams=terms.indexOf('fam')>=0?(ff||famList(train,5)):[];var X=design(train,terms,fams,st);var y=winsorY(train);
  var pen=[0].concat(terms.filter(t=>t!=='fam').map(()=>1),fams.map(()=>8));
  var w=train.map(()=>1);var beta=null;
  for(var it=0;it<iters;it++){beta=ridge(X,y,w,3,pen);
    var e=y.map((yi,i)=>yi-X[i].reduce((s,x,j)=>s+x*beta[j],0));
    var h=0.3*(med(e.map(Math.abs))/0.6745);
    w=e.map(ei=>Math.abs(ei)<=h?1:h/Math.abs(ei));}
  return{beta:beta,terms:terms,fams:fams};}
function predValue(p,fit,st){var x=[1];fit.terms.forEach(t=>{if(t!=='fam')x.push((FEAT[t](p)-st[t].m)/st[t].s);});
  fit.fams.forEach(f=>x.push(p.category===f?1:0));
  return x.reduce((s,v,i)=>s+v*fit.beta[i],0);}
function looValue(peers,terms,st,ff){var res=[];var looPred={};
  for(var i=0;i<peers.length;i++){var tr=peers.filter((_,j)=>j!==i);
    var f=fitValue(tr,terms,st,12,ff);var pr=predValue(peers[i],f,st);looPred[peers[i].slug]=pr;
    res.push(pr-Math.log(peers[i].mcap_usd));}
  return{res:res,miss:Math.exp(med(res.map(Math.abs))),looPred:looPred};}
function chunkBounds(n){var b=[];for(var k=0;k<=6;k++)b.push(Math.floor(k*n/6));return b;}
function wfValue(peers,terms,st,ff){var s=peers.slice().sort(byListed);var n=s.length;var cb=chunkBounds(n);var res=[];
  for(var f=1;f<=5;f++){var tr=s.slice(0,cb[f]);var te=s.slice(cb[f],cb[f+1]);
    var fit=fitValue(tr,terms,st,12,ff);te.forEach(p=>res.push(predValue(p,fit,st)-Math.log(p.mcap_usd)));}
  return{res:res,miss:Math.exp(med(res.map(Math.abs)))};}
function flatValue(peers,mode){var s=peers.slice().sort(byListed);var n=s.length;var cb=chunkBounds(n);var res=[];
  if(mode==='loo'){peers.forEach((p,i)=>{var o=peers.filter((_,j)=>j!==i).map(q=>Math.log(q.mcap_usd/q.tvl_usd));
      res.push(Math.log(p.tvl_usd)+med(o)-Math.log(p.mcap_usd));});}
  else{for(var f=1;f<=5;f++){var tr=s.slice(0,cb[f]);var m=med(tr.map(q=>Math.log(q.mcap_usd/q.tvl_usd)));
      s.slice(cb[f],cb[f+1]).forEach(p=>res.push(Math.log(p.tvl_usd)+m-Math.log(p.mcap_usd)));}}
  return Math.exp(med(res.map(Math.abs)));}
function stepwise(ev,order,start,baseRow,cand,label,k1,k2,startLabel){
  var table=[baseRow],terms=start.slice(),cur=ev(terms),tested={};
  if(startLabel)table.push(Object.assign({term:startLabel},cur,{state:'kept'}));
  for(;;){var added=false;
    for(var ci=0;ci<order.length;ci++){var c=order[ci];
      if(terms.indexOf(c)>=0)continue;
      var t2=cand(terms,c);if(!t2)continue;
      var sc=ev(t2);tested[c]=sc;
      if(sc[k1]<cur[k1]&&sc[k2]<cur[k2]){terms=t2;cur=sc;table.push(Object.assign({term:label(terms,c)},sc,{state:'kept'}));added=true;break;}}
    if(!added)break;}
  order.forEach(c=>{if(terms.indexOf(c)>=0)return;if(!cand(terms,c))return;if(tested[c])table.push(Object.assign({term:label(null,c)},tested[c],{state:'not kept'}));});
  return{table:table,terms:terms,final:cur};}
function stepwiseValue(peers,st){
  var fams=famList(peers,5);
  var ev=t=>({loo:looValue(peers,t,st,fams).miss,wf:wfValue(peers,t,st,fams).miss});
  var flat={loo:flatValue(peers,'loo'),wf:flatValue(peers,'wf')};
  var cand=(terms,c)=>{
    if(c==='growth'&&terms.indexOf('carry')>=0)return null;
    if(c==='carry'&&terms.indexOf('growth')>=0)return null;
    return c==='carry'?(terms.indexOf('size')>=0?terms.map(t=>t==='size'?'carry':t):terms.concat(['carry'])):terms.concat([c]);};
  var out=stepwise(ev,['chains','age','fam','growth','carry'],['size'],{term:'flat',loo:flat.loo,wf:flat.wf,state:'baseline'},cand,(terms,c)=>c==='carry'?'size → carry':'+ '+c,'loo','wf','+ size');
  out.flat=flat;return out;}
function fitOdds(pool,terms,st,iters,ff){var fams=terms.indexOf('fam')>=0?(ff||famList(pool,8)):[];var X=design(pool,terms,fams,st);
  var y=pool.map(p=>p.token?1:0);var d=X[0].length;var beta=new Array(d).fill(0);
  for(var it=0;it<iters;it++){var g=new Array(d).fill(0);var H=[];
    for(var a=0;a<d;a++)H.push(new Array(d).fill(0));
    for(var i=0;i<X.length;i++){var xi=X[i];var z=0;for(var j=0;j<d;j++)z+=xi[j]*beta[j];
      var pr=1/(1+Math.exp(-clamp(z,-30,30)));var r=pr-y[i];var w=pr*(1-pr);
      for(var a2=0;a2<d;a2++){g[a2]+=xi[a2]*r;for(var c=0;c<d;c++)H[a2][c]+=w*xi[a2]*xi[c];}}
    for(var a3=1;a3<d;a3++){g[a3]+=beta[a3];H[a3][a3]+=1;}
    var delta=solve(H,g);for(var j2=0;j2<d;j2++)beta[j2]-=delta[j2];}
  return{beta:beta,terms:terms,fams:fams};}
function predOdds(p,fit,st){var x=[1];fit.terms.forEach(t=>{if(t!=='fam')x.push((FEAT[t](p)-st[t].m)/st[t].s);});
  fit.fams.forEach(f=>x.push(p.category===f?1:0));
  var z=x.reduce((s,v,i)=>s+v*fit.beta[i],0);return 1/(1+Math.exp(-clamp(z,-30,30)));}
function bscore(te,fit,rate,st){var ss=0,bs=0;te.forEach(p=>{var pr=predOdds(p,fit,st);var y=p.token?1:0;ss+=(pr-y)*(pr-y);bs+=(rate-y)*(rate-y);});return[ss,bs,te.length];}
function tenFoldOdds(pool,terms,st,ff){var s=pool.slice().sort(bySlug);var ss=0,sn=0,bs=0;
  for(var f=0;f<10;f++){var te=s.filter((_,i)=>i%10===f);var tr=s.filter((_,i)=>i%10!==f);
    var fit=fitOdds(tr,terms,st,8,ff);var rate=mean(tr.map(p=>p.token?1:0));
    var r=bscore(te,fit,rate,st);ss+=r[0];bs+=r[1];sn+=r[2];}
  return{ten:ss/sn,base:bs/sn};}
function wfOdds(pool,terms,st,ff){var s=pool.slice().sort(byListed);var n=s.length;var cb=chunkBounds(n);var ss=0,sn=0,bs=0;
  for(var f=1;f<=5;f++){var tr=s.slice(0,cb[f]);var te=s.slice(cb[f],cb[f+1]);
    var fit=fitOdds(tr,terms,st,8,ff);var rate=mean(tr.map(p=>p.token?1:0));
    var r=bscore(te,fit,rate,st);ss+=r[0];bs+=r[1];sn+=r[2];}
  return{wf:ss/sn,base:bs/sn};}
function stepwiseOdds(pool,st){
  var fams=famList(pool,8);
  var ev=t=>{var a=tenFoldOdds(pool,t,st,fams);var b=wfOdds(pool,t,st,fams);return{ten:a.ten,wf:b.wf,baseTen:a.base,baseWf:b.base};};
  var base=ev([]);
  var out=stepwise(ev,['age','fam','growth','size','chains'],[],{term:'base rate',ten:base.baseTen,wf:base.baseWf,state:'baseline'},(terms,c)=>terms.concat([c]),(terms,c)=>'+ '+c,'ten','wf',null);
  out.base={ten:base.baseTen,wf:base.baseWf};return out;}
function calibrate(looRes,wfRes,bands){var n=looRes.length;var A=[],B=[];
  for(var i=0;i<n;i++)(i%2===0?A:B).push(looRes[i]);
  var cov=(res,b)=>[res.filter(e=>e>=b.q25&&e<=b.q75).length/res.length,res.filter(e=>e>=b.q10&&e<=b.q90).length/res.length];
  var qb=r=>({q10:quant(r,0.10),q25:quant(r,0.25),q75:quant(r,0.75),q90:quant(r,0.90)});
  var bA=qb(A),bB=qb(B);
  var ab=cov(B,bA),ba=cov(A,bB),wf=cov(wfRes,bands);
  return{splitHalf25:(ab[0]+ba[0])/2,splitHalf90:(ab[1]+ba[1])/2,wf25:wf[0],wf90:wf[1],
    within3:looRes.filter(e=>Math.abs(e)<=Math.log(3)).length/n};}
function impliedOf(p,vfit,ofit,st,bands){var lv=Math.exp(predValue(p,vfit,st));var od=predOdds(p,ofit,st);
  var imp=Math.max(1,Math.round(lv*od));var r={launch:lv,odds:od,implied:imp};
  ['10','25','75','90'].forEach(q=>r['p'+q]=Math.max(1,Math.round(imp*Math.exp(bands['q'+q]))));
  return r;}
function bootstrap(peers,pool,ranked,vTerms,oTerms,st,bands,ownRank){
  var famsV=famList(peers,5);var famsO=famList(pool,8);
  var rnd=mulberry32(20261114);var R=200;var ranks={};ranked.forEach(r=>ranks[r.slug]=[]);
  var coV=[],coO=[];var NB=20;
  for(var b=0;b<R;b++){var vp=[];for(var i=0;i<peers.length;i++)vp.push(peers[Math.floor(rnd()*peers.length)]);
    var op=[];for(var i2=0;i2<pool.length;i2++)op.push(pool[Math.floor(rnd()*pool.length)]);
    var vf=fitValue(vp,vTerms,st,12,famsV);var of=fitOdds(op,oTerms,st,12,famsO);
    coV.push(vf.beta);coO.push(of.beta);
    var im=ranked.map(p=>({slug:p.slug,imp:impliedOf(p,vf,of,st,bands).implied}));
    im.sort((a,b2)=>b2.imp-a.imp||(a.slug<b2.slug?-1:1));
    im.forEach((x,i)=>ranks[x.slug].push(i+1));}
  var se=a=>{var m=mean(a);return Math.sqrt(a.reduce((s,x)=>s+(x-m)*(x-m),0)/a.length);};
  var range={},hist={};
  ranked.forEach(r=>{var rs=ranks[r.slug];
    range[r.slug]={min:Math.min.apply(null,[ownRank[r.slug]].concat(rs)),max:Math.max.apply(null,[ownRank[r.slug]].concat(rs))};
    var h=new Array(NB).fill(0);rs.forEach(rk=>{var bi=Math.min(NB-1,Math.floor((rk-1)/Math.ceil(ranked.length/NB)));h[bi]++;});
    hist[r.slug]=h;});
  return{range:range,hist:hist,seV:coV[0].map((_,j)=>se(coV.map(c=>c[j]))),
    seO:coO[0].map((_,j)=>se(coO.map(c=>c[j])))};
}
var GAS={Ethereum:1.5,Bitcoin:2,Tron:0.6,Arbitrum:0.1,Base:0.08,Optimism:0.1,Solana:0.05,Binance:0.1,Polygon:0.05,
  Avalanche:0.15,Sui:0.05,Aptos:0.05,Sonic:0.05,Hyperliquid:0.05,'Hyperliquid L1':0.05,Monad:0.05,Plasma:0.05,Mantle:0.08,Linea:0.1,Scroll:0.1};
var LADDER=[250,500,1000,2500,5000,10000,25000,50000];
function cheapest(p){var best=null;(p.chains||[]).forEach(c=>{var g=GAS[c]!=null?GAS[c]:0.2;if(!best||g<best.g)best={chain:c,g:g};});
  return best||{chain:'Ethereum',g:1.5};}
function enterAction(cat){var c=(cat||'').toLowerCase();
  if(/lending|cdp|credit/.test(c))return['supply USDC, borrow ≤30% LTV',2];
  if(/dex|liquidity|amm/.test(c))return['deepest stable pool + one round-trip swap',4];
  if(/derivative|perp|option|prediction/.test(c))return['LP vault or equal long/short 1x',3];
  if(/rwa/.test(c))return['identity checks then subscribe',2];
  if(/stak|collateral|restak|bitcoin/.test(c))return['stake via its own pool',2];
  if(/curator|allocat|yield|vault|farm|index/.test(c))return['largest stable vault; read curator, fees, queue',2];
  if(/chain|payment/.test(c))return['bridge in, native stable pool, weekly payment',3];
  if(/basis|synthetic|stable/.test(c))return['mint at par and stake',3];
  return['largest stablecoin vault',2];}
function fmt$(x){return x>=1e9?'$'+(x/1e9).toFixed(2)+'B':x>=1e6?'$'+(x/1e6).toFixed(2)+'M':x>=1e3?'$'+(x/1e3).toFixed(1)+'K':'$'+x.toFixed(0);}
function planSize(tvl){var raw=clamp(tvl*0.0002,1000,50000);var r=1000;
  LADDER.forEach(l=>{if(l>=1000&&l<=raw)r=l;});return r;}
function farmPlan(p,imp,o){var ch=cheapest(p);var g=ch.g;var dep=o.deposit;var W=o.weeks;var sh=o.share;
  var bridge=ch.chain==='Ethereum'?0:2+0.0005*dep;
  var ea=enterAction(p.category);var act=ea[0],etx=ea[1];
  var tx=1+etx+W+2;var gas=tx*g;var total=gas+bridge;
  var drop=imp*sh*dep/(p.tvl_usd+dep);
  var mins=15+15+15+10+5+W*5+5+20;var hours=mins/60;var net=drop-total;var neth=net/hours;
  var tbill=dep*0.04*W/52;
  var verdict=net>0&&neth>=25?'FARM':net>0?'MARGINAL':'SKIP';
  var m=x=>'$'+x.toFixed(2);
  var steps=[
    {day:'Day 0',text:'Verify: open '+p.name+'’s official docs, match every contract address on '+ch.chain+'; never sign a DM approval.',cost:0,mins:15},
    {day:'Day 0',text:'Fund: move '+fmt$(dep)+' USDC to a fresh wallet on '+ch.chain+' (bridge in '+m(bridge/2)+').',cost:bridge/2+g,mins:15},
    {day:'Day 0',text:'Enter: '+act+' with '+fmt$(dep)+'.',cost:etx*g,mins:15},
    {day:'Day 0',text:'Record: log date, amount, tx hashes and wallet in a sheet.',cost:0,mins:10},
    {day:'Day 1',text:'Risk cap: keep the position at '+fmt$(dep)+'; '+p.name+' records no token on DefiLlama, so any drop is the model’s estimate, not a promise.',cost:0,mins:5},
    {day:'Weekly ×'+W,text:'Monitor: check the position and '+p.name+'’s TVL ('+fmt$(p.tvl_usd)+' today); claim once.',cost:W*g,mins:W*5},
    {day:'Any day',text:'Exit rule: if TVL falls more than '+o.exitRule+'% in one week, withdraw that day.',cost:0,mins:5},
    {day:'Day '+(W*7),text:'Exit: withdraw, bridge back ('+m(bridge/2)+') and close the sheet with the final balance.',cost:2*g+bridge/2,mins:20},
    {day:'Budget',text:'All in: gas '+m(gas)+' ('+tx+' tx) + bridge '+m(bridge)+' = '+m(total)+'; 4% T-bill for '+W+' wk: '+m(tbill)+' (benchmark).',cost:0,mins:0}];
  return{steps:steps,gas:gas,bridge:bridge,totalCost:total,totalMins:mins,hours:hours,drop:drop,net:net,
    netPerHour:neth,verdict:verdict,tx:tx,deposit:dep,weeks:W,share:sh,tbill:tbill,chain:ch.chain,gasPerTx:g};}
function minDeposit(p,imp,share,weeks,exitRule){var best=null;
  for(var i=0;i<LADDER.length;i++){var d=LADDER[i];
    var pl=farmPlan(p,imp,{deposit:d,share:share,weeks:weeks,exitRule:exitRule});
    if(pl.verdict==='FARM')return{d:d,plan:pl};
    if(!best||pl.netPerHour>best.plan.netPerHour)best={d:d,plan:pl};}
  return best;}
function build(snap,opts){opts=opts||{};
  var prepped=prep(snap);var led=ledger(prepped,snap);var st=statsOf(prepped);
  var peers=prepped.filter(p=>p.group==='peer');
  var pool=prepped.filter(p=>['watch','early','off','peer','nocap'].indexOf(p.group)>=0);
  var ranked=prepped.filter(p=>['watch','early','off'].indexOf(p.group)>=0);
  var exitRule=Math.round(-quant(prepped.filter(p=>p.change_7d!=null).map(p=>p.change_7d),0.10));
  var vTerms=opts.vTerms||['carry'];var oTerms=opts.oTerms||['age','fam','growth','size'];
  var vStep=null,oStep=null,bands=opts.bands||null,cal=null,loo=null,wf=null,boot=null;
  if(!opts.fast){
    vStep=stepwiseValue(peers,st);oStep=stepwiseOdds(pool,st);vTerms=vStep.terms;oTerms=oStep.terms;
    var peersSorted=peers.slice().sort(bySlug);
    loo=looValue(peersSorted,vTerms,st,famList(peers,5));wf=wfValue(peers,vTerms,st,famList(peers,5));
    bands={q10:quant(loo.res,0.10),q25:quant(loo.res,0.25),q75:quant(loo.res,0.75),q90:quant(loo.res,0.90)};
    cal=calibrate(loo.res,wf.res,bands);
  }
  var vFit=fitValue(peers,vTerms,st,12,famList(peers,5));var oFit=fitOdds(pool,oTerms,st,12,famList(pool,8));
  var rows=ranked.map(p=>{var im=impliedOf(p,vFit,oFit,st,bands);
    return{slug:p.slug,name:p.name,group:p.group,category:p.category,chains:p.chains,tvl_usd:p.tvl_usd,
      change_7d:p.change_7d,age:p.age,listed_at:p.listed_at,launch_value_usd:Math.round(im.launch),odds:im.odds,
      implied_value_usd:im.implied,p10:im.p10,p25:im.p25,p75:im.p75,p90:im.p90};});
  rows.sort((a,b)=>b.implied_value_usd-a.implied_value_usd||bySlug(a,b));
  rows.forEach((r,i)=>r.rank=i+1);
  var bySlugMap={};prepped.forEach(p=>bySlugMap[p.slug]=p);
  var ownRank={};rows.forEach(r=>ownRank[r.slug]=r.rank);
  if(!opts.fast)boot=bootstrap(peers,pool,ranked,vTerms,oTerms,st,bands,ownRank);
  var counts={FARM:0,MARGINAL:0,SKIP:0};
  rows.forEach(r=>{var p=bySlugMap[r.slug];
    var pl=farmPlan(p,r.implied_value_usd,{deposit:planSize(p.tvl_usd),share:0.07,weeks:12,exitRule:exitRule});
    r.farm_steps=pl.steps.map(s=>s.day+' · '+s.text+' Cost: $'+s.cost.toFixed(2)+' · Time: '+s.mins+' min');
    if(boot){r.rank_min=boot.range[r.slug].min;r.rank_max=boot.range[r.slug].max;}
    counts[pl.verdict]++;});
  var checksum=fnv1a(rows.map(r=>r.slug+'|'+r.rank+'|'+r.implied_value_usd).join('\n'));
  var model={ledger:led,exitRule:exitRule,counts:counts,
    value:vStep?{flat:vStep.flat,steps:vStep.table,terms:vStep.terms,final:vStep.final,beta:vFit.beta,fams:vFit.fams}:null,
    odds:oStep?{base:oStep.base,steps:oStep.table,terms:oStep.terms,final:oStep.final,beta:oFit.beta,fams:oFit.fams}:null,
    bands:bands,cal:cal,looPred:loo?loo.looPred:null,
    bootHist:boot?boot.hist:null,seV:boot?boot.seV:null,seO:boot?boot.seO:null,
    totalImplied:rows.reduce((s,r)=>s+r.implied_value_usd,0),
    totalTvl:rows.reduce((s,r)=>s+r.tvl_usd,0)};
  return{rows:rows,ledger:led,counts:counts,model:model,checksum:checksum,exitRule:exitRule,
    vFit:vFit,oFit:oFit,stats:st,bands:bands,prepped:prepped};}
var api={prep,ledger,statsOf,famList,fitValue,fitOdds,predValue,predOdds,
  looValue,wfValue,stepwiseValue,stepwiseOdds,calibrate,
  impliedOf,bootstrap,farmPlan,planSize,minDeposit,
  cheapest,enterAction,build,fnv1a,med,quant,fmt$,GAS,LADDER};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
if(typeof window!=='undefined')window.Radar=api;
})();
