/* Chapter 02 — v2 story charts. Registers into window.V2 (see datasets.html).
   Everything is wrapped in an IIFE so no top-level names collide with sibling chapter files. */
(function(){
"use strict";
const V = window.V2;

/* ---------------------------------------------------------------- helpers */
const NUM = s => { if(s==null||s==="") return null; if(typeof s==="number") return s;
  const m = String(s).replace(/,/g,"").match(/-?\d+(\.\d+)?/); return m? +m[0] : null; };
const N0 = v => (v==null||isNaN(v))? "–" : Math.round(v).toLocaleString("en-US");
const SG = v => (v>0?"+":v<0?"−":"")+N0(Math.abs(v));
const P = (v,d=1) => (v==null||isNaN(v))? "–" : v.toFixed(d)+"%";
const kfmt = v => (v==null||isNaN(v))? "–" : Math.abs(v)>=1e6? (v/1e6).toFixed(2).replace(/0$/,"")+"M" : Math.abs(v)>=1000? Math.round(v/1000)+"k" : String(Math.round(v));
const SKFMT = v => (v>0?"+":v<0?"−":"")+kfmt(Math.abs(v));
function T(p,x,y,s,a={}){ const t=el("text",Object.assign({x,y},a),p); t.textContent=s; return t; }
function L(p,x1,y1,x2,y2,a={}){ return el("line",Object.assign({x1,y1,x2,y2,stroke:"var(--grid)","stroke-width":1},a),p); }
function R(p,x,y,w,h,a={}){ return el("rect",Object.assign({x,y,width:Math.max(0,w),height:Math.max(0,h)},a),p); }
function multi(p,x,y,lines,a={}){ const t=el("text",Object.assign({x,y},a),p);
  lines.forEach((s,i)=>{ const ts=el("tspan",{x,dy:i?13:0},t); ts.textContent=s; }); return t; }
function hover(node,c,html){ node.addEventListener("mousemove",ev=>c.showTip(ev,typeof html==="function"?html():html)); node.addEventListener("mouseleave",()=>c.hideTip()); }
const span = t => [t[0], t[t.length-1]];
const lin = (d0,d1,r0,r1) => v => r0+(v-d0)/((d1-d0)||1)*(r1-r0);
function pearson(a,b){ const n=a.length; if(n<3) return NaN; const ma=d3.mean(a), mb=d3.mean(b); let c=0,va=0,vb=0;
  for(let i=0;i<n;i++){ c+=(a[i]-ma)*(b[i]-mb); va+=(a[i]-ma)**2; vb+=(b[i]-mb)**2; } return c/Math.sqrt(va*vb); }
/* push labels apart vertically: items [{y}] sorted, min gap */
function declutter(items,gap=12,top=-Infinity,bottom=Infinity){
  items.sort((a,b)=>a.y-b.y);
  for(let i=1;i<items.length;i++) if(items[i].y-items[i-1].y<gap) items[i].y=items[i-1].y+gap;
  const over=items.length? items[items.length-1].y-bottom : 0;
  if(over>0){ items.forEach(d=>d.y-=over); for(let i=items.length-2;i>=0;i--) if(items[i+1].y-items[i].y<gap) items[i].y=items[i+1].y-gap; }
  items.forEach(d=>{ if(d.y<top) d.y=top; }); return items;
}

/* Dumbbell: items [{label,a,b,group?,hi?,color?,tip?}] → one row each; a = earlier, b = later */
function dumbbell(c,{items,W=520,fmt=P,aLab,bLab,ca="var(--context)",cb="var(--series-1)",left=180,rowH=22,extra,min0=true}){
  const rows=[]; let prev=null;
  items.forEach(d=>{ if(d.group && d.group!==prev){ rows.push({header:d.group}); prev=d.group; } rows.push(d); });
  const m={l:left,r:96,t:30,b:26}, H=m.t+m.b+rows.length*rowH;
  const svg=c.svg(W,H);
  const vals=items.flatMap(d=>[d.a,d.b]).filter(v=>v!=null&&!isNaN(v));
  const t=niceTicks(min0?0:Math.min(...vals), Math.max(...vals), 4), [lo,hi]=span(t);
  const X=lin(lo,hi,m.l,W-m.r);
  t.forEach(v=>{ L(svg,X(v),m.t-6,X(v),H-m.b); T(svg,X(v),H-m.b+14,fmt(v),{"text-anchor":"middle"}); });
  el("circle",{cx:m.l+4,cy:10,r:4.5,fill:ca},svg); T(svg,m.l+13,14,aLab);
  const off=m.l+30+aLab.length*6;
  el("circle",{cx:off,cy:10,r:5,fill:cb},svg); T(svg,off+9,14,bLab);
  rows.forEach((d,i)=>{ const y=m.t+i*rowH+rowH/2;
    if(d.header){ T(svg,4,y+4,d.header.toUpperCase(),{style:"font-size:10px;letter-spacing:.06em;font-weight:600"}); return; }
    const g=el("g",{},svg);
    T(g,m.l-10,y+4,d.label,{"text-anchor":"end",class:"lbl","font-weight":d.hi?600:400});
    if(d.a!=null&&d.b!=null) L(g,X(d.a),y,X(d.b),y,{stroke:"var(--axis)","stroke-width":2});
    if(d.a!=null) el("circle",{cx:X(d.a),cy:y,r:4.5,fill:ca},g);
    if(d.b!=null) el("circle",{cx:X(d.b),cy:y,r:5,fill:d.color||cb},g);
    const right=Math.max(d.a??-Infinity, d.b??-Infinity);
    T(g,X(right)+9,y+4,extra?extra(d):fmt(d.b),{class:d.hi?"lbl":""});
    R(g,0,y-rowH/2,W,rowH,{fill:"transparent"});
    hover(g,c,`<b>${esc(d.label)}</b><br>${esc(aLab)}: ${fmt(d.a)}<br>${esc(bLab)}: ${fmt(d.b)}${d.tip||""}`);
  });
  return svg;
}

/* ================================================================ CHAPTER STORY */
V.stories.s2 = "The Netherlands is about <b>384,000 homes short</b> (4.6% of all homes): 427,000 households are looking and only 43,000 homes are free. "+
  "You can see it in people: <b>1 in 10 adults</b>, and more than 1 in 4 young adults still living with their parents, want to move but can't find a home, and the number of homeless adults rose to <b>33,000</b>. "+
  "Households keep growing faster than homes are added, mostly because more people live alone. At 2025's pace of about 70,000 net new homes a year, the gap would not close until around 2041. "+
  "Empty homes are no way out: about 2.5% of homes have nobody registered, mostly between occupants, and only 43,000 are actually on offer.";

/* ================================================================ 86165NED — municipalities 2025 */
V.notes["86165NED"] = "<b>What we found</b>Nationally there are 8.43 million households and 8.27 million homes, a gap of about 156,000. But the gap per municipality is not a shortage map. It ranks student towns at the top, because students sharing a house count as separate households in one home. At the bottom are coastal municipalities full of holiday homes. Housing prices (WOZ) have nothing to do with it (correlation ≈ 0.1).";
V.warnings["86165NED"] = [
  {level:"bad", text:"The v1 chart “More households than homes” is misleading. Households − dwellings (absolute) mostly measures <i>size</i> and <i>students</i>: Amsterdam leads because it is biggest, then Utrecht, Groningen and Nijmegen because of student rooms (Wageningen: 132 households per 100 homes). 206 of 342 municipalities have <i>more homes than households</i> (Sluis: 81 per 100, because of holiday homes). The national gap (≈156,000) is less than half the Primos shortage (384,000), which accounts for vacancy, second homes and people in special housing. Use households per 100 homes, and don't call it a shortage."},
  {level:"warn", text:"The two income fields in <code>select</code> (GemiddeldInkomen…_77/_78) are empty for all 342 municipalities. CBS publishes 2025 income later."},
  {level:"warn", text:"Mixed reference dates: the stock and households are counted on 1 January 2025, new-build homes are <i>during</i> 2025 (the total of 69,189 matches table 86098ENG for 2025), and the “2025” WOZ value is valued on 1 January 2024."},
  {level:"warn", text:"Tenure shares are rounded whole percentages and need not add to 100 (Sluis: 67 + 28 = 95, with the rest of unknown ownership)."}
];
V.charts["86165NED"] = async (D, host, ctx) => {
  const gd = D.dimLabels.WijkenEnBuurten? "WijkenEnBuurten" : geoDim(D);
  const rows = D.raw.filter(r=>/^GM/.test(r[gd]||"") && r.HuishoudensTotaal_29>0 && r.Woningvoorraad_35>0);
  if(!rows.length) throw new Error("No municipality rows with households and homes");
  const name = r => cleanRegion(label(D,gd,r[gd]));

  /* --- 1. scatter: households per 100 homes vs WOZ */
  {
    const pts = rows.filter(r=>r.GemiddeldeWOZWaardeVanWoningen_39!=null).map(r=>({k:r[gd], n:name(r), hh:r.HuishoudensTotaal_29, st:r.Woningvoorraad_35,
      ratio:r.HuishoudensTotaal_29/r.Woningvoorraad_35*100, woz:r.GemiddeldeWOZWaardeVanWoningen_39*1000}));
    const STUD = new Set(["GM0289","GM0268","GM0014","GM0503","GM0344","GM0546","GM0935"]);
    const LAB = {GM0289:"r",GM0268:"r",GM0014:"l",GM0503:"r",GM0344:"r",GM0546:"l",GM0363:"r",GM1714:"r",GM1695:"r",GM0717:"r",GM0473:"r",GM0417:"r",GM0377:"l"};
    const top = pts.reduce((a,b)=>b.ratio>a.ratio?b:a, pts[0]);
    const r = pearson(pts.map(p=>p.ratio), pts.map(p=>p.woz));
    const nMore = rows.filter(x=>x.HuishoudensTotaal_29>x.Woningvoorraad_35).length;
    const c = ctx.card(host,{wide:true,
      headline:`${esc(top.n)} has ${Math.round(top.ratio)} households per 100 homes. The “more households than homes” gap tracks students, not prices`,
      sub:`Each dot is a municipality, 2025. Horizontal: households per 100 homes. Vertical: average WOZ value. Dot size: number of households. Correlation between the two: ${isNaN(r)?"–":r.toFixed(2)}.`,
      caption:`Students in a shared house each count as a household, but the house is one home, so university towns (orange) top any “households − homes” ranking. Coastal municipalities with many holiday homes (green) have far more homes than households. Only ${nMore} of ${rows.length} municipalities have more households than homes at all.`});
    const W=860,H=430,m={l:64,r:24,t:18,b:40}, svg=c.svg(W,H);
    const xt=niceTicks(d3.min(pts,p=>p.ratio)-1, d3.max(pts,p=>p.ratio)+1, 8), yt=niceTicks(d3.min(pts,p=>p.woz), d3.max(pts,p=>p.woz), 6);
    const X=lin(...span(xt),m.l,W-m.r), Y=lin(...span(yt),H-m.b,m.t);
    yt.forEach(v=>{ L(svg,m.l,Y(v),W-m.r,Y(v)); T(svg,m.l-6,Y(v)+4,"€"+kfmt(v),{"text-anchor":"end"}); });
    xt.forEach(v=>{ T(svg,X(v),H-m.b+15,v,{"text-anchor":"middle"}); });
    T(svg,(m.l+W-m.r)/2,H-6,"Households per 100 homes",{"text-anchor":"middle",class:"axt"});
    T(svg,-(m.t+H-m.b)/2,12,"Average WOZ value",{transform:"rotate(-90)","text-anchor":"middle",class:"axt"});
    if(100>=xt[0]&&100<=xt[xt.length-1]){ L(svg,X(100),m.t,X(100),H-m.b,{stroke:"var(--axis)","stroke-dasharray":"4 3"});
      T(svg,X(100)+6,m.t+10,"more households than homes →",{class:"lbl"}); T(svg,X(100)-6,m.t+10,"← more homes than households",{"text-anchor":"end",class:"lbl"}); }
    const col = p => STUD.has(p.k)? "var(--series-2)" : p.ratio<92? "var(--series-3)" : "var(--context)";
    const rad = p => 2+Math.sqrt(p.hh)/60;
    [...pts].sort((a,b)=>b.hh-a.hh).forEach(p=>{
      const ci=el("circle",{cx:X(p.ratio),cy:Y(p.woz),r:rad(p),fill:col(p),"fill-opacity":col(p).includes("context")?0.55:0.85,stroke:"#fff","stroke-width":0.6},svg);
      hover(ci,c,`<b>${esc(p.n)}</b><br>${N0(p.hh)} households · ${N0(p.st)} homes<br>${p.ratio.toFixed(1)} households per 100 homes (${SG(p.hh-p.st)})<br>Average WOZ €${N0(p.woz)}`);
    });
    pts.filter(p=>LAB[p.k]).forEach(p=>{ const right=LAB[p.k]==="r", d=rad(p)+3;
      T(svg,X(p.ratio)+(right?d:-d),Y(p.woz)+4,p.n,{"text-anchor":right?"start":"end",class:"lbl",style:"pointer-events:none"}); });
    T(svg,W-m.r,H-m.b-8,"Orange = university towns · green = fewer than 92 households per 100 homes",{"text-anchor":"end"});
  }

  /* --- 2. tenure split, 12 largest municipalities + NL */
  {
    const big = [...rows].filter(r=>r.Koopwoningen_47!=null).sort((a,b)=>b.HuishoudensTotaal_29-a.HuishoudensTotaal_29).slice(0,12);
    const wsum = f => { const ok=rows.filter(r=>r[f]!=null&&r.Koopwoningen_47!=null); const s=d3.sum(ok,r=>r.Woningvoorraad_35); return s? d3.sum(ok,r=>r[f]*r.Woningvoorraad_35)/s : null; };
    const items = big.map(r=>({n:name(r), own:r.Koopwoningen_47, corp:r.InBezitWoningcorporatie_49, oth:r.InBezitOverigeVerhuurders_50, k:r[gd]}));
    items.push({n:"Netherlands", own:wsum("Koopwoningen_47"), corp:wsum("InBezitWoningcorporatie_49"), oth:wsum("InBezitOverigeVerhuurders_50"), nl:true});
    items.forEach(d=>{ d.unk=Math.max(0,100-(d.own||0)-(d.corp||0)-(d.oth||0)); });
    items.sort((a,b)=>(a.own??0)-(b.own??0));
    const ams=items.find(d=>d.k==="GM0363"), alm=items.find(d=>d.k==="GM0034");
    const lowest=items[0], highest=items[items.length-1];
    const A = ams||lowest, B = alm||highest;
    const c = ctx.card(host,{
      headline:`Only ${Math.round(A.own)} in 100 homes in ${esc(A.n)} are owner-occupied. In ${esc(B.n)} it's ${Math.round(B.own)}`,
      sub:"Who owns the homes, % of all homes, 1 Jan 2025. The 12 municipalities with the most households, and the Netherlands (weighted by stock).",
      caption:"In the big cities most people rent, from a housing corporation (social housing) or a private landlord. That is where long waiting lists and the private-landlord sell-off hit hardest."});
    const W=520,rowH=24,m={l:112,r:12,t:30,b:10},H=m.t+m.b+items.length*rowH, svg=c.svg(W,H);
    const X=lin(0,100,m.l,W-m.r);
    const segs=[["own","Owner-occupied","var(--buy)"],["corp","Housing corporation","var(--rent)"],["oth","Other landlords","var(--series-4)"],["unk","Unknown","var(--context)"]];
    let lx=m.l; segs.slice(0,3).forEach(([k,lab,cl])=>{ R(svg,lx,4,10,10,{fill:cl,rx:2}); T(svg,lx+14,13,lab); lx+=lab.length*6+34; });
    items.forEach((d,i)=>{ const y=m.t+i*rowH; let x0=0; const g=el("g",{},svg);
      T(g,m.l-8,y+rowH/2+4,d.n,{"text-anchor":"end",class:"lbl","font-weight":d.nl?600:400});
      segs.forEach(([k,lab,cl])=>{ const v=d[k]||0; if(v<=0) return; const x=X(x0), w=X(x0+v)-x;
        R(g,x,y+3,w-1,rowH-6,{fill:cl,opacity:d.nl?1:0.9});
        if(w>24&&k!=="unk") T(g,x+w/2,y+rowH/2+4,Math.round(v),{"text-anchor":"middle",style:"fill:#fff;font-weight:600;pointer-events:none"});
        x0+=v; });
      R(g,0,y,W,rowH,{fill:"transparent"});
      hover(g,c,`<b>${esc(d.n)}</b><br>Owner-occupied: ${P(d.own,0)}<br>Housing corporation: ${P(d.corp,0)}<br>Other landlords: ${P(d.oth,0)}${d.unk>0.5?`<br>Unknown / rounding: ${P(d.unk,0)}`:""}`);
    });
  }
};

/* ================================================================ 86030NED — household forecast */
V.notes["86030NED"] = "<b>What we found</b>CBS expects about 80,000 extra households in 2025 alone. That is more than the roughly 70,000 homes the stock actually grew by that year, so the shortage was still widening. Growth slows after that, and about 7 in 10 of the extra households to 2050 are people living alone.";
V.warnings["86030NED"] = [
  {level:"warn", text:"The v1 “Average household size” chart uses a field CBS rounds to 2 decimals, so it moves in steps and stays flat at 2.04 from about 2035 to 2058. The real decline is smooth: persons in private households ÷ households goes from 2.096 to 2.024."},
  {level:"warn", text:"The forecast's starting point is not the register count: 8,466,181 households on 1 Jan 2025 in the forecast against 8,430,352 in the municipality key figures (86165NED), about 36,000 (0.4%) more."},
  {level:"warn", text:"This is a one-off forecast (published Feb 2025, next one December 2027). The ABF/Primos model used for the shortage expects faster growth (+795,000 households in 2026–2041, against ≈ +696,000 here)."}
];
V.charts["86030NED"] = async (D, host, ctx) => {
  const ser = f => seriesOf(D,f,"Y");
  const tot = ser("TotaalParticuliereHuishoudens_9");
  if(tot.length<5) throw new Error("Household forecast series missing");
  const Hh = Object.fromEntries(tot.map(p=>[p[0],p[1]]));
  const y0 = tot[0][0];

  /* --- 1. household growth vs building pace */
  {
    let net=[], pace=null, paceYear=null;
    try{ const N=await ctx.need("86098ENG"); net=seriesOf(N,"StockBalance_21","Y"); }catch(e){ console.warn("86098ENG not available",e); }
    if(net.length){ const last=net[net.length-1]; pace=last[1]; paceYear=last[0]; } else { pace=70428; paceYear=2025; }
    let shortage=384000; try{ const pm=ctx.manual("Statistical housing shortage (Primos)"); const lr=pm&&pm.rows[pm.rows.length-1]; const v=lr&&NUM(lr[1]); if(v) shortage=v>10000? v : v*1000; }catch(e){}
    const growth=[]; for(let y=y0;y<y0+20;y++) if(Hh[y]!=null&&Hh[y+1]!=null) growth.push({y, v:Hh[y+1]-Hh[y]});   // growth during year y
    const closeYear = p => { let cum=0; for(let y=2026;y<=2069;y++){ const g=(Hh[y+1]!=null&&Hh[y]!=null)? Hh[y+1]-Hh[y] : 0; cum+=p-g; if(cum>=shortage) return y; } return null; };
    const cPace=closeYear(pace), c100=closeYear(100000);
    const g0=growth[0];
    const cross=growth.find(g=>g.v<pace);
    const c = ctx.card(host,{wide:true,
      headline: g0? `Households grew by an estimated ${N0(Math.round(g0.v/1000)*1000)} in ${g0.y}, more than the ${N0(Math.round(pace/1000)*1000)} homes added${paceYear!==g0.y?` in ${paceYear}`:""}` : "Household growth vs. new homes",
      sub:"Bars: forecast growth in private households per year (CBS, 86030NED). Dots: actual net growth of the housing stock (86098ENG). Lines: today's pace and the government target.",
      caption:`The shortage only shrinks in years when homes are added faster than households form. If the stock keeps growing by ${kfmt(pace)} a year, the ${kfmt(shortage)} shortage closes around ${cPace||"after 2069"}. At 100,000 a year it would close around ${c100||"–"}, which matches ABF's estimate of 2034. This is a simple sum that ignores the 2% “healthy” margin and migration shocks.`});
    const W=860,H=320,m={l:56,r:150,t:20,b:34}, svg=c.svg(W,H);
    const yrs=[...net.filter(p=>p[0]>=2015).map(p=>p[0]), ...growth.map(g=>g.y)];
    const xMin=Math.min(...yrs), xMax=Math.max(...yrs);
    const bw=(W-m.l-m.r)/(xMax-xMin+1);
    const X=y=>m.l+(y-xMin+0.5)*bw;
    const yt=niceTicks(0,Math.max(105000,...growth.map(g=>g.v),...net.map(p=>p[1])),5), Y=lin(...span(yt),H-m.b,m.t);
    yt.forEach(v=>{ L(svg,m.l,Y(v),W-m.r,Y(v)); T(svg,m.l-6,Y(v)+4,kfmt(v),{"text-anchor":"end"}); });
    yrs.filter(y=>y%5===0).forEach(y=>T(svg,X(y),H-m.b+15,y,{"text-anchor":"middle"}));
    growth.forEach(g=>{ const above=g.v>pace; const b=R(svg,X(g.y)-bw*0.36,Y(g.v),bw*0.72,Y(0)-Y(g.v),{fill:above?"var(--series-2)":"var(--context)",rx:1.5});
      hover(b,c,`<b>${g.y}</b> (forecast)<br>Households +${N0(g.v)}<br>${above?"More than":"Less than"} the ${paceYear} building pace (${N0(pace)})`); });
    const hist=net.filter(p=>p[0]>=xMin);
    if(hist.length){ const path=hist.map((p,i)=>(i?"L":"M")+X(p[0])+","+Y(p[1])).join("");
      el("path",{d:path,fill:"none",stroke:"var(--buy)","stroke-width":1.5},svg);
      hist.forEach(p=>{ const ci=el("circle",{cx:X(p[0]),cy:Y(p[1]),r:3.5,fill:"var(--buy)"},svg); hover(ci,c,`<b>${p[0]}</b><br>Net growth of the housing stock: ${N0(p[1])}`); });
      T(svg,X(hist[0][0]),Y(Math.max(...hist.map(p=>p[1])))-10,"homes added (actual)",{class:"lbl",style:"fill:var(--buy)"}); }
    const xs=X(paceYear)-bw/2, xe=W-m.r;
    L(svg,xs,Y(pace),xe,Y(pace),{stroke:"var(--buy)","stroke-dasharray":"5 3","stroke-width":1.3});
    T(svg,xe+6,Y(pace)+4,`${paceYear} pace: ${kfmt(pace)}/yr`,{class:"lbl",style:"fill:var(--buy)"});
    L(svg,xs,Y(100000),xe,Y(100000),{stroke:"var(--text-secondary)","stroke-dasharray":"2 3"});
    T(svg,xe+6,Y(100000)+4,"Target: 100k/yr",{class:"lbl"});
    if(g0) multi(svg,X(g0.y)+bw*0.5+4,Y(g0.v)-12,[`${g0.y}: households +${kfmt(g0.v)}`,"(orange = faster than homes)"],{class:"lbl"});
    if(cross) multi(svg,X(cross.y)+bw*0.6,Y(pace)+22,[`From ${cross.y} on, households grow`,"more slowly than homes are added (grey)"],{});
  }

  /* --- 2. who the extra households are: stacked area vs first year */
  {
    const types=[["Eenpersoonshuishouden_10","Living alone","var(--series-2)"],["Paar_12","Couples","var(--series-1)"],["Eenouderhuishouden_13","Single parents","var(--series-3)"],["OverigHuishouden_14","Other","var(--context)"]];
    const S=Object.fromEntries(types.map(([f])=>[f,Object.fromEntries(ser(f).map(p=>[p[0],p[1]]))]));
    const years=tot.map(p=>p[0]).filter(y=>types.every(([f])=>S[f][y]!=null));
    if(years.length>2){
      const data=years.map(y=>Object.assign({y},...types.map(([f])=>({[f]:S[f][y]-S[f][y0]}))));
      const st=d3.stack().keys(types.map(t=>t[0])).offset(d3.stackOffsetDiverging)(data);
      const yr=years.includes(2050)?2050:years[years.length-1];
      const dTot=Hh[yr]-Hh[y0], dSingle=S.Eenpersoonshuishouden_10[yr]-S.Eenpersoonshuishouden_10[y0];
      const c=ctx.card(host,{
        headline:`${Math.round(dSingle/dTot*10)} in 10 of the extra households by ${yr} will be people living alone (+${kfmt(dSingle)})`,
        sub:`Extra private households compared with ${y0}, by type (CBS forecast)`,
        caption:"A home for one person is still a home. Most new demand comes from older people outliving a partner and from people staying single longer, not from bigger families."});
      const W=520,H=300,m={l:56,r:96,t:16,b:30}, svg=c.svg(W,H);
      const X=lin(years[0],years[years.length-1],m.l,W-m.r);
      const ymax=d3.max(st.flat(),d=>d[1]), ymin=Math.min(0,d3.min(st.flat(),d=>d[0]));
      const yt=niceTicks(ymin,ymax,5), Y=lin(...span(yt),H-m.b,m.t);
      yt.forEach(v=>{ L(svg,m.l,Y(v),W-m.r,Y(v)); T(svg,m.l-6,Y(v)+4,SKFMT(v).replace("+0","0"),{"text-anchor":"end"}); });
      years.filter(y=>y%10===0).forEach(y=>T(svg,X(y),H-m.b+15,y,{"text-anchor":"middle"}));
      const area=d3.area().x(d=>X(d.data.y)).y0(d=>Y(d[0])).y1(d=>Y(d[1]));
      st.forEach((s,i)=>{ el("path",{d:area(s),fill:types[i][2],opacity:0.85},svg); });
      const lastI=data.length-1, labs=[];
      st.forEach((s,i)=>{ const d=s[lastI]; const v=data[lastI][types[i][0]]; if(Math.abs(Y(d[0])-Y(d[1]))>6) labs.push({y:(Y(d[0])+Y(d[1]))/2+4,t:`${types[i][1]} ${SKFMT(v)}`,c:types[i][2]}); });
      declutter(labs,12,m.t,H-m.b).forEach(l=>T(svg,W-m.r+6,l.y,l.t,{class:"lbl"}));
      L(svg,X(yr),m.t,X(yr),H-m.b,{stroke:"var(--text-secondary)","stroke-dasharray":"3 3"});
      multi(svg,X(yr)-6,m.t+12,[`${yr}: +${kfmt(dTot)} households`,`${Math.round(dSingle/dTot*100)}% living alone`],{"text-anchor":"end",class:"lbl"});
      const ov=R(svg,m.l,m.t,W-m.l-m.r,H-m.t-m.b,{fill:"transparent"});
      ov.addEventListener("mousemove",ev=>{ const r=svg.getBoundingClientRect(), sx=(ev.clientX-r.left)/r.width*W;
        const y=Math.round(years[0]+(sx-m.l)/(W-m.l-m.r)*(years[years.length-1]-years[0])); const d=data.find(x=>x.y===y); if(!d) return;
        c.showTip(ev,`<b>${y}</b> vs ${y0}<br>`+types.map(([f,l,cl])=>`<div><i style="background:${cl}"></i>${l}: ${SG(d[f])}</div>`).join("")+`<div>Total: <b>${SG(Hh[y]-Hh[y0])}</b></div>`); });
      ov.addEventListener("mouseleave",()=>c.hideTip());
    }
  }

  /* --- 3. indexed: people vs households */
  {
    const pers=seriesOf(D,"TotaalPersonenInHuishoudens_1","Y"), single=ser("Eenpersoonshuishouden_10"), size=ser("GemiddeldeHuishoudensgrootte_22");
    const idx=s=>s.length? s.map(p=>[p[0],p[1]/s[0][1]*100]) : [];
    const lines=[["Living alone",idx(single),"var(--series-2)"],["Households",idx(tot),"var(--series-1)"],["People in households",idx(pers),"var(--context)"]].filter(l=>l[1].length);
    if(lines.length>=2){
      const end=l=>l[1][l[1].length-1];
      const hhE=end(lines.find(l=>l[0]==="Households")), pE=lines.find(l=>l[0]==="People in households");
      const c=ctx.card(host,{
        headline: pE? `People in households grow ${Math.round(end(pE)[1]-100)}% to ${hhE[0]}, households ${Math.round(hhE[1]-100)}%: we live in ever smaller groups` : "Households grow faster than people",
        sub:`Index, ${y0} = 100. CBS forecast.`,
        caption:`Average household size drops from ${size.length?size[0][1].toFixed(2):"2.10"} to ${size.length?size[size.length-1][1].toFixed(2):"2.02"} people, so even with no population growth the country would need more homes.`});
      const W=520,H=280,m={l:44,r:140,t:14,b:30}, svg=c.svg(W,H);
      const xs=lines.flatMap(l=>l[1].map(p=>p[0])), vs=lines.flatMap(l=>l[1].map(p=>p[1]));
      const X=lin(Math.min(...xs),Math.max(...xs),m.l,W-m.r), yt=niceTicks(100,Math.max(...vs),5), Y=lin(...span(yt),H-m.b,m.t);
      yt.forEach(v=>{ L(svg,m.l,Y(v),W-m.r,Y(v),v===100?{stroke:"var(--axis)"}:{}); T(svg,m.l-6,Y(v)+4,v,{"text-anchor":"end"}); });
      [...new Set(xs)].filter(y=>y%10===0).forEach(y=>T(svg,X(y),H-m.b+15,y,{"text-anchor":"middle"}));
      const labs=[];
      lines.forEach(([n,pts,cl])=>{ el("path",{d:pts.map((p,i)=>(i?"L":"M")+X(p[0])+","+Y(p[1])).join(""),fill:"none",stroke:cl,"stroke-width":2.2},svg);
        const e=pts[pts.length-1]; labs.push({y:Y(e[1])+4,t:`${n} +${Math.round(e[1]-100)}%`}); });
      declutter(labs,13,m.t,H-m.b).forEach(l=>T(svg,W-m.r+6,l.y,l.t,{class:"lbl"}));
      const ov=R(svg,m.l,m.t,W-m.l-m.r,H-m.t-m.b,{fill:"transparent"});
      ov.addEventListener("mousemove",ev=>{ const r=svg.getBoundingClientRect(), sx=(ev.clientX-r.left)/r.width*W;
        const y=Math.round(Math.min(...xs)+(sx-m.l)/(W-m.l-m.r)*(Math.max(...xs)-Math.min(...xs)));
        c.showTip(ev,`<b>${y}</b><br>`+lines.map(([n,pts,cl])=>{ const p=pts.find(q=>q[0]===y); return p?`<div><i style="background:${cl}"></i>${n}: ${p[1].toFixed(1)}</div>`:""; }).join("")); });
      ov.addEventListener("mouseleave",()=>c.hideTip());
    }
  }
};

/* ================================================================ 86286NED — vacancy and ownership */
V.notes["86286NED"] = "<b>What we found</b>Vacancy is low and not a hidden reserve: 2.5% of homes (206,580) had nobody registered on 1 January 2026. That is the highest in the series, but most of these homes sit between occupants, are being renovated or are for sale. Vacancy is three times higher in homes rented out by private individuals than in social housing. The same table also shows the private-landlord sell-off: in two years private individuals' rental stock shrank by about 59,000 homes while owner-occupied homes grew by about 147,000.";
V.warnings["86286NED"] = [
  {level:"warn", text:"The card text (“about 2%”) is stale: the latest figure (1 Jan 2026) is 2.48%, or 206,580 homes, the highest since 2021. The claim that “two thirds is short-term” can't be checked in this table: it has no duration."},
  {level:"warn", text:"The 2025 occupancy figures are provisional numbers from the Landelijke Monitor Leegstand. CBS plans to replace them."},
  {level:"warn", text:"“Vacant” means nobody is registered in the BRP and no other use was found. Unregistered residents (expats, diplomats, short-stay rentals) show up as vacant or “other use”, and municipalities differ: The Hague has 0.9% vacant but 16,785 homes with “other use”, while Amsterdam has 4.6% vacant. Rankings between municipalities need care."},
  {level:"warn", text:"Counts are rounded to multiples of 5. The region list also contains merged, no-longer-existing municipalities (308 empty rows) and “GM0000 Niet in te delen”."},
  {level:"warn", text:"During 2025, companies (BV/NV) lost 14,000 rental homes while “other legal entities” gained 29,000. A swing that large in one year may be partly a reclassification of owners, not real sales."}
];
V.charts["86286NED"] = async (D, host, ctx) => {
  const gd=geoDim(D)||"RegioS", td=timeDim(D)||"Perioden", st="StatusVanBewoning";
  const TOT="T001742", VAC="A059383";
  const nl=Object.keys(D.dimLabels[gd]||{}).find(k=>/^NL/.test(k))||"NL01";
  const yOf=r=>per(r[td]).x;
  const get=(reg,s,y)=>D.raw.find(r=>r[gd]===reg&&r[st]===s&&yOf(r)===y);
  const years=[...new Set(D.raw.filter(r=>r[gd]===nl&&r.TotaleWoningvoorraad_1!=null).map(yOf))].sort();
  if(!years.length) throw new Error("No national rows");
  const y0=years[0], y1=years[years.length-1];

  /* --- 1. vacancy rate by owner type */
  {
    const F=[["TotaleWoningvoorraad_1","All homes",true],["Koopwoningen_2","Owner-occupied"],["EigendomWoningcorporaties_5","Rented: housing corporation"],["EigendomNatuurlijkePersonen_4","Rented: private individuals"],["EigendomBVSEnNVS_6","Rented: companies (BV/NV)"],["EigendomOverigeRechtspersonen_7","Rented: other legal entities"]];
    const rate=(f,y)=>{ const t=get(nl,TOT,y), v=get(nl,VAC,y); return t&&v&&t[f]? v[f]/t[f]*100 : null; };
    const vac=(f,y)=>{ const v=get(nl,VAC,y); return v? v[f] : null; };
    const items=F.map(([f,l,hi])=>({label:l,a:rate(f,y0),b:rate(f,y1),hi,n:vac(f,y1),color:hi?"var(--text-primary)":undefined})).filter(d=>d.b!=null).sort((a,b)=>b.b-a.b);
    const pi=items.find(d=>/private individuals/.test(d.label)), co=items.find(d=>/corporation/.test(d.label));
    const c=ctx.card(host,{
      headline: pi&&co? `${P(pi.b)} of homes rented out by private individuals stand empty, against ${P(co.b)} of social-housing homes` : "Vacancy by type of owner",
      sub:`Vacant homes as % of each owner group's homes, Netherlands, 1 January ${y0} and ${y1}`,
      caption:"Vacancy is highest where homes change hands, e.g. a rental left empty between the last tenant and a sale. Corporations re-let fast because their waiting lists are long. Owner-occupied homes almost never stand empty."});
    dumbbell(c,{items,aLab:String(y0),bLab:String(y1),left:176,extra:d=>`${P(d.b)} · ${kfmt(d.n)}`});
  }

  /* --- 2. heat strip: year-on-year change in stock by owner */
  {
    const F=[["Koopwoningen_2","Owner-occupied"],["EigendomWoningcorporaties_5","Housing corporations"],["EigendomNatuurlijkePersonen_4","Private individuals"],["EigendomBVSEnNVS_6","Companies (BV/NV)"],["EigendomOverigeRechtspersonen_7","Other legal entities"],["TotaleWoningvoorraad_1","All homes"]];
    const v=(f,y)=>{ const r=get(nl,TOT,y); return r? r[f] : null; };
    const cols=years.slice(0,-1).filter(y=>v("Koopwoningen_2",y)!=null&&v("Koopwoningen_2",y+1)!=null);
    const ch=(f,y)=>{ const a=v(f,y), b=v(f,y+1); return a!=null&&b!=null? b-a : null; };
    const yA=Math.max(y0,y1-2);
    const piDrop=(v("EigendomNatuurlijkePersonen_4",y1)??0)-(v("EigendomNatuurlijkePersonen_4",yA)??0);
    const ownGain=(v("Koopwoningen_2",y1)??0)-(v("Koopwoningen_2",yA)??0);
    const c=ctx.card(host,{wide:true,
      headline:`Private landlords' rental stock shrank by about ${N0(Math.round(Math.abs(piDrop)/1000)*1000)} homes in ${y1-yA} years, while owner-occupied homes grew by about ${N0(Math.round(ownGain/1000)*1000)}`,
      sub:"Change in the number of homes per type of owner during each year (1 January to 1 January), Netherlands. Blue = more homes, orange = fewer.",
      caption:"The turn comes with the Affordable Rent Act (Wet betaalbare huur, July 2024), which capped rents for mid-priced homes. Private landlords sold, and many buyers were first-time buyers (see the Kadaster card in chapter 03). Part of the owner-occupied growth is also new construction."});
    const W=860,m={l:170,r:20,t:40,b:12},rowH=32,H=m.t+m.b+F.length*rowH, svg=c.svg(W,H);
    const cw=(W-m.l-m.r)/cols.length;
    const maxAbs=d3.max(F.slice(0,-1).flatMap(([f])=>cols.map(y=>Math.abs(ch(f,y)||0))))||1;
    cols.forEach((y,j)=>T(svg,m.l+j*cw+cw/2,m.t-8,`during ${y}`,{"text-anchor":"middle",class:"lbl"}));
    const law=cols.indexOf(2024);
    if(law>=0){ const x=m.l+law*cw+cw/2; T(svg,x,m.t-24,"▼ Affordable Rent Act, July 2024",{"text-anchor":"middle",style:"fill:var(--rent);font-weight:600"}); }
    F.forEach(([f,l],i)=>{ const y=m.t+i*rowH, isTot=f==="TotaleWoningvoorraad_1";
      T(svg,m.l-10,y+rowH/2+4,l,{"text-anchor":"end",class:"lbl","font-weight":isTot?600:400});
      cols.forEach((yr,j)=>{ const d=ch(f,yr); const x=m.l+j*cw;
        const op=d==null?0:Math.min(1,0.12+0.88*Math.abs(d)/maxAbs);
        const cell=R(svg,x+1.5,y+2,cw-3,rowH-4,{rx:3,fill:d==null?"var(--grid)":d>=0?"var(--series-1)":"var(--series-2)","fill-opacity":isTot?0.18:op});
        const dark=op>0.55&&!isTot;
        T(svg,x+cw/2,y+rowH/2+4,d==null?"–":SG(d),{"text-anchor":"middle",style:`pointer-events:none;font-weight:600;fill:${dark?"#fff":"var(--text-primary)"}`});
        hover(cell,c,`<b>${esc(l)}</b>, during ${yr}<br>${N0(v(f,yr))} → ${N0(v(f,yr+1))}<br>Change: <b>${SG(d)}</b>`);
      });
      if(i===F.length-2) L(svg,m.l,y+rowH+0.5,W-m.r,y+rowH+0.5,{stroke:"var(--axis)"});
    });
  }

  /* --- 3. province slopegraph */
  {
    const pv=Object.keys(D.dimLabels[gd]||{}).filter(k=>/^PV/.test(k));
    const rate=(k,y)=>{ const t=get(k,TOT,y), v=get(k,VAC,y); return t&&v&&t.TotaleWoningvoorraad_1? v.TotaleWoningvoorraad_1/t.TotaleWoningvoorraad_1*100 : null; };
    const items=pv.map(k=>({k,n:cleanRegion(label(D,gd,k)),a:rate(k,y0),b:rate(k,y1)})).filter(d=>d.a!=null&&d.b!=null);
    if(items.length){
      const nlA=rate(nl,y0), nlB=rate(nl,y1);
      const top=items.reduce((p,q)=>(q.b-q.a)>(p.b-p.a)?q:p,items[0]);
      const ed=rate("GM1979",y1);
      const c=ctx.card(host,{
        headline:`Vacancy in ${esc(top.n)} rose from ${P(top.a)} to ${P(top.b)} since ${y0}, the fastest of any province`,
        sub:`Vacant homes as % of all homes per province, 1 January ${y0} and ${y1}. Black = Netherlands.`,
        caption:`${ed!=null?`In Eemsdelta, at the heart of the gas-quake area, ${P(ed)} of homes stand empty, likely because homes are being emptied for reinforcement or demolition. `:""}Nationally vacancy is ${P(nlB)}, the highest level in this series.`});
      const W=520,H=330,m={l:40,r:40,t:24,b:16}, svg=c.svg(W,H), xa=150, xb=330;
      const vals=items.flatMap(d=>[d.a,d.b]).concat([nlA,nlB]);
      const Y=lin(Math.min(...vals)-0.1,Math.max(...vals)+0.1,H-m.b,m.t);
      T(svg,xa,m.t-10,String(y0),{"text-anchor":"middle",class:"lbl","font-weight":600}); T(svg,xb,m.t-10,String(y1),{"text-anchor":"middle",class:"lbl","font-weight":600});
      L(svg,xa,m.t,xa,H-m.b,{stroke:"var(--axis)"}); L(svg,xb,m.t,xb,H-m.b,{stroke:"var(--axis)"});
      const all=[...items,{n:"Netherlands",a:nlA,b:nlB,nl:true}];
      const rl=[], ll=[];
      all.forEach(d=>{ const hi=d===top, cl=d.nl?"var(--text-primary)":hi?"var(--series-2)":"var(--context)";
        const g=el("g",{},svg);
        L(g,xa,Y(d.a),xb,Y(d.b),{stroke:cl,"stroke-width":hi||d.nl?2.4:1.3});
        el("circle",{cx:xa,cy:Y(d.a),r:3,fill:cl},g); el("circle",{cx:xb,cy:Y(d.b),r:3,fill:cl},g);
        L(g,xa,Y(d.a),xb,Y(d.b),{stroke:"transparent","stroke-width":10});
        hover(g,c,`<b>${esc(d.n)}</b><br>${y0}: ${P(d.a,2)}<br>${y1}: ${P(d.b,2)}<br>Change: ${(d.b-d.a>=0?"+":"")}${(d.b-d.a).toFixed(2)} pts`);
        rl.push({y:Y(d.b)+4,t:`${d.n} ${P(d.b)}`,hi:hi||d.nl});
        if(hi||d.nl) ll.push({y:Y(d.a)+4,t:`${d.n} ${P(d.a)}`,hi:true});
      });
      declutter(rl,11.5,m.t,H-m.b).forEach(l=>T(svg,xb+8,l.y,l.t,{class:l.hi?"lbl":"","font-weight":l.hi?600:400}));
      declutter(ll,12,m.t,H-m.b).forEach(l=>T(svg,xa-8,l.y,l.t,{"text-anchor":"end",class:"lbl","font-weight":600}));
    }
  }
};

/* ================================================================ 85616NED — homeless people */
const OLD_HOMELESS = {2009:17.8,2010:23.3,2011:24.4,2012:27.3,2013:24.8,2014:26.9,2015:31.0,2016:30.5,2017:34.5,2018:39.3,2020:36.4,2021:32.0}; // CBS 80799ned, ×1,000 (old method; 2019 not published)
V.notes["85616NED"] = "<b>What we found</b>Homelessness among 18–65-year-olds rose from 26,600 to 33,000 between 2022 and 2024 (+24%). Almost all of the growth was <i>outside</i> the four big cities, and the group with roots elsewhere in Europe doubled. The longer CBS series (old method) peaked at 39,300 in 2018. The new method, used since 2022, counts fewer people, so the two series can't be joined.";
V.warnings["85616NED"] = [
  {level:"bad", text:"The v1 chart “Who is homeless” puts overlapping groups side by side, and it shows <i>two</i> origin classifications at once (Herkomst and Herkomstland). The same 10,900 people appear twice (“born in NL, parents in NL” = “country of origin: Netherlands”). The bars add up to about 5× the total. Show one classification per dimension."},
  {level:"warn", text:"Stale and provisional: the latest figure is 1 January 2024 (provisional, table last updated 28 Jan 2025). CBS said 2025 figures would follow at the end of 2025 or early 2026, but this table has not been updated."},
  {level:"warn", text:"Series break: the older table 80799ned (2009–2021, old method) gives 32,000 for 2021, and this table gives 26,600 for 2022. The fall is mostly the method change, not fewer homeless people. The card text “up from 27,000 in 2022” is right only within the new series."},
  {level:"warn", text:"Figures are in thousands with one decimal (rounded to 100 people) and cover ages 18–65 only: no children, no over-65s."}
];
V.charts["85616NED"] = async (D, host, ctx) => {
  const pk=D.dimLabels.Persoonskenmerken? "Persoonskenmerken" : Object.keys(D.dimLabels).find(k=>k!==timeDim(D));
  const f="DaklozeMensen_1";
  const S=code=>seriesOf(D,f,"Y",r=>r[pk]===code).map(p=>[p[0],p[1]*1000]);
  const tot=S("T009002");
  if(!tot.length) throw new Error("Total series (T009002) missing");
  const first=tot[0], last=tot[tot.length-1];

  /* --- 1. long run with series break */
  {
    const old=Object.entries(OLD_HOMELESS).map(([y,v])=>[+y,v*1000]);
    const c=ctx.card(host,{
      headline:`${N0(last[1])} homeless adults in ${last[0]}, up ${Math.round((last[1]/first[1]-1)*100)}% in ${last[0]-first[0]===2?"two":last[0]-first[0]} years`,
      sub:"Homeless people aged 18–65 on 1 January. Grey dashed line: older CBS series (table 80799ned, old method). Red: current method. The two can't be joined.",
      caption:"Homelessness doubled between 2009 and 2018. In 2022 CBS changed its method, which counts fewer people, and on that new basis the number is climbing again, by about 3,000 a year."});
    const W=520,H=280,m={l:52,r:70,t:20,b:30}, svg=c.svg(W,H);
    const xs=[...old.map(p=>p[0]),...tot.map(p=>p[0])], X=lin(Math.min(...xs),Math.max(...xs),m.l,W-m.r);
    const yt=niceTicks(0,Math.max(...old.map(p=>p[1]),...tot.map(p=>p[1])),4), Y=lin(...span(yt),H-m.b,m.t);
    yt.forEach(v=>{ L(svg,m.l,Y(v),W-m.r,Y(v)); T(svg,m.l-6,Y(v)+4,kfmt(v),{"text-anchor":"end"}); });
    [...new Set(xs)].filter(y=>y%3===0||y===Math.max(...xs)).forEach(y=>T(svg,X(y),H-m.b+15,y,{"text-anchor":"middle"}));
    const path=(pts,gapAt)=>pts.map((p,i)=>((i&&!(gapAt&&p[0]-pts[i-1][0]>1))?"L":"M")+X(p[0])+","+Y(p[1])).join("");
    el("path",{d:path(old,true),fill:"none",stroke:"var(--context)","stroke-width":2,"stroke-dasharray":"5 3"},svg);
    el("path",{d:path(tot),fill:"none",stroke:"var(--rent)","stroke-width":2.6},svg);
    const bx=(X(2021)+X(first[0]))/2; L(svg,bx,m.t,bx,H-m.b,{stroke:"var(--axis)","stroke-dasharray":"2 3"});
    multi(svg,bx-4,H-m.b-30,["method","change"],{"text-anchor":"end"});
    old.forEach(p=>{ const ci=el("circle",{cx:X(p[0]),cy:Y(p[1]),r:3,fill:"var(--context)"},svg); hover(ci,c,`<b>${p[0]}</b> (old method)<br>${N0(p[1])} homeless people`); });
    tot.forEach(p=>{ const ci=el("circle",{cx:X(p[0]),cy:Y(p[1]),r:4,fill:"var(--rent)"},svg); hover(ci,c,`<b>${p[0]}</b> (current method)<br>${N0(p[1])} homeless people`); });
    const pk18=old.reduce((a,b)=>b[1]>a[1]?b:a,old[0]); T(svg,X(pk18[0]),Y(pk18[1])-9,`${N0(pk18[1])}`,{"text-anchor":"middle",class:"lbl"});
    T(svg,X(last[0])+8,Y(last[1])+4,N0(last[1]),{class:"lbl","font-weight":600}); T(svg,X(first[0])+8,Y(first[1])+14,N0(first[1]),{class:"lbl"});
  }

  /* --- 2. slopegraph: big four vs elsewhere */
  {
    const g4=S("A025752"), oth=S("A025753");
    if(g4.length>=2&&oth.length>=2){
      const pc=s=>Math.round((s[s.length-1][1]/s[0][1]-1)*100);
      const c=ctx.card(host,{
        headline:`Homelessness grows outside the big four cities: +${pc(oth)}% since ${oth[0][0]}, against +${pc(g4)}% in Amsterdam, Rotterdam, The Hague and Utrecht`,
        sub:"Homeless people aged 18–65 by where they are registered, 1 January",
        caption:`In ${last[0]} two in three homeless adults were registered outside the four largest cities. Homelessness is no longer mainly a big-city problem.`});
      const W=520,H=260,m={t:30,b:20}, svg=c.svg(W,H), xa=170, xb=350;
      const ya=Math.min(g4[0][1],oth[0][1]), all=[...g4,...oth].map(p=>p[1]);
      const Y=lin(0,Math.max(...all)*1.08,H-m.b,m.t);
      T(svg,xa,m.t-12,String(g4[0][0]),{"text-anchor":"middle",class:"lbl","font-weight":600}); T(svg,xb,m.t-12,String(g4[g4.length-1][0]),{"text-anchor":"middle",class:"lbl","font-weight":600});
      [[oth,"Other municipalities","var(--rent)"],[g4,"Big four cities","var(--context)"]].forEach(([s,n,cl])=>{
        const a=s[0], b=s[s.length-1], g=el("g",{},svg);
        el("path",{d:s.map((p,i)=>(i?"L":"M")+(xa+(p[0]-a[0])/((b[0]-a[0])||1)*(xb-xa))+","+Y(p[1])).join(""),fill:"none",stroke:cl,"stroke-width":2.6},g);
        s.forEach(p=>el("circle",{cx:xa+(p[0]-a[0])/((b[0]-a[0])||1)*(xb-xa),cy:Y(p[1]),r:4,fill:cl},g));
        T(g,xa-10,Y(a[1])+4,`${n} ${N0(a[1])}`,{"text-anchor":"end",class:"lbl"});
        T(g,xb+10,Y(b[1])+4,`${N0(b[1])} (+${Math.round((b[1]/a[1]-1)*100)}%)`,{class:"lbl","font-weight":600});
        L(g,xa,Y(a[1]),xb,Y(b[1]),{stroke:"transparent","stroke-width":12});
        hover(g,c,`<b>${n}</b><br>`+s.map(p=>`${p[0]}: ${N0(p[1])}`).join("<br>"));
      });
    }
  }

  /* --- 3. dumbbell by group, one classification per dimension */
  {
    const G=[["Sex",[["3000","Men"],["4000","Women"]]],["Age",[["A050131","18–26"],["A050132","27–49"],["53850","50–64"]]],
             ["Origin (country of origin)",[["1012600","Netherlands"],["H007933","Elsewhere in Europe"],["H008859","Outside Europe"]]]];
    const items=[];
    G.forEach(([grp,list])=>list.forEach(([code,lab])=>{ const s=S(code); if(s.length<2) return;
      items.push({group:grp,label:lab,a:s[0][1],b:s[s.length-1][1],pct:(s[s.length-1][1]/s[0][1]-1)*100}); }));
    if(items.length){
      const top=items.reduce((p,q)=>q.pct>p.pct?q:p,items[0]);
      top.color="var(--rent)"; top.hi=true;
      const eu=items.find(d=>d.label==="Elsewhere in Europe");
      const c=ctx.card(host,{
        headline: top===eu? `Homeless adults with roots elsewhere in Europe doubled in two years: ${N0(eu.a)} → ${N0(eu.b)}` : `${esc(top.label)} rose fastest: ${N0(top.a)} → ${N0(top.b)} (+${Math.round(top.pct)}%)`,
        sub:`Homeless people aged 18–65 per group, ${first[0]} vs ${last[0]}. Each block adds up to the total. Origin = own or parents' country of birth.`,
        caption:"Eight in ten homeless adults are men, and most are 27–49. The fastest growth is among people with European (non-Dutch) roots, often labour migrants who lose a job and the housing that came with it."});
      dumbbell(c,{items,aLab:String(first[0]),bLab:String(last[0]),fmt:N0,cb:"var(--series-1)",left:150,rowH:21,
        extra:d=>`${N0(d.b)} (${d.pct>=0?"+":""}${Math.round(d.pct)}%)`});
    }
  }
};

/* ================================================================ MANUAL: student housing */
const STUDENT = "Student housing shortage (Landelijke Monitor Studentenhuisvesting)";
V.warnings[STUDENT] = [
  {level:"warn", text:"The same “≈ 5,000 new student homes” seems to appear twice: in the 2025 row and again in the 2026 row (“in 2025”). The linked source (Sept 2026) only says “almost 5,000 in 2025” and “about 5,000 a year since 2022”."},
  {level:"warn", text:"The 2022 (≈ 26,500, “+20%”) and 2025 (≈ 21,000) shortage figures are not in the linked article, which only gives ≈ 20,200 for 2026. Check them against the monitor PDFs."},
  {level:"warn", text:"The target-progress chart uses figures from the linked article (60,000 extra student homes 2022–2030; ≈ 5,000 a year since 2022), not from the card table. “≈ 20,000 built” is our estimate (4 years × ≈ 5,000)."}
];
V.charts[STUDENT] = async (D, host, ctx) => {
  const pts=(D.rows||[]).map(r=>[NUM(r[0]),NUM(r[1])]).filter(p=>p[0]&&p[1]);
  if(pts.length>=2){
    const a=pts[0], b=pts[pts.length-1], drop=Math.round((1-b[1]/a[1])*100);
    const c=ctx.card(host,{
      headline:`The student housing shortage fell ${drop}% in ${b[0]-a[0]} years, to about ${N0(b[1])} homes`,
      sub:"Shortage of student homes, national monitor (approximate figures)",
      caption:"About 5,000 student homes were built every year since 2022, roughly 20,000 in total, yet the shortage fell by only about "+kfmt(a[1]-b[1])+". The rest of the drop is partly fewer students, not only more homes."});
    const W=520,H=240,m={l:52,r:30,t:24,b:28}, svg=c.svg(W,H);
    const X=lin(a[0]-0.5,b[0]+0.5,m.l,W-m.r), yt=niceTicks(0,Math.max(...pts.map(p=>p[1])),4), Y=lin(...span(yt),H-m.b,m.t);
    yt.forEach(v=>{ L(svg,m.l,Y(v),W-m.r,Y(v)); T(svg,m.l-6,Y(v)+4,kfmt(v),{"text-anchor":"end"}); });
    for(let y=a[0];y<=b[0];y++) T(svg,X(y),H-m.b+15,y,{"text-anchor":"middle"});
    el("path",{d:pts.map((p,i)=>(i?"L":"M")+X(p[0])+","+Y(p[1])).join(""),fill:"none",stroke:"var(--rent)","stroke-width":2,"stroke-dasharray":"4 3"},svg);
    pts.forEach(p=>{ const ci=el("circle",{cx:X(p[0]),cy:Y(p[1]),r:5,fill:"var(--rent)"},svg); T(svg,X(p[0]),Y(p[1])-11,"≈ "+N0(p[1]),{"text-anchor":"middle",class:"lbl","font-weight":600});
      hover(ci,c,`<b>${p[0]}</b><br>Shortage ≈ ${N0(p[1])} student homes`); });
    T(svg,(X(a[0])+X(b[0]))/2,Y(0)-8,"dashed = no figure for the years in between",{"text-anchor":"middle"});
  }
  {
    const target=60000, built=20000, t0=2022, t1=2030, now=2025;
    const elapsed=(now-t0+1)/(t1-t0+1);
    const c=ctx.card(host,{
      headline:`About ${N0(built)} of the ${N0(target)} promised student homes are built: a third of the target, with ${Math.round(elapsed*100)}% of the time gone`,
      sub:"National Action Plan for Student Housing 2022–2030: 60,000 extra student homes. Built ≈ 5,000 a year in 2022–2025 (source article, Sept 2026).",
      caption:`To reach 60,000 by 2030, building has to rise from ≈ 5,000 to about ${kfmt((target-built)/(t1-now))} student homes a year. The ministry still calls the plan “on track”.`});
    const W=520,H=130,m={l:16,r:16}, svg=c.svg(W,H), X=lin(0,target,m.l,W-m.r), y=48, h=26;
    R(svg,m.l,y,X(target)-m.l,h,{fill:"var(--grid)",rx:4});
    const b=R(svg,m.l,y,X(built)-m.l,h,{fill:"var(--rent)",rx:4});
    hover(b,c,`<b>Built 2022–2025</b><br>≈ ${N0(built)} student homes (4 × ≈ 5,000)`);
    T(svg,X(built)/2+m.l/2,y+h/2+4,`≈ ${kfmt(built)} built`,{"text-anchor":"middle",style:"fill:#fff;font-weight:600"});
    T(svg,X(target)-6,y+h/2+4,`${kfmt(target)} target`,{"text-anchor":"end",class:"lbl"});
    const xe=X(target*elapsed); L(svg,xe,y-14,xe,y+h+6,{stroke:"var(--text-primary)","stroke-width":1.5});
    T(svg,xe,y-18,`time elapsed (${t0}–${now})`,{"text-anchor":"middle",class:"lbl"});
    for(let yr=t0;yr<=t1+1;yr+=2){ const x=X(target*(yr-t0)/(t1-t0+1)); T(svg,x,y+h+20,yr,{"text-anchor":"middle"}); }
  }
};

/* ================================================================ MANUAL: WoON "want to move but can't" */
const WOON = "\"Want to move but can't find a home\": WoON housing survey";
V.notes[WOON] = "<b>What we found</b>The share of adults stuck in a home they want to leave has tripled since 2015. The CBS article behind this card also gives breakdowns: the sharpest rise is among young adults still living with their parents (7.7% → 26.5% since 2018), and in Flevoland, Utrecht and Noord-Holland it is now almost 1 in 3 of them.";
V.warnings[WOON] = [
  {level:"warn", text:"The breakdowns by living situation (2018/2024) and by province (2021/2024) are copied from the linked CBS article (checked 30 Nov 2026). They are not in the card table, so update both together."},
  {level:"warn", text:"WoON is a survey (≈ 40,000 respondents) with a margin of error, run every three years. Provincial figures for young adults living at home rest on small samples."}
];
V.charts[WOON] = async (D, host, ctx) => {
  const pts=(D.rows||[]).map(r=>({y:NUM(r[0]),v:NUM(r[1]),n:r[2]})).filter(p=>p.y&&p.v!=null);
  if(pts.length>=2){
    const a=pts[0], b=pts[pts.length-1], mult=b.v/a.v;
    const c=ctx.card(host,{
      headline:`${String(b.v).replace(/\.0$/,"")}% of adults want to move but can't find a home: ${mult>=2.9?"three times":mult.toFixed(1)+"×"} as many as in ${a.y}`,
      sub:"Share of all adults who want to move within two years but can't find a home. WoON survey, every three years.",
      caption:`In ${b.y} that is ${b.n? b.n.replace("≈","about") : "about 1.4 million"} people, roughly 1 in ${Math.round(100/b.v)} adults. Each of them is part of the shortage that never shows up in a waiting list.`});
    const W=520,H=250,m={l:40,r:20,t:24,b:28}, svg=c.svg(W,H);
    const bw=(W-m.l-m.r)/pts.length, yt=niceTicks(0,Math.max(...pts.map(p=>p.v)),4), Y=lin(...span(yt),H-m.b,m.t);
    yt.forEach(v=>{ L(svg,m.l,Y(v),W-m.r,Y(v)); T(svg,m.l-6,Y(v)+4,v+"%",{"text-anchor":"end"}); });
    pts.forEach((p,i)=>{ const x=m.l+i*bw+bw*0.2; const last=i===pts.length-1;
      const r=R(svg,x,Y(p.v),bw*0.6,Y(0)-Y(p.v),{fill:last?"var(--rent)":"var(--context)",rx:2});
      T(svg,x+bw*0.3,Y(p.v)-14,p.v.toFixed(1)+"%",{"text-anchor":"middle",class:"lbl","font-weight":600});
      if(p.n) T(svg,x+bw*0.3,Y(p.v)-2,p.n.replace(/,000,000$/,"M").replace(/^≈ /,"≈"),{"text-anchor":"middle",style:"font-size:10px"});
      T(svg,x+bw*0.3,H-m.b+15,p.y,{"text-anchor":"middle"});
      hover(r,c,`<b>WoON ${p.y}</b><br>${p.v}% of adults${p.n?`<br>${esc(p.n)} people`:""}`); });
  }
  {
    const S=[["Living with parents",7.7,26.5,true],["Single, under 40",5.9,14.5],["Single parent",6.9,12.9],["Couple, under 40, no children",4.5,8.2],["Single, 40 or older",3.9,7.1],["Couple with children",3.3,6.5],["Couple, 40+, no children",2.5,5.5]];
    const items=S.map(([l,a,b,hi])=>({label:l,a,b,hi,color:hi?"var(--rent)":undefined}));
    const c=ctx.card(host,{
      headline:"26.5% of young adults living with their parents want to leave but can't, up from 7.7% in 2018",
      sub:"Share who want to move but can't find a home, by living situation, WoON 2018 vs 2024 (CBS article, 2025)",
      caption:"Every group is worse off, but young people who never had a home of their own are hit hardest. They don't count as a household yet, so they are invisible in household statistics."});
    dumbbell(c,{items,aLab:"2018",bLab:"2024",left:184,cb:"var(--series-1)"});
  }
  {
    const S=[["Flevoland",10.9,31.6],["Noord-Holland",18.2,31.3],["Utrecht",15.5,30.7],["Zuid-Holland",13.3,28.4],["Fryslân",14.3,26.7],["Groningen",14.1,25.6],["Gelderland",11.0,25.4],["Drenthe",6.0,24.1],["Overijssel",11.1,23.3],["Noord-Brabant",13.2,21.8],["Limburg",6.7,19.0],["Zeeland",8.7,11.7]];
    const items=S.map(([l,a,b])=>({label:l,a,b,color:b>=30?"var(--rent)":undefined,hi:b>=30}));
    const c=ctx.card(host,{
      headline:"In Flevoland, Noord-Holland and Utrecht nearly 1 in 3 young adults living at home are stuck. In Zeeland it's 1 in 8",
      sub:"Young adults living with their parents who want to move but can't find a home, % per province, WoON 2021 vs 2024",
      caption:"The jump is everywhere, even far from the Randstad: in Drenthe the share quadrupled (6.0% → 24.1%). The shortage is national, not only an Amsterdam story."});
    dumbbell(c,{items,aLab:"2021",bLab:"2024",left:120,cb:"var(--series-1)"});
  }
};

/* ================================================================ MANUAL: Primos shortage */
const PRIMOS = "Statistical housing shortage (Primos)";
V.notes[PRIMOS] = "<b>What we found</b>The card's percentages match the live CBS housing stock (384,000 / 8.345 million = 4.6%; 2024 and 2025 also check out). The source page also explains why “empty homes” don't solve it: of the 464,000 homes without a permanent resident, most are second homes, institutional homes or briefly between occupants. Only 43,000 are actually available.";
V.warnings[PRIMOS] = [
  {level:"warn", text:"The waterfall and “empty homes” charts use extra figures from the linked source page (213,000 homes needed to reach 2%; 464,000 not permanently occupied = 113,000 temporarily vacant + 308,000 second or institutional homes + 43,000 available). They are not in the card table."},
  {level:"warn", text:"Primos “available homes” (43,000) and CBS “vacant homes” (206,580 on 1 Jan 2026, table 86286NED) use different definitions, so don't put them in one sentence as if they were the same thing."},
  {level:"warn", text:"Primos is a model estimate (ABF Research), not a count. The yearly reports also revise earlier years."}
];
V.charts[PRIMOS] = async (D, host, ctx) => {
  const rows=(D.rows||[]).map(r=>({y:NUM(r[0]),abs:NUM(r[1]),pct:NUM(r[2]),seek:NUM(r[3]),avail:NUM(r[4])})).filter(r=>r.y);
  const last=rows[rows.length-1]||{};
  const seek=last.seek||427000, avail=last.avail||43000, short=last.abs||384000, toTwo=213000;

  /* --- 1. waterfall */
  {
    const c=ctx.card(host,{
      headline:`${N0(seek)} households are looking for a home. Only ${N0(avail)} homes are free`,
      sub:`Primos ${last.y||2026}: from home seekers to the shortage, and what it would take to get to a “healthy” 2%`,
      caption:`The gap of ${N0(short)} homes (${last.pct||4.6}% of all homes) is the statistical shortage. Some shortage is normal; at 2% it is considered healthy, which still means building ${N0(toTwo)} extra homes now, on top of keeping up with new households.`});
    const steps=[{l:"Home seekers",v:seek,base:0,c:"var(--rent)"},{l:"− Available homes",v:-avail,c:"var(--series-3)"},{l:"= Shortage",v:short,base:0,c:"var(--rent)",tot:true},
                 {l:"− Accepted 2% margin",v:-(short-toTwo),c:"var(--context)"},{l:"= To build now",v:toTwo,base:0,c:"var(--text-primary)",tot:true}];
    let run=0; steps.forEach(s=>{ if(s.base===0){ s.from=0; s.to=s.v; run=s.v; } else { s.from=run; s.to=run+s.v; run=s.to; } });
    const W=520,H=280,m={l:52,r:16,t:24,b:44}, svg=c.svg(W,H);
    const yt=niceTicks(0,seek,5), Y=lin(...span(yt),H-m.b,m.t), bw=(W-m.l-m.r)/steps.length;
    yt.forEach(v=>{ L(svg,m.l,Y(v),W-m.r,Y(v)); T(svg,m.l-6,Y(v)+4,kfmt(v),{"text-anchor":"end"}); });
    steps.forEach((s,i)=>{ const x=m.l+i*bw+bw*0.18, w=bw*0.64, top=Y(Math.max(s.from,s.to)), h=Math.abs(Y(s.from)-Y(s.to));
      const r=R(svg,x,top,w,Math.max(1,h),{fill:s.c,rx:2});
      T(svg,x+w/2,top-6,(s.v<0?"−":"")+kfmt(Math.abs(s.v)),{"text-anchor":"middle",class:"lbl","font-weight":600});
      multi(svg,x+w/2,H-m.b+15,s.l.split(/(?<=available|Accepted|build) /i),{"text-anchor":"middle"});
      if(i<steps.length-1){ const nx=m.l+(i+1)*bw+bw*0.18; L(svg,x+w,Y(s.to),nx,Y(s.to),{stroke:"var(--axis)","stroke-dasharray":"2 2"}); }
      hover(r,c,`<b>${esc(s.l.replace(/^[−=] /,""))}</b><br>${N0(Math.abs(s.v))} homes`); });
  }

  /* --- 2. "but so many homes are empty" */
  {
    let cbsVac=null, cbsYear=null, cbsOther=null;
    try{ const V2d=await ctx.need("86286NED"); const gd=geoDim(V2d), td=timeDim(V2d);
      const nlk=Object.keys(V2d.dimLabels[gd]||{}).find(k=>/^NL/.test(k));
      const lk=latestKey(V2d,"TotaleWoningvoorraad_1","Y",r=>r[gd]===nlk&&r.StatusVanBewoning==="A059383");
      const rv=V2d.raw.find(r=>r[gd]===nlk&&r[td]===lk&&r.StatusVanBewoning==="A059383"), ro=V2d.raw.find(r=>r[gd]===nlk&&r[td]===lk&&r.StatusVanBewoning==="A059382");
      cbsVac=rv&&rv.TotaleWoningvoorraad_1; cbsOther=ro&&ro.TotaleWoningvoorraad_1; cbsYear=lk&&per(lk).x; }catch(e){ console.warn("86286NED not available",e); }
    const parts=[["Second homes & institutional",308000,"var(--context)"],["Briefly vacant (between occupants)",113000,"var(--series-4)"],["Available to move into",avail,"var(--series-3)"]];
    const totNP=d3.sum(parts,p=>p[1]);
    const c=ctx.card(host,{
      headline:`${N0(totNP)} homes have no permanent resident, but only ${N0(avail)} of them are on offer`,
      sub:`Primos ${last.y||2026} breakdown of homes not permanently lived in${cbsVac?`, next to the CBS count of homes with nobody registered (1 Jan ${cbsYear})`:""}`,
      caption:`Filling every “empty” home would not end the shortage. Most are holiday or second homes, care and student units, or homes changing hands, and a market needs some vacancy to let people move at all.${cbsVac?` CBS counts ${N0(cbsVac)} vacant homes by a different definition (nobody registered in the population register).`:""}`});
    const W=520,H=cbsVac?190:130,m={l:16,r:16,t:26}, svg=c.svg(W,H);
    const max=Math.max(totNP,(cbsVac||0)+(cbsOther||0)), X=lin(0,max,m.l,W-m.r), h=30;
    T(svg,m.l,m.t-8,"Primos: not permanently occupied",{class:"lbl","font-weight":600});
    let x0=0; parts.forEach(([l,v,cl],i)=>{ const r=R(svg,X(x0),m.t,X(x0+v)-X(x0)-1,h,{fill:cl}); hover(r,c,`<b>${l}</b><br>${N0(v)} homes`);
      const mid=X(x0+v/2); if(X(x0+v)-X(x0)>60) T(svg,mid,m.t+h/2+4,kfmt(v),{"text-anchor":"middle",style:"font-weight:600;pointer-events:none"});
      x0+=v; });
    const ax=X(totNP-avail); L(svg,X(totNP)-2,m.t+h,X(totNP)-2,m.t+h+14,{stroke:"var(--series-3)"});
    T(svg,X(totNP),m.t+h+26,`only ${kfmt(avail)} available →`,{"text-anchor":"end",class:"lbl",style:"fill:var(--series-3);font-weight:600"});
    T(svg,m.l,m.t+h+26,"second homes & institutional · briefly vacant",{});
    if(cbsVac){ const y=m.t+h+56; T(svg,m.l,y-8,`CBS: homes with nobody registered, 1 Jan ${cbsYear}`,{class:"lbl","font-weight":600});
      const r1=R(svg,X(0),y,X(cbsVac)-X(0),h,{fill:"var(--series-2)",opacity:0.85}); hover(r1,c,`<b>CBS vacant</b><br>${N0(cbsVac)} homes: nobody registered and no other use`);
      T(svg,X(cbsVac/2),y+h/2+4,`${kfmt(cbsVac)} vacant`,{"text-anchor":"middle",style:"fill:#fff;font-weight:600;pointer-events:none"});
      if(cbsOther){ const r2=R(svg,X(cbsVac),y,X(cbsVac+cbsOther)-X(cbsVac)-1,h,{fill:"var(--context)"}); hover(r2,c,`<b>CBS other use</b><br>${N0(cbsOther)} homes used for something else`);
        T(svg,X(cbsVac+cbsOther/2),y+h/2+4,`${kfmt(cbsOther)} other use`,{"text-anchor":"middle",style:"font-weight:600;pointer-events:none"}); } }
  }

  /* --- 3. trend toward 2% */
  {
    const tp=rows.filter(r=>r.pct!=null);
    if(tp.length>=2){
      const a=tp[0], b=tp[tp.length-1], slope=(b.pct-a.pct)/(b.y-a.y);
      const reach= slope<0? Math.round(b.y+(b.pct-2)/(-slope)) : null;
      const c=ctx.card(host,{
        headline: reach? `At the 2024–${b.y} pace, the shortage only reaches the healthy 2% around ${reach}` : "The shortage is not shrinking",
        sub:"Statistical shortage as % of all homes (Primos). Dashed: straight-line continuation of the last years. Diamond: ABF's own projection (just under 2% in 2041, if about 100,000 homes are built in 2027 and just over 90,000 a year after that).",
        caption:`The shortage shrinks by only ${Math.abs(slope).toFixed(2)} percentage points a year. ABF expects faster progress, but only if building jumps to about 100,000 homes in 2027.`});
      const W=520,H=260,m={l:40,r:24,t:20,b:28}, svg=c.svg(W,H);
      const xEnd=Math.max(reach||2041,2041)+1, X=lin(a.y-0.5,xEnd,m.l,W-m.r), yt=niceTicks(0,Math.max(...tp.map(r=>r.pct)),5), Y=lin(...span(yt),H-m.b,m.t);
      yt.forEach(v=>{ L(svg,m.l,Y(v),W-m.r,Y(v)); T(svg,m.l-6,Y(v)+4,v+"%",{"text-anchor":"end"}); });
      for(let y=Math.ceil(a.y/5)*5;y<=xEnd;y+=5) T(svg,X(y),H-m.b+15,y,{"text-anchor":"middle"}); T(svg,X(a.y),H-m.b+15,a.y,{"text-anchor":"middle"});
      R(svg,m.l,Y(2),W-m.r-m.l,Y(0)-Y(2),{fill:"var(--series-3)",opacity:0.12});
      L(svg,m.l,Y(2),W-m.r,Y(2),{stroke:"var(--series-3)","stroke-width":1.5}); T(svg,W-m.r,Y(2)-5,"2% = healthy market",{"text-anchor":"end",class:"lbl"});
      if(reach){ L(svg,X(b.y),Y(b.pct),X(reach),Y(2),{stroke:"var(--rent)","stroke-dasharray":"5 4","stroke-width":1.5});
        el("circle",{cx:X(reach),cy:Y(2),r:4,fill:"none",stroke:"var(--rent)","stroke-width":1.5},svg); T(svg,X(reach),Y(2)+16,`≈ ${reach}`,{"text-anchor":"middle",class:"lbl"}); }
      const dx=X(2041), dy=Y(1.95); el("path",{d:`M${dx},${dy-6}L${dx+6},${dy}L${dx},${dy+6}L${dx-6},${dy}Z`,fill:"var(--text-primary)"},svg);
      T(svg,dx-8,dy-10,"ABF: 2041",{"text-anchor":"end",class:"lbl"});
      el("path",{d:tp.map((r,i)=>(i?"L":"M")+X(r.y)+","+Y(r.pct)).join(""),fill:"none",stroke:"var(--rent)","stroke-width":2.4},svg);
      tp.forEach(r=>{ const ci=el("circle",{cx:X(r.y),cy:Y(r.pct),r:4,fill:"var(--rent)"},svg); hover(ci,c,`<b>${r.y}</b><br>Shortage ${r.pct}% of homes${r.abs?` (${N0(r.abs)})`:""}`); });
      T(svg,X(a.y),Y(a.pct)-9,a.pct+"%",{"text-anchor":"middle",class:"lbl"}); T(svg,X(b.y)+6,Y(b.pct)-9,b.pct+"%",{class:"lbl","font-weight":600});
    }
  }
};

})();
