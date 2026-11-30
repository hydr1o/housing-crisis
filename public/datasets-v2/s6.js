/* Chapter 06 — v2 story charts. Registers into window.V2 (see datasets.html). */
(function(){
"use strict";
if(!window.V2) return;
const d3g = window.d3;

/* ---------------- small local helpers ---------------- */
const fmtK = v => v==null||isNaN(v) ? "–" : Math.round(v).toLocaleString("en-US");
const k1 = v => (v/1000).toFixed(0)+"k";
function T(svg, x, y, s, a={}){ const t=el("text",Object.assign({x,y},a),svg); t.textContent=s; return t; }
function parseNum(s){ if(typeof s==="number") return s; const m=String(s||"").replace(/,/g,"").match(/-?\d+(\.\d+)?/); return m? +m[0] : null; }
function rowVal(D, re, col=1){ const r=(D.rows||[]).find(r=>re.test(String(r[0]))); return r? parseNum(r[col]) : null; }
const dimKey = (D,re) => Object.keys(D.dimLabels||{}).find(k=>re.test(k));
async function safeNeed(ctx,id){ try{ return await ctx.need(id); }catch(e){ console.warn("s6: could not load",id,e); return null; } }

/* lead-time table accessors (86260NED) */
function LT(D){
  const reg = dimKey(D,/^Regio/) || geoDim(D), wt = dimKey(D,/^Woningtype/), td = timeDim(D);
  const f = {
    n: fieldLike(D,/^NieuwbouwTotaal/), p10: fieldLike(D,/^k_10/), p25: fieldLike(D,/^k_25/), med: fieldLike(D,/^Mediaan/),
    p75: fieldLike(D,/^k_75/), p90: fieldLike(D,/^k_90/), mean: fieldLike(D,/^Gemiddelde/)
  };
  const types = D.dimLabels[wt]||{};
  const code = (re, fallback) => types[fallback]!=null ? fallback : (Object.keys(types).find(k=>re.test(types[k]))||fallback);
  const TOT = code(/^tota/i,"T001100"), SF = code(/eengezins|single/i,"ZW10290"), APT = code(/meergezins|multi|apart/i,"ZW10340");
  const yearly = (regRe, type=TOT) => D.raw.filter(r=>regRe.test(r[reg]) && r[wt]===type && per(r[td]).type==="Y" && r[f.med]!=null)
      .map(r=>({x:per(r[td]).x, r})).sort((a,b)=>a.x-b.x);
  return {reg, wt, td, f, TOT, SF, APT, yearly};
}

/* ================================================================
   STORY
   ================================================================ */
V2.stories.s6 = "The ending in four numbers. Building a home now takes <b>two years</b> from permit to keys (in the big cities almost three), and the slowest projects are getting slower. "+
  "The housing stock grows by about <b>70,000 homes a year</b>, 30,000 short of the target, and most of those homes are taken up by new households, so the shortage of <b>384,000</b> shrinks only slowly. "+
  "At 100,000 a year it would be back to a healthy 2% somewhere between 2031 and 2034; at today's pace it could take until the 2040s, or never close. "+
  "Land is not the problem: every missing home would fit on <b>0.35% of the country</b>. The locks are a full power grid, nitrogen rules and slow permits.";

/* ================================================================
   86260NED — lead times permit → completion
   ================================================================ */
V2.notes["86260NED"] = "<b>What we found.</b> The median lead time for a new home rose from <b>16.0 months (2015) to 23.4 (2025)</b>; the preliminary Q3 2026 figure (25.9) is the highest on record. "+
  "The tail grew fastest: the slowest 10% went from 38 to 47 months. It is not only that more apartments are built (44% → 56% of new homes): single-family homes slowed from 13.4 to 18.6 months and apartments from 21.2 to 29.3. "+
  "The slowdown is an urban story: the most urban areas went from 21 to 36 months, the countryside from 14 to 16. "+
  "Coincidence check: this table counts exactly the same 69,189 homes in 2025 as CBS's completions table, and about 30% of each year's homes are finished in Q4 (the year-end rush).";
V2.warnings["86260NED"] = [
  {level:"warn", text:"v1 province bar chart uses the single latest quarter (2026 Q3, preliminary), which is noisy: Zuid-Holland shows 39.4 months there against 25.8 for the full year 2025, and Groningen 16.0 against 20.3. The v2 charts use full years."},
  {level:"warn", text:"Only homes that were <i>finished</i> are counted, so projects that are still stuck or were cancelled are invisible. The real delay is probably larger. The clock also starts at the permit; the years of planning before a permit are not included."},
  {level:"warn", text:"2026 figures are preliminary. The region code 'urbanity unknown' (1019055) is empty from 2016 on."}
];
V2.charts["86260NED"] = async (D, host, ctx) => {
  const L = LT(D), f = L.f;
  const nl = L.yearly(/^NL/);
  if(!nl.length) throw new Error("No national yearly rows found");

  /* ---- 1. percentile ribbon ---- */
  {
    const first=nl[0], last=nl[nl.length-1];
    const m0=first.r[f.med], m1=last.r[f.med];
    const c = ctx.card(host,{wide:true,
      headline:`Building a home now takes ${m1.toFixed(0)} months from permit to keys, ${Math.round((m1/m0-1)*100)}% longer than in ${first.x} (${m0.toFixed(0)} months)`,
      sub:"Netherlands, all new homes finished per year: months from building permit to completion. Bands: middle 50% and middle 80% of homes.",
      caption:`The slowest homes slowed most: 1 in 10 now takes ${(last.r[f.p90]/12).toFixed(1)} years or more. Every extra month between permit and keys is a month the shortage stays open.`});
    const W=760,H=320,m={l:44,r:150,t:18,b:30};
    const svg=c.svg(W,H);
    // latest quarter (preliminary) marker
    const qRows=D.raw.filter(r=>/^NL/.test(r[L.reg])&&r[L.wt]===L.TOT&&per(r[L.td]).type==="Q"&&r[f.med]!=null).sort((a,b)=>per(a[L.td]).x-per(b[L.td]).x);
    const lq=qRows[qRows.length-1], lqx=lq? per(lq[L.td]).x : null;
    const showQ = lq && lqx>last.x+1;
    const x=d3g.scaleLinear().domain([first.x, showQ? Math.ceil(lqx): last.x]).range([m.l,W-m.r]);
    const yMax=Math.max(...nl.map(d=>d.r[f.p90]))*1.08;
    const y=d3g.scaleLinear().domain([0,Math.max(48,yMax)]).range([H-m.b,m.t]);
    [0,12,24,36,48].filter(v=>v<=y.domain()[1]).forEach(v=>{ el("line",{x1:m.l,x2:W-m.r,y1:y(v),y2:y(v),stroke:v?"var(--grid)":"var(--axis)"},svg);
      T(svg,m.l-6,y(v)+4,v?`${v/12} yr`:"0",{"text-anchor":"end"}); });
    nl.forEach(d=>{ if(d.x%2===1||d.x===last.x) T(svg,x(d.x),H-m.b+16,d.x,{"text-anchor":"middle"}); });
    const area=(lo,hi)=>d3g.area().x(d=>x(d.x)).y0(d=>y(d.r[lo])).y1(d=>y(d.r[hi])).curve(d3g.curveMonotoneX)(nl);
    el("path",{d:area(f.p10,f.p90),fill:"var(--series-1)",opacity:.14},svg);
    el("path",{d:area(f.p25,f.p75),fill:"var(--series-1)",opacity:.28},svg);
    el("path",{d:d3g.line().x(d=>x(d.x)).y(d=>y(d.r[f.med])).curve(d3g.curveMonotoneX)(nl),fill:"none",stroke:"var(--series-1)","stroke-width":2.5},svg);
    // right-hand band labels
    const lx=x(last.x)+8;
    T(svg,lx,y(last.r[f.p90])+4,`slowest 10%: ${last.r[f.p90].toFixed(0)} mo`,{class:"lbl"});
    T(svg,lx,y(last.r[f.p75])+4,`slowest 25%: ${last.r[f.p75].toFixed(0)} mo`);
    T(svg,lx,y(last.r[f.med])+4,`median ${last.r[f.med].toFixed(1)} mo`,{class:"lbl","font-weight":600});
    T(svg,lx,y(last.r[f.p25])+4,`fastest 25%: ${last.r[f.p25].toFixed(0)} mo`);
    T(svg,lx,y(last.r[f.p10])+4,`fastest 10%: ${last.r[f.p10].toFixed(0)} mo`);
    // start annotation
    el("circle",{cx:x(first.x),cy:y(m0),r:3.5,fill:"var(--series-1)"},svg);
    T(svg,x(first.x)+6,y(m0)+16,`${first.x}: ${m0.toFixed(0)} months`,{class:"lbl"});
    el("circle",{cx:x(last.x),cy:y(m1),r:3.5,fill:"var(--series-1)"},svg);
    if(showQ){
      el("line",{x1:x(last.x),x2:x(lqx),y1:y(m1),y2:y(lq[f.med]),stroke:"var(--series-1)","stroke-dasharray":"3 3"},svg);
      el("circle",{cx:x(lqx),cy:y(lq[f.med]),r:3.5,fill:"var(--surface-1)",stroke:"var(--series-1)","stroke-width":1.5},svg);
      T(svg,x(lqx),y(lq[f.med])-10,`${label(D,L.td,lq[L.td])}: ${lq[f.med]} (prelim.)`,{"text-anchor":"end"});
    }
    // hover
    const ov=el("rect",{x:m.l,y:m.t,width:x(last.x)-m.l+10,height:H-m.t-m.b,fill:"transparent"},svg);
    const cross=el("line",{y1:m.t,y2:H-m.b,stroke:"var(--axis)",opacity:0},svg);
    ov.addEventListener("mousemove",ev=>{ const r=svg.getBoundingClientRect(), sx=(ev.clientX-r.left)/r.width*W;
      const yr=Math.round(x.invert(sx)); const d=nl.find(d=>d.x===yr); if(!d) return;
      cross.setAttribute("x1",x(yr)); cross.setAttribute("x2",x(yr)); cross.setAttribute("opacity",1);
      c.showTip(ev,`<b>${yr}</b> · ${fmtK(d.r[f.n])} homes finished<br>Fastest 10%: ${d.r[f.p10]} mo<br>Median: <b>${d.r[f.med]} mo</b><br>Average: ${d.r[f.mean]} mo<br>Slowest 10%: ${d.r[f.p90]} mo`); });
    ov.addEventListener("mouseleave",()=>{c.hideTip(); cross.setAttribute("opacity",0);});
  }

  /* ---- 2. city vs countryside slope ---- */
  {
    const U=[["1018850","Very strongly urban"],["1018905","Strongly urban"],["1018955","Moderately urban"],["1019005","Hardly urban"],["1019052","Not urban"]];
    const regs=D.dimLabels[L.reg]||{};
    const rows=U.filter(([k])=>regs[k]!=null).map(([k,name],i)=>{
      const ys=L.yearly(new RegExp("^"+k+"$")); const a=ys[0], b=ys[ys.length-1];
      const apt=D.raw.find(r=>r[L.reg]===k&&r[L.wt]===L.APT&&b&&r[L.td]===b.r[L.td]);
      return a&&b? {k,name,i,a,b,aptShare: apt&&b.r[f.n]? apt[f.n]/b.r[f.n]*100 : null} : null; }).filter(Boolean);
    if(rows.length>=2){
      const top=rows[0], bot=rows[rows.length-1];
      const ratio=top.b.r[f.med]/bot.b.r[f.med];
      const c=ctx.card(host,{
        headline:`In the most urban areas a new home now takes ${(top.b.r[f.med]/12).toFixed(1)} years, ${ratio.toFixed(1)}× as long as in the countryside (${bot.b.r[f.med].toFixed(0)} months)`,
        sub:`Median months from permit to completion, by how urban the area is, ${top.a.x} vs ${top.b.x}. Right: share of apartments among new homes.`,
        caption:`Cities build mostly apartments, and apartments slowed most. But even within one type the clock runs slower: complex inner-city sites, objections and grid connections add months.`});
      const W=520,H=300,m={l:120,r:150,t:24,b:28}; const svg=c.svg(W,H);
      const y=d3g.scaleLinear().domain([10,Math.max(40,top.b.r[f.med]+2)]).range([H-m.b,m.t]);
      const xa=m.l, xb=W-m.r;
      [12,24,36].forEach(v=>{ el("line",{x1:xa,x2:xb,y1:y(v),y2:y(v),stroke:"var(--grid)"},svg); T(svg,xa-8,y(v)+4,`${v} mo`,{"text-anchor":"end"}); });
      T(svg,xa,H-8,top.a.x,{"text-anchor":"middle",class:"lbl"}); T(svg,xb,H-8,top.b.x,{"text-anchor":"middle",class:"lbl"});
      const col=i=> i===0?"var(--rent)": i===rows.length-1?"var(--buy)":"var(--context)";
      let prevR=-99, prevL=-99;
      [...rows].sort((p,q)=>q.b.r[f.med]-p.b.r[f.med]).forEach(r=>{
        const g=el("g",{},svg);
        const y0=y(r.a.r[f.med]), y1=y(r.b.r[f.med]);
        el("line",{x1:xa,x2:xb,y1:y0,y2:y1,stroke:col(r.i),"stroke-width":r.i===0||r.i===rows.length-1?2.5:1.5},g);
        el("circle",{cx:xa,cy:y0,r:4,fill:col(r.i)},g); el("circle",{cx:xb,cy:y1,r:4,fill:col(r.i)},g);
        const ty=Math.max(y1+4,prevR+13); prevR=ty;
        T(g,xb+8,ty,`${r.name}: ${r.b.r[f.med].toFixed(1)}`+(r.aptShare!=null?` · ${r.aptShare.toFixed(0)}% apts`:""),{class:"lbl"});
        g.addEventListener("mousemove",ev=>c.showTip(ev,`<b>${r.name}</b><br>${r.a.x}: ${r.a.r[f.med]} months<br>${r.b.x}: <b>${r.b.r[f.med]} months</b><br>Homes finished ${r.b.x}: ${fmtK(r.b.r[f.n])}`));
        g.addEventListener("mouseleave",()=>c.hideTip());
      });
      // left labels (values only, collision-aware, sorted by start value)
      [...rows].sort((p,q)=>q.a.r[f.med]-p.a.r[f.med]).forEach(r=>{ const ty=Math.max(y(r.a.r[f.med])+4,prevL+12); prevL=ty; T(svg,xa-8,ty,r.a.r[f.med].toFixed(1),{"text-anchor":"end"}); });
    }
  }

  /* ---- 3. provinces small multiples ---- */
  {
    const regs=D.dimLabels[L.reg]||{};
    const provs=Object.keys(regs).filter(k=>/^PV/.test(k)).map(k=>{ const ys=L.yearly(new RegExp("^"+k+"$")); return ys.length>1? {k,name:cleanRegion(regs[k]),ys,a:ys[0].r[f.med],b:ys[ys.length-1].r[f.med]} : null; }).filter(Boolean)
      .sort((p,q)=>q.b-p.b);
    if(provs.length){
      const fastest=provs.reduce((p,q)=>q.b/q.a>p.b/p.a?q:p), calm=provs.reduce((p,q)=>(q.b-q.a)<(p.b-p.a)?q:p);
      const c=ctx.card(host,{wide:true,
        headline:`${fastest.name}'s build time ${fastest.b/fastest.a>=1.8?"nearly doubled":"rose by "+Math.round((fastest.b/fastest.a-1)*100)+"%"} to ${fastest.b.toFixed(0)} months; in ${calm.name} it barely moved (${calm.a.toFixed(0)} → ${calm.b.toFixed(0)})`,
        sub:`Median months from permit to completion, all new homes, per year ${provs[0].ys[0].x}–${provs[0].ys[provs[0].ys.length-1].x}. Grey: Netherlands. Sorted by latest value.`,
        caption:"The Randstad provinces (Noord-Holland, Zuid-Holland, Utrecht) pull the national figure up. That is also where the shortage is largest, so the slowest building happens exactly where homes are needed most."});
      const cols=6, rowsN=Math.ceil(provs.length/cols), W=760, pw=W/cols, ph=118, H=rowsN*ph+6; const svg=c.svg(W,H);
      const xs=d3g.extent(nl,d=>d.x), yMax=Math.max(36,...provs.map(p=>Math.max(...p.ys.map(d=>d.r[f.med]))));
      provs.forEach((p,i)=>{
        const ox=(i%cols)*pw, oy=Math.floor(i/cols)*ph, ml=ox+26, mr=ox+pw-14, mt=oy+30, mb=oy+ph-16;
        const x=d3g.scaleLinear().domain(xs).range([ml,mr]), y=d3g.scaleLinear().domain([0,yMax]).range([mb,mt]);
        T(svg,ox+4,oy+13,p.name,{class:"lbl","font-weight":600});
        T(svg,ox+4,oy+25,`${p.a.toFixed(0)} → ${p.b.toFixed(0)} mo`,{});
        [12,24,36].filter(v=>v<=yMax).forEach(v=>{ el("line",{x1:ml,x2:mr,y1:y(v),y2:y(v),stroke:"var(--grid)"},svg); if(i%cols===0) T(svg,ml-4,y(v)+4,v,{"text-anchor":"end","font-size":9}); });
        el("line",{x1:ml,x2:mr,y1:mb,y2:mb,stroke:"var(--axis)"},svg);
        if(Math.floor(i/cols)===rowsN-1){ T(svg,ml,mb+12,xs[0],{"text-anchor":"start","font-size":9}); T(svg,mr,mb+12,xs[1],{"text-anchor":"end","font-size":9}); }
        el("path",{d:d3g.line().x(d=>x(d.x)).y(d=>y(d.r[f.med]))(nl),fill:"none",stroke:"var(--context)","stroke-width":1.25},svg);
        const hot=p.b/p.a>=1.5;
        el("path",{d:d3g.line().x(d=>x(d.x)).y(d=>y(d.r[f.med]))(p.ys),fill:"none",stroke:hot?"var(--rent)":"var(--series-1)","stroke-width":2},svg);
        const lp=p.ys[p.ys.length-1]; el("circle",{cx:x(lp.x),cy:y(lp.r[f.med]),r:3,fill:hot?"var(--rent)":"var(--series-1)"},svg);
        const hit=el("rect",{x:ox,y:oy,width:pw,height:ph,fill:"transparent"},svg);
        hit.addEventListener("mousemove",ev=>{ const r=svg.getBoundingClientRect(), sx=(ev.clientX-r.left)/r.width*W; const yr=Math.max(xs[0],Math.min(xs[1],Math.round(x.invert(sx))));
          const d=p.ys.find(d=>d.x===yr), n=nl.find(d=>d.x===yr);
          c.showTip(ev,`<b>${esc(p.name)}, ${yr}</b><br>Median: <b>${d?d.r[f.med]:"–"} mo</b> (NL ${n?n.r[f.med]:"–"})<br>Homes finished: ${d?fmtK(d.r[f.n]):"–"}`); });
        hit.addEventListener("mouseleave",()=>c.hideTip());
      });
    }
  }
};

/* ================================================================
   MANUAL: Construction target vs. reality
   ================================================================ */
const TGT="Construction target vs. reality";
const SHORT0=384000;          // Primos 2026 shortage (1 Jan 2026), chapter 02
const D_LO=58000, D_HI=75000; // demand growth per year: implied by 2025 drop (396k→384k at +70.4k stock) / implied by Primos "2% by ≈2034 at 100k"
function simulate(B, Dm, stock0, S0=SHORT0, years=20){
  const out=[]; let S=S0, st=stock0;
  for(let t=0;t<=years;t++){ out.push({t, year:2026+t, S, pct:Math.max(0,S)/st*100}); S+=Dm-B; st+=B; }
  return out;
}
function hit2(B,Dm,stock0){ // fractional years until shortage ≤ 2%
  let S=SHORT0, st=stock0;
  for(let t=0;t<60;t+=0.05){ if(S/st<=0.02) return t; S+=(Dm-B)*0.05; st+=B*0.05; }
  return null;
}
V2.notes[TGT] = "<b>What we found.</b> The \"82,000 net additions in 2024\" is CBS's <i>housing production</i> (new build plus conversions minus non-demolition withdrawals), counted <b>before demolitions</b>. "+
  "After ~11,800 demolitions the stock actually grew by <b>70,420 in 2024 and 70,428 in 2025</b>, so 100,000 is ≈1.4× today's pace, not 1.2×. "+
  "We rebuilt the Primos ending with a simple model (shortage next year = shortage + new demand − net new homes). Primos's own \"2% by ≈2034 at 100k/yr\" only works if demand grows by ≈75,000 a year; the real 2025 drop (396k → 384k) implies ≈58,000. "+
  "That uncertainty about demand is as large as the choice of build rate, so the scenarios below are shown as bands.";
V2.warnings[TGT] = [
  {level:"bad", text:"\"Net additions to the housing stock, 2024 ≈ 82,000\" is not net stock growth. CBS 82235NED: housing production 82,204 but net change in stock 70,420 (86098ENG StockBalance: 70,392). Demolitions (11,814) are not subtracted. The derived \"≈ 1.2×\" should be ≈ 1.4× against real stock growth. The same mislabel appears in chapter 01's 86098ENG card text (\"net additions per year (82k in 2024)\")."},
  {level:"warn", text:"Stale: 2025 is available (production 79,910; net stock growth 70,428)."},
  {level:"warn", text:"\"Shortage reaches 2% by ≈ 2034 at 100k/yr\" implies demand grows ≈ 75,000 homes a year. That is far above CBS's household forecast (86030NED: +53,000/yr on average 2026–2035) and above what the 2024–2025 shortage drop implies (≈ 58,000–65,000). Primos counts would-be households too, so its demand is higher, but readers should know the forecast leans on it."},
  {level:"warn", text:"\"1,034,000 net growth over the forecast horizon\": the horizon is not stated (if 10 years, that is ≈ 103,000/yr). Could not verify against the Primos report."},
  {level:"warn", text:"The Primos headline \"100,000 within reach in 2027\" sits uneasily with CBS's pipeline: 68,510 starts in 2025 and 53,310 in the first three quarters of 2026. With a 2-year median lead time, those starts are 2027's completions."}
];
V2.charts[TGT] = async (D, host, ctx) => {
  const target = rowVal(D,/^Target/i) || 100000;
  /* data: 82235NED (net change, production, new build) with fallback to 86098ENG */
  let yrs=[];
  const A = await safeNeed(ctx,"82235NED");
  if(A && A.raw && A.raw.length){
    const td=timeDim(A), fN=fieldLike(A,/^Nieuwbouw/), fP=fieldLike(A,/^Woningbouw/), fS=fieldLike(A,/^SaldoVoorraad/), fE=fieldLike(A,/^EindstandVoorraad/);
    yrs=A.raw.filter(r=>per(r[td]).type==="Y").map(r=>({x:per(r[td]).x, nb:r[fN], prod:r[fP], net:r[fS], end:r[fE]!=null? r[fE]*1000 : null})).filter(d=>d.x>=2012&&d.net!=null).sort((a,b)=>a.x-b.x);
  }
  if(!yrs.length){
    const B = await safeNeed(ctx,"86098ENG");
    if(B && B.raw){ const td=timeDim(B);
      yrs=B.raw.filter(r=>per(r[td]).type==="Y").map(r=>({x:per(r[td]).x, nb:r.NewConstructionTotal_6, prod:null, net:r.StockBalance_21, end:r.FinalStock_22})).filter(d=>d.net!=null).sort((a,b)=>a.x-b.x); }
  }
  const lastY = yrs[yrs.length-1];
  const stock0 = (lastY && lastY.end) || 8344953;

  /* ---- 1. target gap ---- */
  if(yrs.length){
    const gap=target-lastY.net;
    const c=ctx.card(host,{wide:true,
      headline:`The stock grew by ${fmtK(lastY.net)} homes in ${lastY.x}: ${fmtK(gap)} (${Math.round(gap/target*100)}%) short of the ${fmtK(target)} target`,
      sub:"Netherlands, homes per year. Bars: real growth of the housing stock. Tick: additions before demolitions (the figure usually quoted).",
      caption:"The often-quoted figure counts what was added, not what was knocked down. 10,000–12,000 homes disappear each year, so real growth has been stuck at about 70,000 for two years."});
    const W=760,H=300,m={l:52,r:110,t:22,b:28}; const svg=c.svg(W,H);
    const x=d3g.scaleBand().domain(yrs.map(d=>d.x)).range([m.l,W-m.r]).padding(.28);
    const y=d3g.scaleLinear().domain([0,110000]).range([H-m.b,m.t]);
    [0,25000,50000,75000,100000].forEach(v=>{ el("line",{x1:m.l,x2:W-m.r,y1:y(v),y2:y(v),stroke:v?"var(--grid)":"var(--axis)"},svg); T(svg,m.l-6,y(v)+4,compact(v),{"text-anchor":"end"}); });
    yrs.forEach(d=>T(svg,x(d.x)+x.bandwidth()/2,H-m.b+15,d.x%2===1||d===lastY?d.x:"",{"text-anchor":"middle"}));
    // target from 2022
    const tx0 = yrs.find(d=>d.x>=2022) ? x(yrs.find(d=>d.x>=2022).x)-4 : m.l;
    el("line",{x1:tx0,x2:W-m.r+6,y1:y(target),y2:y(target),stroke:"var(--text-primary)","stroke-dasharray":"5 4","stroke-width":1.25},svg);
    T(svg,W-m.r+10,y(target)+4,`target ${compact(target)}/yr`,{class:"lbl"});
    T(svg,tx0,y(target)-6,"target set in 2022",{});
    yrs.forEach(d=>{
      const g=el("g",{},svg), bx=x(d.x), bw=x.bandwidth();
      el("rect",{x:bx,y:y(Math.max(0,d.net)),width:bw,height:Math.abs(y(0)-y(d.net)),fill:d===lastY?"var(--series-1)":"var(--series-1)",opacity:d.x>=2022?1:.45,rx:2},g);
      if(d.prod!=null) el("line",{x1:bx-2,x2:bx+bw+2,y1:y(d.prod),y2:y(d.prod),stroke:"var(--text-secondary)","stroke-width":2},g);
      el("rect",{x:bx-3,y:m.t,width:bw+6,height:H-m.t-m.b,fill:"transparent"},g);
      g.addEventListener("mousemove",ev=>c.showTip(ev,`<b>${d.x}</b><br>New homes built: ${fmtK(d.nb)}`+(d.prod!=null?`<br>Added before demolitions: ${fmtK(d.prod)}`:"")+`<br>Real stock growth: <b>${fmtK(d.net)}</b>`+(d.x>=2022?`<br>Short of target: ${fmtK(target-d.net)}`:"")));
      g.addEventListener("mouseleave",()=>c.hideTip());
    });
    // gap bracket on last year
    const gx=x(lastY.x)+x.bandwidth()+6;
    el("path",{d:`M${gx},${y(target)} h5 V${y(lastY.net)} h-5`,fill:"none",stroke:"var(--rent)","stroke-width":1.5},svg);
    T(svg,gx+9,(y(target)+y(lastY.net))/2+4,`−${compact(gap)} short`,{class:"lbl",fill:"var(--rent)","font-weight":600});
    const p24=yrs.find(d=>d.x===2024);
    if(p24&&p24.prod!=null){ const px=x(2024)+x.bandwidth()/2;
      el("line",{x1:px,x2:px-40,y1:y(p24.prod)-3,y2:y(p24.prod)-26,stroke:"var(--axis)"},svg);
      T(svg,px-42,y(p24.prod)-30,`"${compact(p24.prod)}" quoted = before demolitions`,{"text-anchor":"end"}); }
  }

  /* ---- 2. scenario fan with slider ---- */
  {
    const scen=[[70000,"Today's pace (70k)","var(--rent)"],[85000,"85k a year","var(--series-4)"],[100000,"Target (100k)","var(--buy)"]];
    const yrsOf=(B)=>{ const a=hit2(B,D_LO,stock0), b=hit2(B,D_HI,stock0); return [a,b]; };
    const fmtRange=(B)=>{ const [a,b]=yrsOf(B); const ya=a==null?null:Math.round(2026+a), yb=b==null?null:Math.round(2026+b);
      if(ya==null) return "not within 60 years"; if(yb==null||yb>2085) return `${ya} at best, possibly never`; return ya===yb? `${ya}` : `${ya}–${yb}`; };
    const c=ctx.card(host,{wide:true,
      headline:`At 100,000 homes a year the shortage is back to a healthy 2% by ${fmtRange(100000)}; at today's 70,000 that is ${fmtRange(70000)}`,
      sub:"Housing shortage as % of the stock, starting from 384,000 (4.6%) in 2026. Each band runs from low new demand (58k households/yr) to high (75k/yr).",
      caption:"How fast the shortage closes depends on two things: how much we build and how many new households appear. Our simple model reproduces Primos's \"2% by ≈2034\" only with the high-demand edge. Use the slider to try a pace."});
    const W=760,H=330,m={l:44,r:170,t:18,b:30}; const svg=c.svg(W,H);
    const N=20, x=d3g.scaleLinear().domain([2026,2026+N]).range([m.l,W-m.r]), y=d3g.scaleLinear().domain([0,6]).range([H-m.b,m.t]);
    [0,1,2,3,4,5,6].forEach(v=>{ el("line",{x1:m.l,x2:W-m.r,y1:y(v),y2:y(v),stroke:v?"var(--grid)":"var(--axis)"},svg); T(svg,m.l-6,y(v)+4,v+"%",{"text-anchor":"end"}); });
    for(let yr=2026;yr<=2026+N;yr+=4) T(svg,x(yr),H-m.b+15,yr,{"text-anchor":"middle"});
    // healthy zone
    el("rect",{x:m.l,y:y(2),width:W-m.l-m.r,height:y(0)-y(2),fill:"var(--series-3)",opacity:.08},svg);
    el("line",{x1:m.l,x2:W-m.r,y1:y(2),y2:y(2),stroke:"var(--series-3)","stroke-width":1.5,"stroke-dasharray":"4 3"},svg);
    T(svg,m.l+6,y(2)+14,"2% = healthy market (enough homes free to move)",{fill:"var(--series-3)"});
    const bandPath=(B)=>{ const lo=simulate(B,D_LO,stock0,SHORT0,N), hi=simulate(B,D_HI,stock0,SHORT0,N);
      const pts=lo.map((d,i)=>({x:d.year, a:Math.min(6.2,d.pct), b:Math.min(6.2,hi[i].pct)}));
      return {area:d3g.area().x(d=>x(d.x)).y0(d=>y(d.a)).y1(d=>y(d.b))(pts), lo, hi}; };
    const ends=[];
    scen.forEach(([B,name,col])=>{
      const bp=bandPath(B);
      el("path",{d:bp.area,fill:col,opacity:.22},svg);
      el("path",{d:d3g.line().x(d=>x(d.year)).y(d=>y(Math.min(6.2,d.pct)))(bp.lo),fill:"none",stroke:col,"stroke-width":1.5},svg);
      el("path",{d:d3g.line().x(d=>x(d.year)).y(d=>y(Math.min(6.2,d.pct)))(bp.hi),fill:"none",stroke:col,"stroke-width":1.5},svg);
      ends.push({name,col,B,yv:(bp.lo[N].pct+bp.hi[N].pct)/2});
    });
    let prev=-99; ends.sort((a,b)=>y(a.yv)-y(b.yv)).forEach(e=>{ const ty=Math.max(prev+28,Math.min(H-m.b-16,y(Math.min(6,e.yv))));
      prev=ty; T(svg,W-m.r+8,ty,e.name,{class:"lbl",fill:e.col,"font-weight":600}); T(svg,W-m.r+8,ty+13,`2% in ${fmtRange(e.B)}`,{}); });
    el("circle",{cx:x(2026),cy:y(SHORT0/stock0*100),r:4,fill:"var(--text-primary)"},svg);
    T(svg,x(2026)+8,y(SHORT0/stock0*100)-8,`2026: ${compact(SHORT0)} homes short (${(SHORT0/stock0*100).toFixed(1)}%)`,{class:"lbl"});
    // slider-driven custom line
    const gU=el("g",{},svg);
    const ctrl=document.createElement("div");
    ctrl.style.cssText="display:flex;align-items:center;gap:10px;font-size:12.5px;margin:4px 0 2px;flex-wrap:wrap";
    ctrl.innerHTML=`<label style="display:flex;align-items:center;gap:8px">Try a build pace <input type="range" min="60000" max="130000" step="5000" value="90000" style="width:180px"></label><span class="out" style="color:var(--text-primary)"></span>`;
    c.box.insertBefore(ctrl, c.box.querySelector(".tip"));
    const inp=ctrl.querySelector("input"), out=ctrl.querySelector(".out");
    const drawU=()=>{ const B=+inp.value||90000; gU.innerHTML=""; const bp=bandPath(B);
      el("path",{d:bp.area,fill:"var(--text-primary)",opacity:.10},gU);
      el("path",{d:d3g.line().x(d=>x(d.year)).y(d=>y(Math.min(6.2,(d.pct))))(bp.lo.map((d,i)=>({year:d.year,pct:(d.pct+bp.hi[i].pct)/2}))),fill:"none",stroke:"var(--text-primary)","stroke-width":2,"stroke-dasharray":"6 3"},gU);
      const per1=B-D_HI, per2=B-D_LO;
      out.innerHTML=`<b>${fmtK(B)} net new homes a year</b> → back to 2% in <b>${fmtRange(B)}</b>. Each year the shortage changes by ${per1>=0?"−":"+"}${fmtK(Math.abs(per1))} to ${per2>=0?"−":"+"}${fmtK(Math.abs(per2))}.`; };
    inp.addEventListener("input",drawU); drawU();
    // hover
    const ov=el("rect",{x:m.l,y:m.t,width:W-m.l-m.r,height:H-m.t-m.b,fill:"transparent"},svg);
    ov.addEventListener("mousemove",ev=>{ const r=svg.getBoundingClientRect(), sx=(ev.clientX-r.left)/r.width*W; const yr=Math.max(2026,Math.min(2026+N,Math.round(x.invert(sx)))); const t=yr-2026;
      c.showTip(ev,`<b>1 Jan ${yr}</b>`+scen.concat([[+inp.value||90000,"Your pace","var(--text-primary)"]]).map(([B,name,col])=>{ const lo=simulate(B,D_LO,stock0,SHORT0,N)[t], hi=simulate(B,D_HI,stock0,SHORT0,N)[t];
        return `<div><i style="background:${col}"></i>${name}: ${compact(Math.max(0,lo.S))}–${compact(Math.max(0,hi.S))} short</div>`; }).join("")); });
    ov.addEventListener("mouseleave",()=>c.hideTip());
  }

  /* ---- 3. where each year's new homes go ---- */
  {
    const rows=[[70000,"Today (≈70k net)"],[85000,"85k a year"],[100000,"Target 100k"],[120000,"120k a year"]];
    const gapTo2 = SHORT0 - 0.02*stock0;
    const c=ctx.card(host,{
      headline:"Of every 100,000 new homes, 58,000–75,000 just keep up with new households",
      sub:"Net new homes per year, split into the part taken by new demand and the part that actually shrinks the shortage.",
      caption:`Only what is left over closes the gap of ≈${compact(gapTo2)} homes to a healthy market. That is why going from 70k to 100k (1.4×) speeds up the end of the shortage many times over.`});
    const W=520,H=230,m={l:112,r:20,t:30,b:30}; const svg=c.svg(W,H);
    const x=d3g.scaleLinear().domain([0,130000]).range([m.l,W-m.r]); const rh=(H-m.t-m.b)/rows.length;
    [0,25000,50000,75000,100000,125000].forEach(v=>{ el("line",{x1:x(v),x2:x(v),y1:m.t,y2:H-m.b,stroke:v?"var(--grid)":"var(--axis)"},svg); T(svg,x(v),H-m.b+14,compact(v),{"text-anchor":"middle"}); });
    el("rect",{x:x(D_LO),y:m.t-4,width:x(D_HI)-x(D_LO),height:H-m.t-m.b+4,fill:"var(--context)",opacity:.35},svg);
    T(svg,(x(D_LO)+x(D_HI))/2,m.t-10,"new households per year",{"text-anchor":"middle",class:"lbl"});
    rows.forEach(([B,name],i)=>{
      const yy=m.t+i*rh+rh*0.2, bh=rh*0.6, g=el("g",{},svg);
      el("rect",{x:x(0),y:yy,width:x(Math.min(B,D_LO))-x(0),height:bh,fill:"var(--context)"},g);
      if(B>D_LO) el("rect",{x:x(D_LO),y:yy,width:x(Math.min(B,D_HI))-x(D_LO),height:bh,fill:"var(--series-1)",opacity:.35},g);
      if(B>D_HI) el("rect",{x:x(D_HI),y:yy,width:x(B)-x(D_HI),height:bh,fill:"var(--series-1)"},g);
      T(g,m.l-8,yy+bh/2+4,name,{"text-anchor":"end",class:"lbl"});
      const lo=B-D_HI, hi=B-D_LO;
      const yrsTxt = lo>0? `${Math.round(gapTo2/hi)}–${Math.round(gapTo2/lo)} yrs` : hi>0? `${Math.round(gapTo2/hi)}+ yrs` : "never";
      if(B<=D_HI) T(g,x(B)+6,yy+bh/2+4,lo<0?`shortage may grow`:"",{fill:"var(--rent)"});
      g.addEventListener("mousemove",ev=>c.showTip(ev,`<b>${fmtK(B)} net new homes/yr</b><br>Shrinks the shortage by ${fmtK(Math.max(lo,0))}–${fmtK(hi)} a year${lo<0?` (or grows it by up to ${fmtK(-lo)})`:""}<br>Rough time to 2%: <b>${yrsTxt}</b>`));
      g.addEventListener("mouseleave",()=>c.hideTip());
    });
  }
};

/* ================================================================
   MANUAL: Building progress by province (Woondeals)
   ================================================================ */
const WD="Building progress by province (Woondeals)";
V2.notes[WD] = "<b>What we found.</b> Only 3 of 12 provinces are filled in, so no ranking is possible yet. What is there is telling: Limburg (57% realised, 279% plan capacity) has plans for almost three times what it still needs, while Zuid-Holland, the province with the largest shortage, is at 29%. "+
  "The lead-time table (86260NED) adds a twist: in 2025 a new home in Limburg took a median 18 months from permit to keys, in Zuid-Holland 26.";
V2.warnings[WD] = [
  {level:"warn", text:"Incomplete: 9 of 12 provinces are missing, and Zuid-Holland and Flevoland each have only one of the two indicators."},
  {level:"warn", text:"The source is cited as \"autumn 2025 / spring 2026\": the figures may come from two different monitor editions and should not be mixed in one ranking without a date per value."},
  {level:"warn", text:"The \"even pace\" marker is our assumption: deals run 2022–2030, and figures run to about mid-2025 (3.5 of 9 years ≈ 39%). The 130% line is the usual rule of thumb for plan capacity (some plans always drop out)."}
];
V2.charts[WD] = async (D, host, ctx) => {
  const pct=s=>{ const v=parseNum(s); return v==null||String(s).trim()===""? null : v; };
  const known=(D.rows||[]).filter(r=>!/other|overig/i.test(r[0])).map(r=>({name:String(r[0]),real:pct(r[1]),pipe:pct(r[2])}));
  const missing=(D.rows||[]).filter(r=>/other|overig/i.test(r[0])).map(r=>parseNum(r[0])).find(v=>v)||9;
  // lead times per province, 2025
  const lt={}; const LD=await safeNeed(ctx,"86260NED");
  if(LD&&LD.raw){ const L=LT(LD), regs=LD.dimLabels[L.reg]||{};
    Object.keys(regs).filter(k=>/^PV/.test(k)).forEach(k=>{ const ys=L.yearly(new RegExp("^"+k+"$")); if(ys.length) lt[cleanRegion(regs[k])]={v:ys[ys.length-1].r[L.f.med],y:ys[ys.length-1].x}; }); }
  const lim=known.find(k=>/limburg/i.test(k.name)), zh=known.find(k=>/zuid-holland/i.test(k.name));
  const c=ctx.card(host,{
    headline: lim&&zh? `Limburg has built ${lim.real}% of its deal; Zuid-Holland, with the biggest shortage, ${zh.real}%` : "Building progress on the provincial housing deals",
    sub:"Woondeals 2022–2030. Left: homes built as % of the target. Right: permitted + hard plans as % of what is still to build. Only the provinces collected so far.",
    caption:"A province can have plenty of plans (Limburg: almost 3× its remaining task) and still build slowly. In the Randstad the problem is not plans on paper but getting them through permits and onto the grid."});
  const W=520,H=70+known.length*34,m={t:34,l:104}; const svg=c.svg(W,H);
  const pw=(W-m.l-20)/2, gap=20;
  const xr=d3g.scaleLinear().domain([0,100]).range([m.l,m.l+pw-gap]);
  const xp=d3g.scaleLinear().domain([0,300]).range([m.l+pw,m.l+2*pw]);
  T(svg,m.l,14,"Realised share of target",{class:"lbl","font-weight":600}); T(svg,m.l+pw,14,"Plan capacity vs. remaining task",{class:"lbl","font-weight":600});
  const yB=m.t+known.length*34;
  [0,50,100].forEach(v=>{ el("line",{x1:xr(v),x2:xr(v),y1:m.t-6,y2:yB,stroke:"var(--grid)"},svg); T(svg,xr(v),yB+14,v+"%",{"text-anchor":"middle"}); });
  [0,100,200,300].forEach(v=>{ el("line",{x1:xp(v),x2:xp(v),y1:m.t-6,y2:yB,stroke:"var(--grid)"},svg); T(svg,xp(v),yB+14,v+"%",{"text-anchor":"middle"}); });
  const even=(2025.5-2022)/9*100;
  el("line",{x1:xr(even),x2:xr(even),y1:m.t-8,y2:yB,stroke:"var(--text-secondary)","stroke-dasharray":"3 3"},svg); T(svg,xr(even),m.t-10,`even pace ≈${even.toFixed(0)}%`,{"text-anchor":"middle"});
  el("line",{x1:xp(130),x2:xp(130),y1:m.t-8,y2:yB,stroke:"var(--text-secondary)","stroke-dasharray":"3 3"},svg); T(svg,xp(130),m.t-10,"130% rule of thumb",{"text-anchor":"middle"});
  known.forEach((k,i)=>{
    const yy=m.t+i*34+12, g=el("g",{},svg), l=lt[k.name];
    T(g,m.l-8,yy+4,k.name,{"text-anchor":"end",class:"lbl"});
    if(l) T(g,m.l-8,yy+16,`${l.v.toFixed(0)} mo build time`,{"text-anchor":"end","font-size":9.5});
    const dot=(X,v,good)=>{ el("line",{x1:X(0),x2:X(Math.min(v,X.domain()[1])),y1:yy,y2:yy,stroke:"var(--grid)","stroke-width":3},g);
      el("circle",{cx:X(Math.min(v,X.domain()[1])),cy:yy,r:6,fill:good?"var(--series-3)":"var(--rent)"},g); T(g,X(Math.min(v,X.domain()[1]))+(v>X.domain()[1]*0.85?-10:10),yy+4,v+"%",{"text-anchor":v>X.domain()[1]*0.85?"end":"start",class:"lbl"}); };
    if(k.real!=null) dot(xr,k.real,k.real>=even); else T(g,xr(0),yy+4,"not collected",{"font-style":"italic"});
    if(k.pipe!=null) dot(xp,k.pipe,k.pipe>=130); else T(g,xp(0),yy+4,"not collected",{"font-style":"italic"});
    g.addEventListener("mousemove",ev=>c.showTip(ev,`<b>${esc(k.name)}</b><br>Realised: ${k.real!=null?k.real+"%":"–"}<br>Plan capacity: ${k.pipe!=null?k.pipe+"%":"–"}`+(l?`<br>Median build time ${l.y}: ${l.v} months`:"")));
    g.addEventListener("mouseleave",()=>c.hideTip());
  });
  T(svg,m.l,yB+32,`+ ${missing} provinces still to collect`,{"font-style":"italic"});
};

/* ================================================================
   MANUAL: What is blocking construction
   ================================================================ */
const BL="What is blocking construction";
V2.notes[BL] = "<b>What we found.</b> Combined with the lead-time table: Noord-Brabant's 18,500 delayed homes equal about <b>1.6 years</b> of everything the province finished in 2025 (11,292 homes), and the €410 million cost works out at roughly <b>€22,000 per delayed home</b>.";
V2.warnings[BL] = [
  {level:"warn", text:"The figures have different scopes (one province vs. the whole country) and different meanings of \"affected\" (delayed, more expensive, or blocked). They show that the locks exist, not how they compare."},
  {level:"warn", text:"The grid figure (> 30%) is the same IPO/VNG number as on the grid-congestion card; it is one source, not two confirmations. Numbers after the July 2026 grid-capacity rule change are not in yet."}
];
V2.charts[BL] = async (D, host, ctx) => {
  const rows=D.rows||[];
  const grid=parseNum((rows.find(r=>/grid/i.test(r[0]))||[])[1])||30;
  const nit=parseNum((rows.find(r=>/nitrogen permits/i.test(r[0]))||[])[1])||99.5;
  const brRow=(rows.find(r=>/nitrogen \+ grid/i.test(r[0]))||[])[1]||"";
  const brHomes=parseNum(brRow)||18500; const brEur=(String(brRow).match(/€\s*([\d,.]+)\s*million/i)||[])[1]; const eur=brEur? parseNum(brEur)*1e6 : 410e6;
  let brDone=null, brYear=null; const LD=await safeNeed(ctx,"86260NED");
  if(LD&&LD.raw){ const L=LT(LD); const ys=L.yearly(/^PV30$/); if(ys.length){ brDone=ys[ys.length-1].r[L.f.n]; brYear=ys[ys.length-1].x; } }
  const c=ctx.card(host,{wide:true,
    headline:`Nitrogen rules touch ${nit}% of housing projects in Noord-Holland; a full power grid at least ${grid}% nationwide`,
    sub:"Three locks on construction, each in its own scope. Squares: 100 housing projects (or homes). Right: delayed homes in Noord-Brabant vs. what the province builds in a year.",
    caption:"These, not land, are what hold building back. The squares are not comparable across panels; they show that each lock reaches a large share of projects."});
  const W=760,H=250; const svg=c.svg(W,H);
  const waffle=(ox,share,col,title,scope)=>{
    const s=15, g=2;
    T(svg,ox,16,title,{class:"lbl","font-weight":600}); T(svg,ox,30,scope,{});
    for(let i=0;i<100;i++){ const cx=ox+(i%10)*(s+g), cy=40+Math.floor(i/10)*(s+g);
      const fill = i+1<=Math.floor(share) ? col : "var(--grid)";
      el("rect",{x:cx,y:cy,width:s,height:s,rx:2,fill},svg);
      if(i===Math.floor(share) && share%1>0) el("rect",{x:cx,y:cy,width:s*(share%1),height:s,rx:1,fill:col},svg); }
    T(svg,ox,40+10*(s+g)+14,`${share>=99?"":"more than "}${share}% affected`,{class:"lbl",fill:col,"font-weight":600});
  };
  waffle(10,grid,"var(--series-1)","Power grid full","Netherlands · IPO/VNG 2026");
  waffle(250,nit,"var(--series-4)","Nitrogen permits","Noord-Holland only");
  // Brabant bar
  const ox=500, bw=240; T(svg,ox,16,"Nitrogen + grid, Noord-Brabant",{class:"lbl","font-weight":600}); T(svg,ox,30,"homes delayed vs. homes finished in a year",{});
  const mx=Math.max(brHomes,brDone||0)*1.05, X=v=>ox+v/mx*bw;
  el("rect",{x:ox,y:60,width:X(brHomes)-ox,height:26,fill:"var(--rent)",rx:2},svg); T(svg,ox,54,`${fmtK(brHomes)} homes delayed`,{class:"lbl"});
  if(brDone){ el("rect",{x:ox,y:118,width:X(brDone)-ox,height:26,fill:"var(--context)",rx:2},svg); T(svg,ox,112,`${fmtK(brDone)} homes finished in all of ${brYear}`,{class:"lbl"});
    T(svg,ox,170,`= ${(brHomes/brDone).toFixed(1)} years of the province's building`,{class:"lbl","font-weight":600,fill:"var(--rent)"}); }
  T(svg,ox,190,`Cost ≈ €${Math.round(eur/1e6)} million ≈ €${fmtK(Math.round(eur/brHomes/1000)*1000)} per delayed home`,{});
};

/* ================================================================
   MANUAL: Grid congestion map
   ================================================================ */
const GC="Grid congestion map (Netbeheer Nederland capacity map)";
V2.warnings[GC] = [
  {level:"warn", text:"The map layers themselves are not collected yet, so only one national figure (> 30%) is available. \"Affected\" is not defined (delayed, waiting list, or blocked), and it is unclear whether it counts projects or homes."},
  {level:"warn", text:"The home count in the chart is our rough translation: > 30% applied to the homes finished in the latest year. Treat it as an order of magnitude."}
];
V2.charts[GC] = async (D, host, ctx) => {
  const share=parseNum(((D.rows||[]).find(r=>/share/i.test(r[0]))||[])[1])||30;
  let done=null, yr=null; const A=await safeNeed(ctx,"86098ENG");
  if(A&&A.raw){ const td=timeDim(A); const f=fieldLike(A,/^NewConstructionTotal/); const r=A.raw.filter(r=>per(r[td]).type==="Y"&&r[f]!=null).sort((a,b)=>per(a[td]).x-per(b[td]).x).pop(); if(r){ done=r[f]; yr=per(r[td]).x; } }
  if(!done){ done=69189; yr=2025; }
  const n=Math.round(done/1000), hit=Math.round(n*share/100);
  const c=ctx.card(host,{
    headline:`More than ${share}% of housing construction waits on a full power grid: roughly ${fmtK(hit*1000)}+ homes a year`,
    sub:`Each square = 1,000 of the ${fmtK(done)} new homes finished in ${yr}. Coloured: the share in grid-congested areas (> ${share}%).`,
    caption:"A home without a grid connection cannot be handed over. In congested areas new connections join a waiting list, which adds months on top of the permit-to-keys time."});
  const W=520,H=190; const svg=c.svg(W,H); const cols=14, s=22, g=4, ox=16, oy=10;
  for(let i=0;i<n;i++){ const x=ox+(i%cols)*(s+g), y=oy+Math.floor(i/cols)*(s+g);
    const r=el("rect",{x,y,width:s,height:s,rx:3,fill:i<hit?"var(--series-1)":"var(--context)",opacity:i<hit?1:.55},svg);
    r.addEventListener("mousemove",ev=>c.showTip(ev,i<hit?"≈1,000 homes in a grid-congested area":"≈1,000 homes elsewhere")); r.addEventListener("mouseleave",()=>c.hideTip()); }
  const lx=ox+cols*(s+g)+10;
  T(svg,lx,oy+14,`≈${fmtK(hit*1000)}`,{class:"lbl","font-weight":600,fill:"var(--series-1)","font-size":16});
  T(svg,lx,oy+30,"homes a year",{}); T(svg,lx,oy+43,"in congested areas",{});
};

/* ================================================================
   MANUAL: Land use 2022 + land needed
   ================================================================ */
const LU="Land use 2022, and how much land the shortage needs";
V2.notes[LU] = "<b>What we found.</b> We re-did every sum. They hold within rounding: 8.35 million homes on 258,068 ha of residential land is 32.4 homes/ha, so 384,000 homes need ≈11,900 ha (0.35% of land). "+
  "At built-up density (21.3/ha) it is ≈18,000 ha, which is <b>0.54% of the land</b> or 0.43% of land + water; the card's \"≈0.4% of the country\" uses the larger land + water total. "+
  "Even 1,034,000 homes need only 32,000–49,000 ha. For scale: in 2022 there were already <b>19,908 ha of building sites</b> and 12,978 ha of greenhouses. "+
  "The 2.5 homes/ha figure is rightly called misleading: it spreads homes over farmland and nature.";
V2.warnings[LU] = [
  {level:"warn", text:"Mixed denominators: \"0.35% of land area\" (3,362,600 ha of land) and \"≈0.4% of the country\" / \"≈1.2% of the country\" (4,154,337 ha incl. water) sit side by side. Against land only, the built-up estimates are 0.54% and 1.45%. The category percentages also mix the two (farmland 52% of land + water, but 64% of land)."},
  {level:"warn", text:"Densities divide today's stock (≈8.35 million, end 2025) by 2022 land use. With the 2022 stock (8.05 million) residential density is 31.2/ha, so ≈12,300 ha. Small, but the year should match."},
  {level:"warn", text:"Residential-land density is a net density: new neighbourhoods also need roads, schools and parks, so the real footprint is perhaps 1.5–2× larger (≈0.5–0.7% of land). The conclusion (land is not the bottleneck) still holds."}
];
V2.charts[LU] = async (D, host, ctx) => {
  const rows=D.rows||[];
  const g=(re,fb)=>rowVal(D,re)||fb;
  const cat={agri:g(/^Agricultural/i,2159516), nat:g(/^Natural/i,548689), built:g(/^Built-up/i,392557), rec:g(/^Recreational/i,120903), traf:g(/^Traffic/i,103568), semi:g(/^Semi-built/i,37368), res:g(/^Residential land/i,258068)};
  const landTxt=(rows.find(r=>/^Residential land/i.test(r[0]))||[])[2]||""; const landM=String(landTxt).replace(/,/g,"").match(/(\d{6,})\s*ha/);
  const LAND= landM? +landM[1] : 3362600;
  const STOCK=8350000, dens=STOCK/cat.res, densB=STOCK/cat.built;
  const need384=SHORT0/dens, need384b=SHORT0/densB, need1m=1034000/dens, need1mb=1034000/densB;

  /* ---- 1. 1,000-square waffle of Dutch land ---- */
  {
    const c=ctx.card(host,{wide:true,
      headline:`All ${fmtK(SHORT0)} missing homes would fit on ${(need384/LAND*100).toFixed(2)}% of Dutch land: ${(need384/LAND*1000).toFixed(1)} of these 1,000 squares`,
      sub:`Dutch land (excl. water), 2022. Each square = 0.1% ≈ ${fmtK(LAND/1000)} ha. Red: land for 384,000 homes at today's residential density (${dens.toFixed(0)} homes/ha).`,
      caption:`Farmland covers ${(cat.agri/LAND*100).toFixed(0)}% of the land, housing ${(cat.res/LAND*100).toFixed(1)}%. Even the full ≈1 million homes of the forecast need about ${(need1m/LAND*100).toFixed(0)}–${(need1mb/LAND*100).toFixed(1)}%. Land is not what's missing.`});
    const parts=[["Missing homes (384k)",need384,"var(--rent)",1],["Housing",cat.res-need384,"var(--buy)",1],["Other built-up (shops, offices, industry)",cat.built-cat.res,"var(--buy)",.45],
      ["Roads, rail, airports",cat.traf,"var(--text-secondary)",.45],["Semi-built (building sites, dumps)",cat.semi,"var(--series-4)",.55],["Parks, sports, recreation",cat.rec,"var(--series-3)",.45],
      ["Nature and forest",cat.nat,"var(--series-3)",.85],["Farmland",cat.agri,"var(--context)",.75]];
    const tot=parts.reduce((a,p)=>a+p[1],0), cells=parts.map(p=>p[1]/tot*1000);
    const W=760,H=256, rowsN=20, s=11, gp=1.2, ox=4, oy=6; const svg=c.svg(W,H);
    const cellOf=i=>({x:ox+Math.floor(i/rowsN)*(s+gp), y:oy+(i%rowsN)*(s+gp)});
    const cum=[]; let acc=0; cells.forEach(v=>{acc+=v; cum.push(acc);});
    const draw=(i,p,frac)=>{ const q=cellOf(i);
      const r=el("rect",{x:q.x,y:q.y,width:s,height:s,rx:1.5,fill:p[2],opacity:p[3]},svg);
      if(frac){ el("rect",{x:q.x,y:q.y,width:s,height:s,rx:1.5,fill:"var(--buy)"},svg); el("rect",{x:q.x,y:q.y,width:s,height:s*frac,rx:1.5,fill:"var(--rent)"},svg); }
      r.addEventListener("mousemove",ev=>c.showTip(ev,`<b>${esc(p[0])}</b><br>${fmtK(p[1])} ha · ${(p[1]/LAND*100).toFixed(2)}% of land`)); r.addEventListener("mouseleave",()=>c.hideTip()); };
    let idx=0;
    parts.forEach((p,pi)=>{
      if(pi===0){ const full=Math.floor(cells[0]); for(;idx<full;idx++) draw(idx,p); const fr=cells[0]-full; if(fr>0.05){ draw(idx,p,fr); idx++; } return; }
      const end = pi===parts.length-1 ? 1000 : Math.round(cum[pi]);
      for(;idx<end&&idx<1000;idx++) draw(idx,p);
    });
    const lgx=ox+Math.ceil(1000/rowsN)*(s+gp)+14;
    parts.forEach((p,i)=>{ const yy=oy+10+i*28; el("rect",{x:lgx,y:yy-9,width:11,height:11,rx:1.5,fill:p[2],opacity:p[3]},svg);
      T(svg,lgx+16,yy,p[0].length>26?p[0].replace(/\s*\(.*\)/,""):p[0],{class:"lbl"}); T(svg,lgx+16,yy+12,`${(p[1]/LAND*100).toFixed(p[1]/LAND<0.01?2:1)}% · ${compact(p[1])} ha`,{}); });
  }

  /* ---- 2. proportional squares ---- */
  {
    let bouw=19908, glas=12978, bedr=94793, flevo=141494;
    const L=await safeNeed(ctx,"86211NED");
    if(L&&L.raw){ const gd=geoDim(L); const nl=L.raw.find(r=>/^NL/.test(r[gd])), fl=L.raw.find(r=>/^PV24/.test(r[gd]));
      if(nl){ bouw=nl.Bouwterrein_24??bouw; glas=nl.Glastuinbouw_34??glas; bedr=nl.Bedrijfsterrein_19??bedr; } if(fl&&fl.TotaalLand_5) flevo=fl.TotaalLand_5; }
    const items=[
      {n:["384,000","missing homes"],v:need384,col:"var(--rent)",note:`at ${dens.toFixed(0)} homes/ha (residential density)`},
      {n:["Building sites","in 2022"],v:bouw,col:"var(--series-4)",note:"land already marked as building site (all uses)"},
      {n:["1,034,000 homes","(forecast growth)"],v:need1m,col:"var(--rent)",op:.55,note:`at ${dens.toFixed(0)} homes/ha; ${compact(need1mb)} ha at built-up density`},
      {n:["Business","parks"],v:bedr,col:"var(--context)",note:"all business and industrial estates"},
      {n:["Flevoland","(land only)"],v:flevo,col:"var(--context)",op:.6,note:"the youngest province, reclaimed from the sea"}];
    const c=ctx.card(host,{wide:true,
      headline:`The whole shortage needs less land (${fmtK(Math.round(need384/100)*100)} ha) than the building sites that already exist (${fmtK(bouw)} ha)`,
      sub:"Areas in hectares, drawn as squares to scale.",
      caption:`Even at the looser built-up density (${densB.toFixed(0)} homes/ha) the 384,000 homes need ≈${fmtK(Math.round(need384b/100)*100)} ha. The Netherlands' greenhouses alone cover ${fmtK(glas)} ha. Reclaiming land from the sea would solve a problem the country doesn't have.`});
    const W=760,H=270, gap=30, base=200; const k=Math.sqrt(1)*0.48; const svg=c.svg(W,H);
    const sides=items.map(d=>Math.sqrt(d.v)*k); const totW=sides.reduce((a,b)=>a+b,0)+gap*(items.length-1); let x=(W-totW)/2;
    items.forEach((d,i)=>{ const s=sides[i]; const g=el("g",{},svg);
      el("rect",{x,y:base-s,width:s,height:s,fill:d.col,opacity:d.op||1,rx:1},g);
      T(g,x+s/2,base+16,d.n[0],{"text-anchor":"middle",class:"lbl","font-weight":600}); T(g,x+s/2,base+29,d.n[1],{"text-anchor":"middle"});
      T(g,x+s/2,base+44,`${compact(d.v)} ha`,{"text-anchor":"middle"});
      g.addEventListener("mousemove",ev=>c.showTip(ev,`<b>${esc(d.n.join(" "))}</b>: ${fmtK(d.v)} ha<br>${(d.v/LAND*100).toFixed(2)}% of Dutch land<br><span style="opacity:.75">${esc(d.note)}</span>`)); g.addEventListener("mouseleave",()=>c.hideTip());
      x+=s+gap; });
  }
};

})();
