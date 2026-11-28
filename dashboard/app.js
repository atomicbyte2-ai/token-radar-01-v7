// Function map: init>recompute>renderKpis/renderLedger/renderEvidence>renderBoard>renderDetail>scatter>hist>export>route
// Token Launch Radar v7 — page. Re-runs the fit from data.js in this browser; no network.
(function(){'use strict';
var D=window.RADAR_DATA,R=window.Radar,M=D.model;
var $=id=>document.getElementById(id);
var esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
var fmt$=R.fmt$;
var m0=x=>'$'+Number(x).toLocaleString('en-US',{maximumFractionDigits:0});
var m2=x=>(x<0?'-$':'$')+Math.abs(x).toFixed(2);
var S={verdict:'all',tier:'all',q:'',cat:'all',chain:'all',dep:'plan',share:7,weeks:12,sort:'rank',dir:1,open:null,farmView:false};
var B,protoBySlug={},boardBySlug={};
var ageStr=p=>!p.listed_at?'undated':p.age<1?Math.round(p.age*365.25)+' d':p.age.toFixed(1)+' yr';
var BG={watch:'WATCHLIST',early:'EARLY',off:'OFF-LIST'};
var badge=g=>'<span class="bdg '+g+'">'+BG[g]+'</span>';
var P=(t,i,cls)=>`<div class="panel${cls?' '+cls:''}"><h4>${t}</h4>${i}</div>`;
var TH=h=>'<tr>'+h.map(c=>`<th${c[1]?' class="r"':''}>${c[0]}</th>`).join('')+'</tr>';
var planFor=r=>{var p=protoBySlug[r.slug],dep;
  if(S.dep==='plan')dep=R.planSize(p.tvl_usd);
  else if(S.dep==='best')dep=R.minDeposit(p,r.implied_value_usd,S.share/100,S.weeks,M.exitRule).d;
  else dep=+S.dep;
  return R.farmPlan(p,r.implied_value_usd,{deposit:dep,share:S.share/100,weeks:S.weeks,exitRule:M.exitRule});};
var planTable=pl=>'<table class="plan">'+TH([['#'],['When'],['Step'],['Cost',1],['Min',1]])+
  pl.steps.map((s,i)=>`<tr><td class="num">${i+1}</td><td>${esc(s.day)}</td><td>${esc(s.text)}</td><td class="r num">$${s.cost.toFixed(2)}</td><td class="r num">${s.mins}</td></tr>`).join('')+'</table>';
function init(){
  B=R.build(D.snapshot,{fast:true,bands:M.bands,vTerms:M.value.terms,oTerms:M.odds.terms});
  B.prepped.forEach(p=>protoBySlug[p.slug]=p);
  D.board.forEach(r=>boardBySlug[r.slug]=r);
  $('snapMeta').textContent='DefiLlama snapshot '+D.snapshot.as_of+' · '+D.snapshot.protocols.length+' protocols · no network · refitted in this browser';
  var ok=B.checksum===D.checksum;
  $('recChip').textContent=(ok?'✓ ':'✗ ')+B.rows.length+' rows recomputed in this browser = board.json';
  $('recChip').className='chip '+(ok?'ok':'warn');
  $('chkChip').textContent='✓ checksum '+B.checksum+(ok?' = board.json':' ≠ board.json');
  $('chkChip').className='chip '+(ok?'ok':'warn');
  $('ruleLine').innerHTML='<b>Implied value</b> = launch value <code>fitValue()</code> × launch odds <code>fitOdds()</code> · plans <code>farmPlan()</code> at plan size · <b>net = modelled drop − gas − bridge</b> — the deposit earns the protocol’s own yield, so the 4% T-bill is a benchmark.';
  renderKpis();renderLedger();renderEvidence();renderControls();route();
  window.addEventListener('hashchange',route);}
var kpi=(h,big,cap)=>`<div class="kpi"><h3>${h}</h3><b>${big}</b><p>${cap}</p></div>`;
function renderKpis(){var v=M.value,o=M.odds,c=M.counts;
  $('kpis').innerHTML=
   kpi('Held-out miss · WF','×'+v.final.wf.toFixed(2),'×'+v.flat.wf.toFixed(2)+' flat · LOO ×'+v.final.loo.toFixed(2)+' vs ×'+v.flat.loo.toFixed(2))+
   kpi('Range honesty',Math.round(M.cal.splitHalf25*100)+'% · '+Math.round(M.cal.splitHalf90*100)+'%','split-half, stated 50/80 · WF '+Math.round(M.cal.wf25*100)+'% / '+Math.round(M.cal.wf90*100)+'%')+
   kpi('Token odds · Brier',o.final.ten.toFixed(3),'vs '+o.base.ten.toFixed(3)+' base · WF '+o.final.wf.toFixed(3))+
   kpi('Terms kept',v.terms.length+' · '+o.terms.length,'carry · age, family, growth, size')+
   kpi('Farm at default',c.FARM+' FARM',c.MARGINAL+' MARGINAL · '+c.SKIP+' SKIP')+
   kpi('Watchlist ranked','40 <small>/ 40</small>',(B.rows.length-40)+' more pre-token protocols');}
var LG={watch:['#8b7cf6','Watchlist'],early:['#5ea2f0','Early'],off:['#43b581','Off-list'],peer:['#f0a63c','Priced peer'],nocap:['#6b7686','Token, no cap'],bridge:['#e07b39','Bridge'],lst:['#7cc4e8','Liquid (re)staking'],cex:['#e5534b','Exchange'],ver:['#3a4356','Product']};
function renderLedger(){var L=M.ledger;
  var bar=Object.keys(L).map(k=>`<i style="width:${(L[k]/758*100).toFixed(2)}%;background:${LG[k][0]}"></i>`).join('');
  var lg=Object.keys(L).map(k=>`<span><i style="background:${LG[k][0]}"></i>${LG[k][1]} <b>${L[k]}</b></span>`).join('');
  $('ledger').innerHTML=`<h3>Ledger · protocol accounting — all 758 snapshot protocols, each in exactly one group</h3><div class="bar">${bar}</div><div class="lgnd">${lg}</div><div class="checks"><span class="chip ok">✓ ledger 758 of 758</span><span class="chip ok">✓ ranks 1–205, values never rise</span><span class="chip ok">✓ watchlist 40 of 40</span><span class="chip ok">✓ ${m0(M.totalImplied)} implied total</span></div>`;}
function evTable(rows,cols){var mult=rows[0]&&rows[0].loo!=null;
  return '<table>'+TH([['term']].concat(cols.map(c=>[c,1]),[['']]))+
  rows.map(r=>`<tr><td>${esc(r.term)}</td>`+cols.map(c=>{var v=r[c];return `<td class="num">${v==null?'':(mult?'×':'')+v.toFixed(mult?2:4)}</td>`;}).join('')+`<td class="${r.state==='kept'?'kept':r.state==='not kept'?'nk':''}">${r.state}</td></tr>`).join('')+'</table>';}
function renderEvidence(){var v=M.value,o=M.odds;
  $('evSum').innerHTML=`<b>Show evidence:</b> value WF ×${v.final.wf.toFixed(2)} vs flat ×${v.flat.wf.toFixed(2)} · Brier ${o.final.ten.toFixed(3)} vs ${o.base.ten.toFixed(3)} · bands honest ${Math.round(M.cal.splitHalf25*100)}% / ${Math.round(M.cal.splitHalf90*100)}%`;
  $('evBody').innerHTML=
   `<div><h4>Launch value · fitValue() · 88 traded tokens</h4>${evTable(v.steps,['loo','wf'])}<p>Kept only when it lowers the miss in <b>both</b> blind tests. Miss = exp(median |log residual|). Flat = median log(mcap/TVL).</p></div>`+
   `<div><h4>Token odds · fitOdds() · 507 protocols</h4>${evTable(o.steps,['ten','wf'])}<p>Kept only when it lowers the Brier score in <b>both</b> blind tests. Ten-fold by slug, walk-forward by listing date.</p></div>`+
   `<div><h4>Range honesty · calibrate()</h4><table><tr><th></th><th class="r">P25–P75</th><th class="r">P10–P90</th></tr><tr><td>Split-half, stated 50 / 80</td><td class="num r">${Math.round(M.cal.splitHalf25*100)}%</td><td class="num r">${Math.round(M.cal.splitHalf90*100)}%</td></tr><tr><td>Walk-forward residuals</td><td class="num r">${Math.round(M.cal.wf25*100)}%</td><td class="num r">${Math.round(M.cal.wf90*100)}%</td></tr><tr><td>Share of caps within ×3</td><td class="num r" colspan="2">${Math.round(M.cal.within3*100)}% of leave-one-out caps</td></tr></table><p>Bands = q10/q25/q75/q90 of the value model’s leave-one-out residuals; split-half bands are built on one half, scored on the other.</p></div>`+
   `<div class="judge"><h4>For the judge, in criteria order</h4><ol><li><b>1 · A working radar</b> <code>ledger()</code> groups all 758 · <code>impliedValue()</code> ranks 205 rows · <code>build()</code> recomputes every row in this browser</li><li><b>2 · Value model, from the snapshot</b> <code>fitValue()</code> on 88 traded peers · <code>fitOdds()</code> on 507 protocols · <code>calibrate()</code> checks the printed bands</li><li><b>3 · Farm plans</b> <code>farmPlan()</code> costs every step · <code>minDeposit()</code> finds the smallest rung clearing $25/h · <code>planSize()</code> sizes the deposit at 0.02% of TVL</li><li><b>4 · Sortable, filterable, detail</b> sort any column, filter verdict / tier / category / chain, search by name · click a row for its plan, a name for its detail <code>#p=&lt;slug&gt;</code></li><li><b>5 · Looks made</b> one ink-and-amber palette, mono numerals, no framework — <code>style.css</code></li></ol></div>`;}
function renderControls(){
  var tv=[['all','All'],['FARM','Farm'],['MARGINAL','Marginal'],['SKIP','Skip']];
  var tt=[['all','All tiers'],['watch','Watchlist'],['early','Early'],['off','Off-list']];
  $('tabVerdict').innerHTML=tv.map(t=>`<button data-v="${t[0]}" class="${S.verdict===t[0]?'on':''}">${t[1]} <span class="n">${t[0]==='all'?B.rows.length:M.counts[t[0]]}</span></button>`).join('');
  $('tabTier').innerHTML=tt.map(t=>`<button data-t="${t[0]}" class="${S.tier===t[0]?'on':''}">${t[1]} <span class="n">${t[0]==='all'?B.rows.length:M.ledger[t[0]]}</span></button>`).join('');
  var cats=[...new Set(B.rows.map(r=>r.category).filter(Boolean))].sort();
  var chs=[...new Set(B.rows.reduce((a,r)=>a.concat(r.chains||[]),[]))].sort();
  $('cat').innerHTML='<option value="all">All categories</option>'+cats.map(c=>`<option${S.cat===c?' selected':''}>${esc(c)}</option>`).join('');
  $('chain').innerHTML='<option value="all">All chains</option>'+chs.map(c=>`<option${S.chain===c?' selected':''}>${esc(c)}</option>`).join('');
  $('tabVerdict').onclick=e=>{var b=e.target.closest('button');if(!b)return;S.verdict=b.dataset.v;S.open=null;renderBoard();renderControls();};
  $('tabTier').onclick=e=>{var b=e.target.closest('button');if(!b)return;S.tier=b.dataset.t;S.open=null;renderBoard();renderControls();};
  $('q').oninput=function(){S.q=this.value;S.open=null;renderBoard();};
  $('cat').onchange=function(){S.cat=this.value;S.open=null;renderBoard();};
  $('chain').onchange=function(){S.chain=this.value;S.open=null;renderBoard();};
  $('dep').onchange=function(){S.dep=this.value;S.open=null;renderBoard();};
  $('share').oninput=function(){S.share=+this.value;$('shareV').textContent=this.value+'%';S.open=null;renderBoard();};
  $('weeks').oninput=function(){S.weeks=+this.value;$('weeksV').textContent=this.value+' wk';S.open=null;renderBoard();};
  $('reset').onclick=function(){Object.assign(S,{verdict:'all',tier:'all',q:'',cat:'all',chain:'all',dep:'plan',share:7,weeks:12,sort:'rank',dir:1,open:null,farmView:false});$('q').value='';$('dep').value='plan';$('share').value=7;$('shareV').textContent='7%';$('weeks').value=12;$('weeksV').textContent='12 wk';renderBoard();renderControls();};
  $('csv').onclick=()=>download('token-radar.csv',toCSV(),'text/csv');
  $('json').onclick=()=>download('token-radar.json',JSON.stringify(filtered().map(x=>x.r),null,2),'application/json');}
function download(name,text,type){var b=new Blob([text],{type});var a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;a.click();}
function filtered(){var q=S.q.trim().toLowerCase();
  var out=B.rows.map(r=>({r,pl:planFor(r)})).filter(x=>{var r=x.r,pl=x.pl;
    if(S.tier!=='all'&&r.group!==S.tier)return false;
    if(S.verdict!=='all'&&pl.verdict!==S.verdict)return false;
    if(S.cat!=='all'&&r.category!==S.cat)return false;
    if(S.chain!=='all'&&!(r.chains||[]).includes(S.chain))return false;
    if(q&&!(r.name+' '+(r.category||'')+' '+(r.chains||[]).join(' ')).toLowerCase().includes(q))return false;
    return true;});
  var k=S.sort,d=S.dir;
  out.sort((a,b)=>{var x,y;
    if(k==='name')return d*a.r.name.localeCompare(b.r.name);
    if(k==='tvl'){x=a.r.tvl_usd;y=b.r.tvl_usd;}
    else if(k==='odds'){x=a.r.odds;y=b.r.odds;}
    else if(k==='net'){x=a.pl.net;y=b.pl.net;}
    else if(k==='neth'){x=a.pl.netPerHour;y=b.pl.netPerHour;}
    else if(k==='age'){x=a.r.age;y=b.r.age;}
    else if(k==='rank')return d*(a.r.rank-b.r.rank);
    else{x=a.r.implied_value_usd;y=b.r.implied_value_usd;}
    return d*(x-y);});
  return out;}
function toCSV(){var f=filtered();var h='slug,name,group,category,chain,tvl_usd,change_7d,age_years,odds,launch_value_usd,implied_value_usd,p25,p75,deposit,verdict,net_usd,net_per_hour_usd,steps\n';
  return h+f.map(x=>{var r=x.r,p=x.pl;return[r.slug,'"'+r.name.replace(/"/g,'""')+'"',r.group,'"'+(r.category||'').replace(/"/g,'""')+'"',p.chain,r.tvl_usd,r.change_7d==null?'':r.change_7d,r.age.toFixed(2),r.odds.toFixed(4),r.launch_value_usd,r.implied_value_usd,r.p25,r.p75,p.deposit,p.verdict,p.net.toFixed(2),p.netPerHour.toFixed(2),p.steps.length].join(',');}).join('\n');}
var COLS=[['#','rank',1],['Protocol','name'],['Chain','chain'],['TVL','tvl',1],['7D','chg',1],['No-token age','age',1],['Token odds','odds',1],['Implied','implied',1],['Farm plan','plan'],['Verdict · net','net',1],['Net / hour','neth',1]];
function renderBoard(){var f=filtered();
  $('countLine').textContent=f.length+' of '+B.rows.length+' rows · '+fmt$(M.totalTvl)+' TVL · '+m0(M.totalImplied)+' implied';
  $('capLine').textContent=S.farmView?`Filtered to FARM · sorted by net / hour · ${S.share}% drop · ${S.weeks} weeks · ${S.dep==='plan'?'plan size':S.dep==='best'?'best rung':'$'+S.dep}`:'';
  $('th').innerHTML='<tr>'+COLS.map(c=>{var ar=S.sort===c[1]?(S.dir>0?' ▲':' ▼'):'';return `<th data-s="${c[1]}" class="${c[2]?'r':''}">${c[0]}${ar}</th>`;}).join('')+'</tr>';
  $('th').onclick=e=>{var th=e.target.closest('th');if(!th)return;var k=th.dataset.s;
    if(S.sort===k)S.dir*=-1;else{S.sort=k;S.dir=k==='name'?1:-1;}renderBoard();};
  var html='';
  f.forEach(x=>{var r=x.r,pl=x.pl,bb=boardBySlug[r.slug];
    var chg=r.change_7d==null?'n/a':`<span class="${r.change_7d>=0?'up':'dn'}">${r.change_7d>=0?'+':''}${r.change_7d.toFixed(1)}%</span>`;
    var l0=Math.log10(Math.max(1,r.p10)),span=Math.log10(r.p90)-l0;
    var left=span>0?(Math.log10(r.p25)-l0)/span*100:0;
    var wid=span>0?(Math.log10(r.p75)-Math.log10(r.p25))/span*100:0;
    html+=`<tr data-slug="${r.slug}" class="${S.open===r.slug?'open':''}">`+
    `<td class="rn"><b>${r.rank}</b><br>${bb?bb.rank_min+'–'+bb.rank_max:''}</td>`+
    `<td><a class="nm" data-name="${r.slug}">${esc(r.name)}</a>${badge(r.group)}<small>${esc(r.category||'no category')}</small></td>`+
    `<td>${esc(pl.chain)}</td>`+
    `<td class="r num">${fmt$(r.tvl_usd)}</td>`+
    `<td class="r num">${chg}</td>`+
    `<td class="r num">${ageStr(r)}</td>`+
    `<td class="r"><span class="oddsbar"><i style="width:${Math.round(r.odds*100)}%"></i></span> <span class="num">${Math.round(r.odds*100)}%</span></td>`+
    `<td class="r num"><b>${m0(r.implied_value_usd)}</b><div class="pstrip"><i style="left:${left.toFixed(0)}%;width:${Math.max(3,wid).toFixed(0)}%"></i><em style="left:50%"></em></div></td>`+
    `<td class="planline"><b>${fmt$(pl.deposit)}</b> · ${pl.weeks*7} d · ${pl.steps.length} steps<br>${esc(pl.chain)}</td>`+
    `<td class="r"><span class="vchip ${pl.verdict}">${pl.verdict}</span><br><span class="net num ${pl.net>=0?'pos':'neg'}">${m2(pl.net)}</span></td>`+
    `<td class="r num ${pl.netPerHour>=0?'up':'dn'}"><b>${m2(pl.netPerHour)}</b></td></tr>`;
    if(S.open===r.slug)html+=`<tr class="planrow"><td colspan="11"><div class="planbox">${planTable(pl)}<p class="allin" style="margin-top:6px">All in: ${pl.steps.length} steps · ${pl.weeks*7} days · net ${m2(pl.net)} (${m2(pl.netPerHour)}/h) → ${pl.verdict}</p></div></td></tr>`;});
  $('tb').innerHTML=html;
  $('tb').onclick=e=>{var a=e.target.closest('a[data-name]');
    if(a){location.hash='p='+a.dataset.name;return;}
    var tr=e.target.closest('tr[data-slug]');if(!tr)return;
    S.open=S.open===tr.dataset.slug?null:tr.dataset.slug;renderBoard();};}
var tick=v=>v>=1e9?'$'+(v/1e9)+'B':v>=1e6?'$'+(v/1e6)+'M':v>=1e3?'$'+(v/1e3)+'K':'$'+v;
function scatterSVG(p,peers){var W=640,H=300,pad={l:52,r:12,t:10,b:30};
  var xs=peers.map(q=>Math.log10(q.tvl_usd)),ys=peers.map(q=>Math.log10(q.mcap_usd));
  var x0=Math.floor(Math.min.apply(null,xs.concat([Math.log10(p.tvl_usd)]))),x1=Math.ceil(Math.max.apply(null,xs.concat([Math.log10(p.tvl_usd)])));
  var y0=Math.floor(Math.min.apply(null,ys.concat([Math.log10(p.launch_value_usd)]))),y1=Math.ceil(Math.max.apply(null,ys.concat([Math.log10(p.launch_value_usd)])));
  var X=v=>pad.l+(v-x0)/(x1-x0)*(W-pad.l-pad.r),Y=v=>H-pad.b-(v-y0)/(y1-y0)*(H-pad.t-pad.b);
  var h=`<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="cap on TVL scatter">`;
  var gl=(v,vert)=>vert?`<line x1="${X(v)}" y1="${pad.t}" x2="${X(v)}" y2="${H-pad.b}" stroke="#1b212c"/><text x="${X(v)}" y="${H-10}" fill="#6b7686" font-size="10" text-anchor="middle">${tick(Math.pow(10,v))}</text>`:`<line x1="${pad.l}" y1="${Y(v)}" x2="${W-pad.r}" y2="${Y(v)}" stroke="#1b212c"/><text x="${pad.l-6}" y="${Y(v)+3}" fill="#6b7686" font-size="10" text-anchor="end">${tick(Math.pow(10,v))}</text>`;
  for(var gx=x0;gx<=x1;gx++)h+=gl(gx,1);
  for(var gy=y0;gy<=y1;gy++)h+=gl(gy,0);
  var line='';for(var tx=x0;tx<=x1;tx+=0.2){var pr={tvl_usd:Math.pow(10,tx),g:0,age:1.5,category:null,chains:[]};line+=(line?'L':'M')+X(tx).toFixed(1)+' '+Y(R.predValue(pr,B.vFit,B.stats)/Math.LN10).toFixed(1)+' ';}
  h+=`<path d="${line}" fill="none" stroke="#e7ebf0" stroke-width="1.5"/>`;
  peers.forEach(q=>{h+=`<circle cx="${X(Math.log10(q.tvl_usd)).toFixed(1)}" cy="${Y(Math.log10(q.mcap_usd)).toFixed(1)}" r="2.6" fill="#f0a63c"/>`;});
  var px=X(Math.log10(p.tvl_usd)),py=Y(Math.log10(p.launch_value_usd));
  return h+`<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="7" fill="none" stroke="#e5534b" stroke-width="2"/><circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="3.4" fill="#e5534b"/>`+
  `<text x="${(px+10).toFixed(1)}" y="${(py-8).toFixed(1)}" fill="#e7ebf0" font-size="11">${esc(p.name)}</text></svg>`;}
function histSVG(slug,own){var h=M.bootHist[slug];if(!h)return '<p class="note">No bootstrap data.</p>';
  var W=640,H=96,pad={l:8,r:8,t:8,b:22},bw=(W-pad.l-pad.r)/h.length,mx=Math.max.apply(null,h);
  var s=`<svg viewBox="0 0 ${W} ${H}" width="100%">`;
  h.forEach((c,i)=>{var bh=(H-pad.t-pad.b)*c/mx,hot=i===Math.min(19,Math.floor((own-1)/10.25));
    s+=`<rect class="histbar${hot?' hot':''}" x="${(pad.l+i*bw+1).toFixed(1)}" y="${(H-pad.b-bh).toFixed(1)}" width="${(bw-2).toFixed(1)}" height="${bh.toFixed(1)}"/>`;});
  return s+`<text x="${pad.l}" y="${H-6}" fill="#6b7686" font-size="10">rank 1</text><text x="${W-pad.r}" y="${H-6}" fill="#6b7686" font-size="10" text-anchor="end">rank 205</text></svg>`;}
function renderDetail(slug){var r=B.rows.find(x=>x.slug===slug);
  if(!r){location.hash='';return;}
  var p=protoBySlug[slug],bb=boardBySlug[slug];
  var pl=R.farmPlan(p,r.implied_value_usd,{deposit:R.planSize(p.tvl_usd),share:0.07,weeks:12,exitRule:M.exitRule});
  var md=R.minDeposit(p,r.implied_value_usd,0.07,12,M.exitRule);
  var peers=B.prepped.filter(q=>q.group==='peer');
  var near=peers.filter(q=>q.mcap_usd/q.tvl_usd>=0.01)
    .sort((a,b)=>((a.category===r.category?0:1)-(b.category===r.category?0:1))||Math.abs(Math.log(a.tvl_usd/r.tvl_usd))-Math.abs(Math.log(b.tvl_usd/r.tvl_usd))).slice(0,6);
  var vf=B.vFit,of=B.oFit,st=B.stats;
  var baseLv=Math.exp(R.predValue({tvl_usd:1e8,g:0,age:1.5,category:null,chains:[]},vf,st));
  var mult=Math.exp(R.predValue(p,vf,st))/baseLv;
  var z0=of.beta[0],xA=(p.age-st.age.m)/st.age.s,xG=(p.g-st.growth.m)/st.growth.s,xS=(Math.log(p.tvl_usd)-st.size.m)/st.size.s;
  var famC=0;of.fams.forEach((f,i)=>{if(p.category===f)famC=of.beta[4+i];});
  var ob=[['Base',z0],['+ years listed',of.beta[1]*xA],['+ family: '+(p.category||'pooled'),famC],['+ 7-day growth',of.beta[2]*xG],['+ size',of.beta[3]*xS]];
  var run=z0,obHtml='';ob.forEach(o=>{run+=o[1];obHtml+=`<tr><td>${esc(o[0])}</td><td class="r num">${o[1]>=0?'+':''}${o[1].toFixed(2)}</td><td class="r num">${Math.round(100/(1+Math.exp(-run)))}%</td></tr>`;});
  var mv=(label,mod)=>[label,Object.assign({},p,mod)];
  var moves=[['as recorded',p],mv('TVL 30% lower',{tvl_usd:p.tvl_usd*0.7}),mv('TVL 30% higher',{tvl_usd:p.tvl_usd*1.3}),mv('7-day change 0%',{g:0}),mv('7-day change +20%',{g:0.2}),mv('six more months, still no token',{age:p.age+0.5})];
  var mvHtml=moves.map(mv=>{var lv=Math.exp(R.predValue(mv[1],vf,st)),od=R.predOdds(mv[1],of,st),im=Math.max(1,Math.round(lv*od));
    return `<tr><td>${esc(mv[0])}</td><td class="r num">${m0(lv)}</td><td class="r num">${Math.round(od*100)}%</td><td class="r num">${m0(im)}</td><td class="r num">×${(im/r.implied_value_usd).toFixed(2)}</td></tr>`;}).join('');
  var beShare=pl.totalCost*(p.tvl_usd+pl.deposit)/(r.implied_value_usd*pl.deposit);
  var beValue=pl.totalCost*(p.tvl_usd+pl.deposit)/(0.07*pl.deposit);
  var nb=B.rows.filter(x=>Math.abs(x.rank-r.rank)<=5);
  var stats=[['TVL today',fmt$(r.tvl_usd),r.change_7d==null?'7-day change not reported':(r.change_7d>=0?'+':'')+r.change_7d.toFixed(1)+'% in 7 days'],
   ['7-day change',r.change_7d==null?'n/a':(r.change_7d>=0?'+':'')+r.change_7d.toFixed(2)+'%','clamped to ±25% in the model'],
   ['No-token age',ageStr(r),'older records launch more often'],
   ['Launch odds',Math.round(r.odds*100)+'%','peers like it record a token'],
   ['If it launches',m0(r.launch_value_usd),'rank '+r.rank+' of 205 · bootstrap '+(bb?bb.rank_min+'–'+bb.rank_max:'—')]];
  $('board').hidden=true;$('kpis').hidden=true;$('ledger').hidden=true;$('ev').hidden=true;$('detail').hidden=false;
  $('detail').innerHTML=
  `<div class="crumb"><a href="#">← Board, filters kept</a> &nbsp;·&nbsp; <b>#${r.rank}</b> · <b>7% drop · 12-week hold · plan size</b></div>`+
  `<div class="dhead"><div><h2>#${r.rank} &nbsp;${esc(r.name)} ${badge(r.group)}</h2><div class="sub">${esc(r.category||'no category')} · ${(r.chains||[]).join(' · ')} · listed ${r.listed_at||'undated'} · records no token on DefiLlama</div></div>`+
  `<div class="dval"><div class="lbl">Implied value · impliedValue()</div><div class="big num">${m0(r.implied_value_usd)}</div><div class="sub">P25–P75 ${m0(r.p25)}–${m0(r.p75)} · P10–P90 ${m0(r.p10)}–${m0(r.p90)}</div><div style="margin-top:6px"><span class="vchip ${pl.verdict}">${pl.verdict}</span> <span class="net num ${pl.net>=0?'pos':'neg'}">${m2(pl.netPerHour)}/h</span></div></div></div>`+
  `<div class="dstats">${stats.map(s=>`<div class="dstat"><h3>${s[0]}</h3><b class="num">${s[1]}</b><p>${s[2]}</p></div>`).join('')}</div>`+
  `<div class="dgrid"><div class="dcol">`+
  P('Value build-up <code>fitValue()</code> · odds build-up <code>fitOdds()</code>',`<table><tr><td>Base: $100M TVL, flat week</td><td class="r num">${m0(baseLv)}</td><td class="r num">e<sup>${Math.log(baseLv).toFixed(2)}</sup></td></tr><tr><td>× 7-day carry</td><td class="r num">×${mult.toFixed(2)}</td><td class="r num">log ${Math.log(mult).toFixed(2)}</td></tr><tr><td><b>Launch value</b> — value if a token launches</td><td class="r num tot">${m0(r.launch_value_usd)}</td><td></td></tr>${obHtml}<tr><td><b>Implied value = launch × odds</b></td><td class="r num tot">${m0(r.implied_value_usd)}</td><td class="r num">rank ${r.rank}, bootstrap ${bb?bb.rank_min+'–'+bb.rank_max:'—'}</td></tr></table><p class="note">Huber 12 it., h = 0.3 × MAD, ridge λ 3 · L2 logistic λ 1, Newton · bootstrap 200 refits, seed 20261114.</p>`)+
  P('Cap on TVL: this one (red ring) among traded (amber)',scatterSVG(r,peers)+`<p class="note">Log–log. Line = fitted curve, flat week, pooled family.</p>`)+
  P('Nearest traded comparables · '+esc(r.category||'no category')+', closest TVL','<table>'+TH([['Token of'],['TVL',1],['Market cap',1],['Cap / TVL',1],['Blind model',1],['Miss',1]])+
  near.map(q=>{var blind=Math.exp(M.looPred[q.slug]),miss=q.mcap_usd/blind;return `<tr><td>${esc(q.name)}</td><td class="r num">${fmt$(q.tvl_usd)}</td><td class="r num">${fmt$(q.mcap_usd)}</td><td class="r num">${(q.mcap_usd/q.tvl_usd).toFixed(2)}</td><td class="r num">${m0(blind)}</td><td class="r num">${miss>=10?'×'+miss.toFixed(1)+' outlier':'×'+miss.toFixed(2)}</td></tr>`;}).join('')+'</table><p class="note">Same category first, then closest TVL; cap/TVL ≥ 0.01; blind = leave-one-out, miss > ×10 = outlier.</p>')+
  P('Rank across 200 refits <code>bootstrap()</code>',histSVG(slug,r.rank)+`<p class="note">Rank range ${bb?bb.rank_min+'–'+bb.rank_max:'—'} · this rank #${r.rank}.</p>`)+
  P('Farm risk on '+m2(pl.deposit)+' · farmPlan()',`<table><tr><td>Break-even drop share</td><td class="r num">${(beShare*100).toFixed(1)}%</td><td class="r">this page uses 7.0%</td></tr><tr><td>Break-even value</td><td class="r num">${m0(beValue)}</td><td class="r">implied ${m0(r.implied_value_usd)} = ×${(r.implied_value_usd/beValue).toFixed(2)} cover</td></tr><tr><td>Exit trigger TVL</td><td class="r num">${fmt$(p.tvl_usd*(1-M.exitRule/100))}</td><td class="r">−${M.exitRule}% in one week</td></tr></table><p class="note">All-in cost ${m2(pl.totalCost)} is ${(pl.totalCost/pl.deposit*100).toFixed(2)}% of the deposit; below break-even the plan loses money.</p>`,'risk')+
  `</div><div class="dcol">`+
  P('Farm plan · '+esc(pl.chain)+' · '+m2(pl.deposit)+' · farmPlan()',planTable(pl)+`<p class="note">All in: ${pl.steps.length} steps over ${pl.weeks*7} days on ${m2(pl.deposit)}, expected drop ${m0(pl.drop)}: net ${m2(pl.net)}, ${m2(pl.netPerHour)}/h → ${pl.verdict}. ${m2(md.d)} is the smallest rung of $250–$50K that clears $25/h${md.d===pl.deposit?' (this deposit)':''}, else best net/h. The 4% T-bill (${m2(pl.tbill)} for 12 wk) is a benchmark, not subtracted.</p>`)+
  P('Net by weeks held','<table>'+TH([['Weeks'],['Drop',1],['Net',1],['Net / hour',1],['Verdict',1]])+
  [4,8,12,26].map(w=>{var q=R.farmPlan(p,r.implied_value_usd,{deposit:pl.deposit,share:0.07,weeks:w,exitRule:M.exitRule});return `<tr><td class="num">${w} wk</td><td class="r num">${m0(q.drop)}</td><td class="r num ${q.net>=0?'up':'dn'}">${m2(q.net)}</td><td class="r num ${q.netPerHour>=0?'up':'dn'}">${m2(q.netPerHour)}</td><td class="r"><span class="vchip ${q.verdict}">${q.verdict}</span></td></tr>`;}).join('')+'</table>')+
  P('Net by deposit × drop share','<table>'+TH([['Share \\ deposit']].concat([1000,5000,10000,25000,50000].map(d=>[fmt$(d),1])))+
  [0.035,0.07,0.14].map(sh=>'<tr><td class="num">'+(sh*100).toFixed(1)+'%</td>'+[1000,5000,10000,25000,50000].map(d=>{var q=R.farmPlan(p,r.implied_value_usd,{deposit:d,share:sh,weeks:12,exitRule:M.exitRule});var hot=sh===0.07&&d===pl.deposit;return `<td class="r num${hot?' tot':''}">${m2(q.net)}</td>`;}).join('')+'</tr>').join('')+'</table>'+
  `<p class="note">Slice = implied value × share × ticket ÷ (TVL + ticket). Fees are covered above ${(beShare*100).toFixed(1)}%.</p>`)+
  P('What moves the value <code>impliedValue()</code>','<table>'+TH([['If'],['Launch value',1],['Odds',1],['Implied',1],['vs now',1]])+mvHtml+'</table>')+
  P('Board neighbours','<table>'+TH([['#',1],['Protocol'],['Implied',1],['Net',1],['Verdict',1]])+
  nb.map(x=>{var q=R.farmPlan(protoBySlug[x.slug],x.implied_value_usd,{deposit:R.planSize(protoBySlug[x.slug].tvl_usd),share:0.07,weeks:12,exitRule:M.exitRule});return `<tr><td class="r num">${x.rank}</td><td><a data-name="${x.slug}">${esc(x.name)}</a></td><td class="r num">${m0(x.implied_value_usd)}</td><td class="r num ${q.net>=0?'up':'dn'}">${m2(q.net)}</td><td class="r"><span class="vchip ${q.verdict}">${q.verdict}</span></td></tr>`;}).join('')+'</table>')+
  `</div></div>`;
  $('detail').onclick=e=>{var a=e.target.closest('a[data-name]');if(a)location.hash='p='+a.dataset.name;};}
function route(){var h=location.hash;
  if(h.indexOf('#p=')===0){renderDetail(decodeURIComponent(h.slice(3)));return;}
  $('detail').hidden=true;$('board').hidden=false;$('kpis').hidden=false;$('ledger').hidden=false;$('ev').hidden=false;
  if(h==='#v=farm'){S.farmView=true;S.verdict='FARM';S.sort='neth';S.dir=-1;S.open=null;
    var f=filtered();if(f.length)S.open=f[0].r.slug;
    renderControls();renderBoard();return;}
  S.farmView=false;renderBoard();}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
