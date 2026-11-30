/* Chapter 03 — v2 story charts. Registers into window.V2 (see datasets.html). */
(function(){
"use strict";
if(!window.V2 || typeof d3==="undefined") return;

/* ---------------- shared helpers (chapter 03) ---------------- */
const COL = {blue:"var(--series-1)", orange:"var(--series-2)", green:"var(--series-3)", yellow:"var(--series-4)", pink:"var(--series-5)",
  ctx:"var(--context)", grid:"var(--grid)", axis:"var(--axis)", ink:"var(--text-primary)", muted:"var(--text-secondary)", buy:"var(--buy)", rent:"var(--rent)"};
const HEX = {blue:"#257de0", orange:"#f47230", neutral:"#f3f1ec"};
const mk = x => Math.floor(x*12+1e-6);            // month key from decimal-year x (CBS "MM" / ECB pts)
const MN = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const mlab = k => `${MN[k%12]} ${Math.floor(k/12)}`;
const eur = v => v==null||isNaN(v) ? "–" : "€"+Math.round(v).toLocaleString("en-US");
const eurK = v => v==null||isNaN(v) ? "–" : (Math.abs(v)>=1e6 ? "€"+(v/1e6).toFixed(2).replace(/0$/,"")+"M" : "€"+Math.round(v/1000)+"k");
const pct = (v,d=0) => v==null||isNaN(v) ? "–" : (v>0?"+":v<0?"−":"")+Math.abs(v).toFixed(d)+"%";
const pa = (v,d=0) => v==null||isNaN(v) ? "–" : Math.abs(v).toFixed(d)+"%";
const num = (v,d=0) => v==null||isNaN(v) ? "–" : v.toLocaleString("en-US",{maximumFractionDigits:d,minimumFractionDigits:d});
const last = a => a[a.length-1];
const byKey = pts => new Map(pts.map(p=>[mk(p[0]),p]));
const annuity = (P,ratePct,years=30) => { const i=ratePct/100/12, n=years*12; return i? P*i/(1-Math.pow(1+i,-n)) : P/n; };
const rowsBy = (D,f) => (D && D.raw ? D.raw.filter(f) : []);
const T = (D) => timeDim(D);
const G = (D) => geoDim(D);
const yearOf = k => +String(k).slice(0,4);

/* Spliced CPI (2015=100): 83131ENG (ends Dec 2025) extended with successor 86141ENG (2025=100), rescaled on the 2025 overlap. */
let cpiPromise=null;
function cpiMonthly(ctx){
  if(cpiPromise) return cpiPromise;
  cpiPromise=(async()=>{
    const D=await ctx.need("83131ENG");
    const old=seriesOf(D,"CPI_1","M"); const m=new Map(old.map(p=>[mk(p[0]),p[1]]));
    const yearly=new Map(seriesOf(D,"CPI_1","Y").map(p=>[p[0],p[1]]));
    let spliced=false, newYoY=new Map();
    try{
      const j=await getJSON(FEED+"86141ENG/TypedDataSet?$format=json&$filter="+encodeURIComponent("startswith(ExpenditureCategories,'T001112')")+"&$select=Periods,CPI_1,AnnualRateOfChangeCPI_5");
      const nv=(j.value||[]).filter(r=>r.CPI_1!=null).map(r=>({p:per(r.Periods),k:r.Periods,v:r.CPI_1,yoy:r.AnnualRateOfChangeCPI_5}));
      const nm=nv.filter(r=>r.p.type==="M");
      const overlap=nm.filter(r=>m.has(mk(r.p.x)) && r.p.x>=2025);
      if(overlap.length){
        const f=d3.mean(overlap,r=>m.get(mk(r.p.x))/r.v);
        const lastOld=d3.max([...m.keys()]);
        nm.forEach(r=>{ const k=mk(r.p.x); if(k>lastOld){ m.set(k,+(r.v*f).toFixed(2)); spliced=true; } });
        nm.forEach(r=>{ if(r.yoy!=null) newYoY.set(mk(r.p.x),r.yoy); });
      }
    }catch(e){ console.warn("s3: CPI successor 86141ENG not reachable, real prices stop at Dec 2025", e); }
    return {m, yearly, spliced, lastKey:d3.max([...m.keys()]), newYoY};
  })();
  return cpiPromise;
}

/* Extra income cut (households with main earner 25–35) — not in the page config, fetched directly from the same CBS table. */
let youngPromise=null;
function youngIncome(){
  if(youngPromise) return youngPromise;
  youngPromise=(async()=>{
    try{
      const f="startswith(Inkomensbegrippen,'A043966') and startswith(Inkomensklassen,'T001226') and KenmerkenVanHuishoudens eq 'A025342'";
      const j=await getJSON(FEED+"83932NED/TypedDataSet?$format=json&$filter="+encodeURIComponent(f)+"&$select=Perioden,MediaanInkomen_5");
      return new Map((j.value||[]).filter(r=>r.MediaanInkomen_5!=null).map(r=>[yearOf(r.Perioden), r.MediaanInkomen_5]));
    }catch(e){ console.warn("s3: young-household income not reachable",e); return new Map(); }
  })();
  return youngPromise;
}

/* multi-line SVG text */
function mtext(g,x,y,text,{anchor="start",cls="",weight=null,fill=null,size=null}={}){
  const t=g.append("text").attr("x",x).attr("y",y).attr("text-anchor",anchor);
  if(cls) t.attr("class",cls); if(weight) t.attr("font-weight",weight); if(fill) t.style("fill",fill); if(size) t.style("font-size",size+"px");
  String(text).split("\n").forEach((s,i)=>t.append("tspan").attr("x",x).attr("dy",i?13:0).text(s));
  return t;
}
/* annotation: dot at (x,y), leader to (tx,ty), text there */
function annot(g,{x,y,tx,ty,text,anchor="start",dot=true,color=COL.ink}){
  if(dot) g.append("circle").attr("cx",x).attr("cy",y).attr("r",3).attr("fill",color);
  if(tx!=null && (Math.abs(tx-x)>4||Math.abs(ty-y)>4)) g.append("line").attr("x1",x).attr("y1",y).attr("x2",tx).attr("y2",ty+(ty<y?4:-10)).attr("stroke",COL.axis).attr("stroke-width",1);
  mtext(g,tx??x,ty??y,text,{anchor,cls:"lbl"});
}
function yGrid(g,y,x0,x1,ticks,fmt){
  ticks.forEach(v=>{ g.append("line").attr("x1",x0).attr("x2",x1).attr("y1",y(v)).attr("y2",y(v)).attr("stroke",COL.grid);
    g.append("text").attr("x",x0-6).attr("y",y(v)+4).attr("text-anchor","end").text(fmt(v)); });
}
function xAxis(g,x,y0,ticks,fmt=v=>v){
  g.append("line").attr("x1",x.range()[0]).attr("x2",x.range()[1]).attr("y1",y0).attr("y2",y0).attr("stroke",COL.axis);
  ticks.forEach(v=>g.append("text").attr("x",x(v)).attr("y",y0+15).attr("text-anchor","middle").text(fmt(v)));
}

/* Generic time-line chart on a v2 card. series:[{name,pts:[[x,y,lab]],color,width,label,dash,tip}] */
function lines(c,{W=520,H=300,m={},series,yFmt=v=>v,tipFmt,yDomain,zero=false,ref=null,xTicks,xDomain,ann=[],bands=[]}){
  m=Object.assign({l:46,r:84,t:14,b:26},m);
  series=series.filter(s=>s.pts && s.pts.length);
  const svg=c.svg(W,H), g=d3.select(svg);
  const all=series.flatMap(s=>s.pts).filter(p=>p[1]!=null);
  if(!all.length) return null;
  const x=d3.scaleLinear().domain(xDomain||d3.extent(all,p=>p[0])).range([m.l,W-m.r]);
  let yd=yDomain||d3.extent(all,p=>p[1]); if(zero) yd=[Math.min(0,yd[0]),Math.max(0,yd[1])]; if(ref!=null) yd=[Math.min(ref,yd[0]),Math.max(ref,yd[1])];
  const y=d3.scaleLinear().domain(yd).nice(5).range([H-m.b,m.t]);
  bands.forEach(b=>{ g.append("rect").attr("x",x(b.x0)).attr("width",Math.max(1,x(b.x1)-x(b.x0))).attr("y",m.t).attr("height",H-m.b-m.t).attr("fill",b.fill||"#efeae0").attr("opacity",b.opacity??0.6);
    if(b.label) mtext(g,x(b.x0)+3,m.t+10,b.label,{size:10}); });
  yGrid(g,y,m.l,W-m.r,y.ticks(5),yFmt);
  if(ref!=null) g.append("line").attr("x1",m.l).attr("x2",W-m.r).attr("y1",y(ref)).attr("y2",y(ref)).attr("stroke",COL.axis);
  const xt=xTicks||x.ticks(6).filter(Number.isInteger);
  xAxis(g,x,H-m.b,xt);
  const line=d3.line().defined(p=>p[1]!=null).x(p=>x(p[0])).y(p=>y(p[1]));
  series.forEach(s=>{ g.append("path").attr("d",line(s.pts)).attr("fill","none").attr("stroke",s.color||COL.blue).attr("stroke-width",s.width||2)
    .attr("stroke-linejoin","round").attr("stroke-linecap","round").attr("stroke-dasharray",s.dash||null); });
  // end labels with simple collision avoidance
  const ends=series.filter(s=>s.label!==false).map(s=>{ const p=[...s.pts].reverse().find(p=>p[1]!=null); return {s,x:x(p[0]),y:y(p[1]),v:p[1]}; }).sort((a,b)=>a.y-b.y);
  let prev=-99; ends.forEach(e=>{ g.append("circle").attr("cx",e.x).attr("cy",e.y).attr("r",3.5).attr("fill",e.s.color||COL.blue).attr("stroke","var(--surface-1)").attr("stroke-width",1.5);
    const ly=Math.max(e.y+4,prev+13); prev=ly; mtext(g,e.x+7,ly,(typeof e.s.label==="string"? e.s.label : e.s.name+" "+yFmt(e.v)),{cls:"lbl",fill:e.s.color}); });
  ann.forEach(a=>annot(g,{x:x(a.x),y:y(a.y),tx:a.tx!=null?x(a.tx):x(a.x)+(a.dx||0),ty:a.ty!=null?y(a.ty):y(a.y)+(a.dy||0),text:a.text,anchor:a.anchor||"start",dot:a.dot!==false}));
  // hover
  const cross=g.append("line").attr("y1",m.t).attr("y2",H-m.b).attr("stroke",COL.axis).attr("opacity",0);
  const xs=[...new Set(series[0].pts.map(p=>p[0]))].sort((a,b)=>a-b);
  g.append("rect").attr("x",m.l).attr("y",m.t).attr("width",W-m.l-m.r).attr("height",H-m.t-m.b).attr("fill","transparent")
    .on("mousemove",ev=>{ const [mx]=d3.pointer(ev,svg); const xv=x.invert(mx); const near=xs[d3.minIndex(xs,v=>Math.abs(v-xv))];
      cross.attr("x1",x(near)).attr("x2",x(near)).attr("opacity",1);
      const rows=series.filter(s=>s.tip!==false).map(s=>{ const p=s.pts.reduce((a,b)=>Math.abs(b[0]-near)<Math.abs(a[0]-near)?b:a); if(Math.abs(p[0]-near)>0.3||p[1]==null) return "";
        return `<div><i style="background:${s.color||COL.blue}"></i>${esc(s.name)}: <b>${(tipFmt||yFmt)(p[1],p,s)}</b></div>`; }).join("");
      const lab=(series[0].pts.find(p=>p[0]===near)||[])[2]||Math.floor(near);
      c.showTip(ev,`<div style="opacity:.75;margin-bottom:2px">${esc(lab)}</div>${rows}`); })
    .on("mouseleave",()=>{ c.hideTip(); cross.attr("opacity",0); });
  return {svg,g,x,y,m,W,H};
}

/* Dumbbell: rows:[{label,a,b,hi}] (a = first value, b = second value) */
function dumbbell(c,{rows,W=520,aName,bName,fmt=v=>v,domain,aColor=COL.ctx,bColor=COL.blue,m={},tip,refX=null}){
  m=Object.assign({l:150,r:56,t:28,b:24},m);
  const rowH=20, H=m.t+m.b+rows.length*rowH;
  const svg=c.svg(W,H), g=d3.select(svg);
  const vals=rows.flatMap(r=>[r.a,r.b]).filter(v=>v!=null);
  const x=d3.scaleLinear().domain(domain||[Math.min(0,d3.min(vals)),d3.max(vals)]).nice(5).range([m.l,W-m.r]);
  x.ticks(5).forEach(v=>{ g.append("line").attr("x1",x(v)).attr("x2",x(v)).attr("y1",m.t-6).attr("y2",H-m.b).attr("stroke",v===0?COL.axis:COL.grid);
    g.append("text").attr("x",x(v)).attr("y",H-m.b+14).attr("text-anchor","middle").text(fmt(v)); });
  if(refX!=null) g.append("line").attr("x1",x(refX)).attr("x2",x(refX)).attr("y1",m.t-6).attr("y2",H-m.b).attr("stroke",COL.axis).attr("stroke-dasharray","3 3");
  // legend (direct)
  g.append("circle").attr("cx",m.l).attr("cy",10).attr("r",4.5).attr("fill",aColor);
  mtext(g,m.l+8,14,aName,{});
  const lw=aName.length*6+30;
  g.append("circle").attr("cx",m.l+lw).attr("cy",10).attr("r",4.5).attr("fill",bColor);
  mtext(g,m.l+lw+8,14,bName,{});
  rows.forEach((r,i)=>{
    const yy=m.t+i*rowH+rowH/2, gg=g.append("g");
    gg.append("rect").attr("x",0).attr("y",yy-rowH/2).attr("width",W).attr("height",rowH).attr("fill",r.hi?"#f4efe4":"transparent");
    gg.append("text").attr("x",m.l-10).attr("y",yy+4).attr("text-anchor","end").attr("class","lbl").attr("font-weight",r.hi?600:null).text(r.label);
    if(r.a!=null&&r.b!=null) gg.append("line").attr("x1",x(r.a)).attr("x2",x(r.b)).attr("y1",yy).attr("y2",yy).attr("stroke",COL.axis).attr("stroke-width",2);
    if(r.a!=null) gg.append("circle").attr("cx",x(r.a)).attr("cy",yy).attr("r",4.5).attr("fill",aColor);
    if(r.b!=null) gg.append("circle").attr("cx",x(r.b)).attr("cy",yy).attr("r",4.5).attr("fill",bColor);
    if(r.b!=null) gg.append("text").attr("x",x(Math.max(r.a??-Infinity,r.b))+9).attr("y",yy+4).text(fmt(r.b));
    gg.on("mousemove",ev=>c.showTip(ev,tip? tip(r) : `<b>${esc(r.label)}</b><br>${esc(aName)}: ${fmt(r.a)}<br>${esc(bName)}: ${fmt(r.b)}`)).on("mouseleave",()=>c.hideTip());
  });
  return {svg,g,x};
}

/* Simple vertical bars over time. items:[{x,label,v,color,hi}] */
function vbars(c,{items,W=520,H=260,m={},fmt=v=>v,tip,ann=[],zero=true,xTicks,yMax=null}){
  m=Object.assign({l:46,r:16,t:14,b:26},m);
  const svg=c.svg(W,H), g=d3.select(svg);
  const x=d3.scaleBand().domain(items.map(d=>d.x)).range([m.l,W-m.r]).padding(0.18);
  const ext=d3.extent(items,d=>d.v); if(yMax!=null) ext[1]=Math.max(ext[1],yMax); const y=d3.scaleLinear().domain(zero?[Math.min(0,ext[0]),Math.max(0,ext[1])]:ext).nice(5).range([H-m.b,m.t]);
  yGrid(g,y,m.l,W-m.r,y.ticks(5),fmt);
  g.append("line").attr("x1",m.l).attr("x2",W-m.r).attr("y1",y(0)).attr("y2",y(0)).attr("stroke",COL.axis);
  items.forEach(d=>{ const y0=y(Math.max(0,d.v)), h=Math.max(1,Math.abs(y(d.v)-y(0)));
    g.append("rect").attr("x",x(d.x)).attr("y",y0).attr("width",x.bandwidth()).attr("height",h).attr("rx",Math.min(2,x.bandwidth()/3)).attr("fill",d.color||(d.hi?COL.orange:COL.blue))
      .on("mousemove",ev=>c.showTip(ev,tip?tip(d):`<b>${esc(d.label||d.x)}</b><br>${fmt(d.v)}`)).on("mouseleave",()=>c.hideTip()); });
  const xt=xTicks||items.map(d=>d.x).filter((v,i,a)=>i%Math.ceil(a.length/10)===0);
  xt.forEach(v=>{ if(x(v)==null) return; g.append("text").attr("x",x(v)+x.bandwidth()/2).attr("y",H-m.b+15).attr("text-anchor","middle").text(String(v)); });
  ann.forEach(a=>{ if(x(a.x)==null) return; const cx=x(a.x)+x.bandwidth()/2; annot(g,{x:cx,y:y(a.y),tx:cx+(a.dx||0),ty:y(a.y)+(a.dy||-14),text:a.text,anchor:a.anchor||"middle",dot:false}); });
  return {svg,g,x,y};
}

/* =========================================================
   CHAPTER STORY
   ========================================================= */
V2.stories.s3 = "A Dutch home now costs about <b>€500,000</b>, roughly <b>ten years of a typical household's income</b>, up from under seven in 2013. Even after correcting for inflation, prices sit well above the 2008 peak, and since 2015 they have risen faster than anywhere else in our European comparison. The short dip of 2022–23 was not a price correction you could feel: mortgage rates more than doubled, so the <b>monthly payment on the same home kept rising</b> while the asking price fell 6%. Since then the climb resumed everywhere, but the wave has moved outward: Amsterdam led the boom of the 2010s, and today it is Groningen and Drenthe where prices rise fastest.";

/* =========================================================
   85773ENG — existing homes, monthly price index
   ========================================================= */
V2.notes["85773ENG"] = "The nominal line hides two very different booms. Corrected for inflation, the 2008–2013 slump wiped out about a quarter of the value of a home, and it took until 2018 just to get back to the old nominal peak. The heat strip shows the rhythm: four years of double-digit growth (2021–22), a short red patch in 2023, then double digits again in 2024. Since late 2025 growth has been cooling to about 3% a year.";
V2.warnings["85773ENG"] = [
  {level:"warn", text:"The CPI table used for the inflation correction (83131ENG) stops in December 2025. The real-price line is extended with CBS's successor table 86141ENG (CPI 2025=100), rescaled to 2015=100 on the 2025 overlap. If that table can't be reached, the real line stops at Dec 2025."},
  {level:"warn", text:"The CPI starts in January 1996, so 1995 house prices can't be inflation-corrected with this table."},
  {level:"warn", text:"The average purchase price is not the same as the price index: since 2021 the average price rose about 4 percentage points less than the index, because cheaper homes (often former rentals sold off by investors) made up a bigger share of sales. Use the index for “how much did prices rise”, and the average price for “what does a typical sale cost”."}
];
V2.charts["85773ENG"] = async (D,host,ctx)=>{
  const idx=seriesOf(D,"PriceIndexSellingPrices_1","M"), avg=seriesOf(D,"AveragePurchasePrice_7","M");
  if(!idx.length) throw new Error("No monthly index found (field PriceIndexSellingPrices_1)");
  const cpi=await cpiMonthly(ctx);
  // Real average price in euros of the latest CPI month
  const baseK=cpi.lastKey, base=cpi.m.get(baseK);
  const realAvg=avg.map(p=>{ const v=cpi.m.get(mk(p[0])); return v? [p[0],p[1]*base/v,p[2]] : null; }).filter(Boolean);
  const nomAvg=avg.filter(p=>p[0]>=realAvg[0][0]);
  const pk08=realAvg.filter(p=>p[0]<2010).reduce((a,b)=>b[1]>a[1]?b:a);
  const tr13=realAvg.filter(p=>p[0]>pk08[0]&&p[0]<2016).reduce((a,b)=>b[1]<a[1]?b:a);
  const pk22=realAvg.filter(p=>p[0]>2020&&p[0]<2023.5).reduce((a,b)=>b[1]>a[1]?b:a);
  const nowR=last(realAvg);
  const vs08=(nowR[1]/pk08[1]-1)*100, slump=(tr13[1]/pk08[1]-1)*100;
  const c1=ctx.card(host,{wide:true,
    headline:`Even after inflation, a home costs ${pa(vs08)} more than at the 2008 peak`,
    sub:`Average purchase price of an existing home, monthly. Blue: corrected for inflation, in euros of ${mlab(baseK)}. Grey: the price on the day of sale.`,
    caption:`The 2008–2013 crash took ${pa(slump)} off the real price of a home. Since then prices have outrun inflation almost every month, so what looks like a ${pa((last(nomAvg)[1]/nomAvg.find(p=>mk(p[0])===mk(pk08[0]))[1]-1)*100)} rise in the sale price is still a real gain of ${pa(vs08)} on top of everything else getting dearer.`});
  lines(c1,{W:860,H:320,m:{r:150},yFmt:eurK,tipFmt:v=>eur(v),
    series:[{name:"Sale price (nominal)",pts:nomAvg,color:COL.ctx,width:1.5,label:"Nominal "+eurK(last(nomAvg)[1])},
            {name:`Real price (${mlab(baseK)} €)`,pts:realAvg,color:COL.blue,width:2.25,label:"Real "+eurK(nowR[1])}],
    ann:[{x:pk08[0],y:pk08[1],dy:-26,text:`2008 peak\n${eurK(pk08[1])} in today's €`,anchor:"middle"},
         {x:tr13[0],y:tr13[1],dy:34,text:`${mlab(mk(tr13[0]))}: ${pct(slump)}`,anchor:"middle"},
         {x:pk22[0],y:pk22[1],tx:pk22[0]-3,ty:pk22[1]+60000,text:"2022: rates jump,\nprices dip",anchor:"end"}]});

  // Heat strip: year-on-year change by month
  const yoyF=fieldLike(D,/^ChangesComparedToThePreviousYear/)||"ChangesComparedToThePreviousYear_3";
  const yoy=seriesOf(D,yoyF,"M");
  if(yoy.length){
    const mx=yoy.reduce((a,b)=>b[1]>a[1]?b:a), recent=yoy.filter(p=>p[0]>2020), mn=recent.reduce((a,b)=>b[1]<a[1]?b:a), now=last(yoy);
    const c2=ctx.card(host,{wide:true,
      headline:`Price growth peaked at ${pct(mx[1],1)} a year in ${mlab(mk(mx[0]))}; it is now down to ${pct(now[1],1)}`,
      sub:"Change in the house price index compared with the same month a year earlier. Each column is a year, each cell a month (January at the top).",
      caption:`Orange means prices were higher than a year before, blue means lower. Falling prices are rare: only 2008–2013 and the ${recent.filter(p=>p[1]<0).length} months of 2023. Prices fell no more than ${pa(mn[1],1)} year-on-year in that dip, even though mortgage costs rose sharply.`});
    const years=[...new Set(yoy.map(p=>Math.floor(p[0])))].sort((a,b)=>a-b);
    const W=860,H=250,m={l:34,r:12,t:10,b:44};
    const svg=c2.svg(W,H), g=d3.select(svg);
    const cw=(W-m.l-m.r)/years.length, ch=(H-m.t-m.b)/12;
    const ext=Math.max(Math.abs(d3.min(yoy,p=>p[1])),Math.abs(d3.max(yoy,p=>p[1])));
    const col=d3.scaleDiverging([-ext*0.6,0,ext],t=> t<0.5? d3.interpolateRgb(HEX.blue,HEX.neutral)(t*2) : d3.interpolateRgb(HEX.neutral,HEX.orange)((t-0.5)*2));
    yoy.forEach(p=>{ const yr=Math.floor(p[0]), mo=mk(p[0])%12, xi=years.indexOf(yr);
      g.append("rect").attr("x",m.l+xi*cw+0.5).attr("y",m.t+mo*ch+0.5).attr("width",cw-1).attr("height",ch-1).attr("fill",col(p[1]))
        .on("mousemove",ev=>c2.showTip(ev,`<b>${esc(p[2])}</b><br>${pct(p[1],1)} vs a year earlier`)).on("mouseleave",()=>c2.hideTip()); });
    ["Jan","Apr","Jul","Oct"].forEach(s=>{ const i=MN.indexOf(s); g.append("text").attr("x",m.l-5).attr("y",m.t+i*ch+ch/2+4).attr("text-anchor","end").text(s); });
    years.forEach((yr,i)=>{ if(yr%5===0) g.append("text").attr("x",m.l+i*cw+cw/2).attr("y",H-m.b+14).attr("text-anchor","middle").text(yr); });
    // markers for the peak and the 2023 trough
    [[mx,"peak"],[mn,"low"]].forEach(([p,_])=>{ const i=years.indexOf(Math.floor(p[0])), mo=mk(p[0])%12; g.append("rect").attr("x",m.l+i*cw+0.5).attr("y",m.t+mo*ch+0.5).attr("width",cw-1).attr("height",ch-1).attr("fill","none").attr("stroke",COL.ink).attr("stroke-width",1.5); });
    // legend
    const lg=g.append("g").attr("transform",`translate(${W-m.r-250},${H-18})`);
    [-8,-4,0,5,10,15,20].forEach((v,i)=>{ lg.append("rect").attr("x",i*30).attr("y",0).attr("width",28).attr("height",8).attr("fill",col(v)); lg.append("text").attr("x",i*30+14).attr("y",18).attr("text-anchor","middle").style("font-size","10px").text((v>0?"+":"")+v+"%"); });
    const crisis=years.indexOf(2009), d23=years.indexOf(2023);
    if(crisis>=0) mtext(g,m.l+crisis*cw+cw*2.5,H-m.b+28,"2009–13: the slump",{anchor:"middle",cls:"lbl"});
    if(d23>=0) mtext(g,m.l+d23*cw+cw/2,H-m.b+28,"2023 dip",{anchor:"middle",cls:"lbl"});
  }
};

/* =========================================================
   ECB_MORTGAGE — rates vs prices
   ========================================================= */
V2.notes["ECB_MORTGAGE"] = "Dutch mortgage rates went from a record low of about 1.6% (autumn 2021) to above 4% (late 2023). For a buyer, that matters more than the price tag: on a 30-year loan, every percentage point adds roughly 12% to the monthly payment. That is why the 2022–23 price dip did not make homes more affordable. The price fell about 6%, but the monthly payment on the average home still rose. The dip ended as soon as rates stopped climbing.";
V2.warnings["ECB_MORTGAGE"] = [
  {level:"warn", text:"The monthly-payment chart is a simple model: a 30-year annuity mortgage for 100% of the average purchase price, at the average new-loan rate of that month, before mortgage-interest tax relief. Real buyers borrow different amounts and fix rates for different periods. Read it as the cost of the same home over time, not as anyone's actual bill."},
  {level:"warn", text:"The Dutch figures for 2000–2002 are marked “estimated” (status E) by the ECB. The latest month is provisional."},
  {level:"warn", text:"The ECB CSV has quoted fields that contain commas (e.g. the series title). The page's loader splits lines on plain commas, which works today only because TIME_PERIOD and OBS_VALUE come before those fields. That is fragile if the ECB reorders columns."}
];
V2.charts["ECB_MORTGAGE"] = async (D,host,ctx)=>{
  const E=D.ecb; if(!E) throw new Error("No ECB data");
  const nlName=E.names.find(n=>/nether/i.test(n))||E.names[0], euName=E.names.find(n=>n!==nlName);
  const nl=E.pts[nlName]||[], eu=euName?E.pts[euName]:[];
  const P=await ctx.need("85773ENG");
  const avg=byKey(seriesOf(P,"AveragePurchasePrice_7","M")), idx=byKey(seriesOf(P,"PriceIndexSellingPrices_1","M")), yoyM=byKey(seriesOf(P,fieldLike(P,/^ChangesComparedToThePreviousYear/)||"ChangesComparedToThePreviousYear_3","M"));
  // 1. monthly payment vs price, indexed to the rate low
  const low=nl.filter(p=>p[0]>2019).reduce((a,b)=>b[1]<a[1]?b:a);
  const lowK=mk(low[0]);
  const pay=nl.filter(p=>p[0]>=2014 && avg.has(mk(p[0]))).map(p=>{ const a=avg.get(mk(p[0]))[1]; return {k:mk(p[0]),x:p[0],rate:p[1],price:a,pay:annuity(a,p[1]),lab:p[2]}; });
  const b0=pay.find(d=>d.k===lowK);
  if(pay.length && b0){
    const ix=idx.get(lowK)[1];
    const ptsPay=pay.map(d=>[d.x,d.pay/b0.pay*100,d.lab]);
    const ptsPrice=pay.filter(d=>idx.has(d.k)).map(d=>[d.x,idx.get(d.k)[1]/ix*100,d.lab]);
    const nowD=last(pay), nowPrice=last(ptsPrice);
    const pkK=[...idx.values()].filter(p=>p[0]>2021&&p[0]<2023.5).reduce((a,b)=>b[1]>a[1]?b:a), trK=[...idx.values()].filter(p=>p[0]>pkK[0]&&p[0]<2024).reduce((a,b)=>b[1]<a[1]?b:a);
    const payAtPk=pay.find(d=>d.k===mk(pkK[0])), payAtTr=pay.find(d=>d.k===mk(trK[0]));
    const byk=new Map(pay.map(d=>[d.k,d]));
    const c1=ctx.card(host,{wide:true,
      headline:`Since rates bottomed in ${mlab(lowK)}, the monthly payment on an average home rose ${pa((nowD.pay/b0.pay-1)*100)}; the price itself ${pa(nowPrice[1]-100)}`,
      sub:`Both lines indexed to ${mlab(lowK)} = 100. Payment = 30-year annuity on 100% of the average price of an existing home at that month's average Dutch mortgage rate.`,
      caption:`At the bottom of the 2023 price dip the average home was ${pa((trK[1]/pkK[1]-1)*100,1)} cheaper than at the peak, but its monthly payment was ${pa((payAtTr.pay/payAtPk.pay-1)*100)} higher, about ${eur(payAtTr.pay)} vs ${eur(payAtPk.pay)}. Cheaper homes did not mean cheaper housing.`});
    const r=lines(c1,{W:860,H:320,m:{r:150},yFmt:v=>Math.round(v),ref:100,
      tipFmt:(v,p,s)=>{ const d=byk.get(mk(p[0])); return s.name.startsWith("Monthly")? `${Math.round(v)} (${eur(d&&d.pay)}/month at ${d?d.rate.toFixed(2):"–"}%)` : `${Math.round(v)} (avg ${eur(d&&d.price)})`; },
      series:[{name:"Monthly payment",pts:ptsPay,color:COL.orange,width:2.25,label:`Payment ${pct(ptsPay.at(-1)[1]-100)}\n${eur(nowD.pay)}/month`},
              {name:"House price",pts:ptsPrice,color:COL.blue,width:2,label:`Price ${pct(nowPrice[1]-100)}`}],
      ann:[{x:low[0],y:100,dx:-10,dy:48,text:`${mlab(lowK)}: rate ${low[1].toFixed(2)}%\n${eur(b0.pay)}/month`,anchor:"end"},
           {x:2022.55,y:(ptsPrice.find(p=>Math.abs(p[0]-2022.55)<0.05)||[0,100])[1],dx:-6,dy:-58,text:"Jul 2022: first ECB\nrate hike",anchor:"end",dot:false}]});
    if(r){ const xa=r.x(trK[0]); r.g.append("line").attr("x1",xa).attr("x2",xa).attr("y1",r.y(trK[1]/ix*100)).attr("y2",r.y(payAtTr.pay/b0.pay*100)).attr("stroke",COL.ink).attr("stroke-dasharray","2 3");
      mtext(r.g,xa+6,r.y(trK[1]/ix*100)+22,`${mlab(mk(trK[0]))}: price low,\npayment still rising`,{cls:"lbl"}); }
  }
  // 2. connected scatter: rate vs price growth
  const pts=nl.filter(p=>p[0]>=2004 && yoyM.has(mk(p[0]))).map(p=>({x:p[1],y:yoyM.get(mk(p[0]))[1],t:p[0],lab:p[2]}));
  if(pts.length){
    const recent=pts.filter(d=>d.t>=2021);
    const hi=recent.reduce((a,b)=>b.y>a.y?b:a), lo=recent.filter(d=>d.t>hi.t).reduce((a,b)=>b.y<a.y?b:a);
    const rLow=recent.filter(d=>d.t<=hi.t+0.5).reduce((a,b)=>b.x<a.x?b:a), rHigh=recent.reduce((a,b)=>b.x>a.x?b:a);
    const months=Math.round((lo.t-hi.t)*12);
    const c2=ctx.card(host,{
      headline:`Rates up ${(rHigh.x-rLow.x).toFixed(1)} points, and price growth went from ${pct(hi.y)} to ${pct(lo.y)} in ${months} months`,
      sub:"Each dot is a month: Dutch mortgage rate (across) against house-price change vs a year earlier (up). 2004–2020 in grey, 2021 onwards in orange.",
      caption:"Read it as a path. Low rates pushed the line to the top-left (cheap money, soaring prices). In 2022 it swung right and dropped, faster than anything in the 2008 crisis. Since 2024 prices are rising again at rates near 3.5–4%."});
    const W=520,H=320,m={l:44,r:16,t:14,b:34}; const svg=c2.svg(W,H), g=d3.select(svg);
    const x=d3.scaleLinear().domain(d3.extent(pts,d=>d.x)).nice().range([m.l,W-m.r]);
    const y=d3.scaleLinear().domain(d3.extent(pts,d=>d.y)).nice().range([H-m.b,m.t]);
    yGrid(g,y,m.l,W-m.r,y.ticks(6),v=>v+"%");
    g.append("line").attr("x1",m.l).attr("x2",W-m.r).attr("y1",y(0)).attr("y2",y(0)).attr("stroke",COL.axis);
    xAxis(g,x,H-m.b,x.ticks(6),v=>v+"%");
    mtext(g,(m.l+W-m.r)/2,H-4,"Mortgage rate, new loans",{anchor:"middle",cls:"axt"});
    const ln=d3.line().x(d=>x(d.x)).y(d=>y(d.y)).curve(d3.curveCatmullRom.alpha(0.5));
    g.append("path").attr("d",ln(pts.filter(d=>d.t<2021.1))).attr("fill","none").attr("stroke",COL.ctx).attr("stroke-width",1.25);
    g.append("path").attr("d",ln(recent)).attr("fill","none").attr("stroke",COL.orange).attr("stroke-width",2);
    pts.forEach(d=>g.append("circle").attr("cx",x(d.x)).attr("cy",y(d.y)).attr("r",d.t>=2021?2.6:1.6).attr("fill",d.t>=2021?COL.orange:COL.ctx)
      .on("mousemove",ev=>c2.showTip(ev,`<b>${esc(d.lab)}</b><br>Mortgage rate: ${d.x.toFixed(2)}%<br>Prices vs a year earlier: ${pct(d.y,1)}`)).on("mouseleave",()=>c2.hideTip()));
    const crisis=pts.filter(d=>d.t<2015).reduce((a,b)=>b.y<a.y?b:a);
    const nowP=last(pts);
    annot(g,{x:x(hi.x),y:y(hi.y),tx:x(hi.x)+14,ty:y(hi.y)+4,text:`${hi.lab.replace(/^(\d+) (\w{3})\w*/,"$2 $1")}: ${pct(hi.y)}`});
    annot(g,{x:x(lo.x),y:y(lo.y),tx:x(lo.x)-8,ty:y(lo.y)+18,text:`${lo.lab.replace(/^(\d+) (\w{3})\w*/,"$2 $1")}: ${pct(lo.y,1)}`,anchor:"end"});
    annot(g,{x:x(crisis.x),y:y(crisis.y),tx:x(crisis.x)-8,ty:y(crisis.y)-6,anchor:"end",text:`${crisis.lab.slice(0,4)}: ${pct(crisis.y,1)}`,color:COL.muted});
    annot(g,{x:x(nowP.x),y:y(nowP.y),tx:x(nowP.x)+10,ty:y(nowP.y)-14,text:`Now (${nowP.lab.replace(/^(\d+) (\w{3})\w*/,"$2 $1")})`,color:COL.orange});
  }
  // 3. NL vs euro area spread
  if(eu.length){
    const em=byKey(eu); const spread=nl.filter(p=>em.has(mk(p[0]))).map(p=>[p[0],+(p[1]-em.get(mk(p[0]))[1]).toFixed(2),p[2]]).filter(p=>p[0]>=2003);
    const s15=spread.filter(p=>p[0]>=2014&&p[0]<2022); const avgS=d3.mean(s15,p=>p[1]); const nowS=last(spread);
    const c3=ctx.card(host,{
      headline:`Dutch mortgages cost about ${avgS.toFixed(1)} point more than the euro-area average in 2014–2021; now ${nowS[1]>=0?"+":"−"}${Math.abs(nowS[1]).toFixed(1)}`,
      sub:"Dutch rate minus euro-area rate on new loans for house purchase, percentage points, monthly.",
      caption:"Dutch buyers tend to fix their rate for 10–20 years, which costs extra when long-term money is cheap. When the ECB raised short rates in 2022–23 the gap closed: briefly, Dutch mortgages were cheaper than the euro-area average."});
    lines(c3,{W:520,H:260,m:{r:60},zero:true,ref:0,yFmt:v=>(v>0?"+":"")+v.toFixed(1),tipFmt:v=>(v>0?"+":"")+v.toFixed(2)+" pt",
      series:[{name:"NL minus euro area",pts:spread,color:COL.buy,width:1.75,label:(nowS[1]>0?"+":"")+nowS[1].toFixed(2)}]});
  }
};

/* =========================================================
   85822ENG — new-build vs existing
   ========================================================= */
V2.notes["85822ENG"] = "When rates jumped, the market for new homes froze harder than the market for existing ones. Developers held their prices (the new-build index barely moved in 2023) and sold far fewer homes instead. That matters for the shortage: unsold projects get postponed. Meanwhile the price gap between new and existing homes has shrunk to single digits.";
V2.warnings["85822ENG"] = [
  {level:"warn", text:"The table description says it starts in 2010, but the data only begins in 2015 (CBS's TableInfos period says “2010 1st quarter”)."},
  {level:"warn", text:"Data from 2025 Q3 onward (and the 2025 annual figure) is provisional (“Voorlopig”). This table also lags the monthly table 85773ENG by one quarter."},
  {level:"warn", text:"The new-build “premium” compares average prices, not like-for-like homes. A shift towards smaller apartments in new construction pulls the new-build average down."}
];
V2.charts["85822ENG"] = async (D,host,ctx)=>{
  const dd=Object.keys(D.dimLabels).find(k=>/TypeOfDwelling/i.test(k))||"TypeOfDwelling";
  const keys=Object.keys(D.dimLabels[dd]||{});
  const kNew=keys.find(k=>/new/i.test(label(D,dd,k)))||"A045219", kEx=keys.find(k=>/existing/i.test(label(D,dd,k)))||"A045220";
  const nf=fieldLike(D,/^Number_/)||"Number_4", af=fieldLike(D,/^AveragePurchasePrice/)||"AveragePurchasePrice_7";
  const yr=k=>new Map(seriesOf(D,nf,"Y",r=>r[dd]===k).map(p=>[p[0],p[1]]));
  const nY=yr(kNew), eY=yr(kEx);
  const qN=seriesOf(D,nf,"Q",r=>r[dd]===kNew), qE=seriesOf(D,nf,"Q",r=>r[dd]===kEx);
  if(qN.length && nY.get(2021)){
    const roll=(q)=>q.map((p,i)=>i<3?null:[p[0],d3.sum(q.slice(i-3,i+1),d=>d[1]),p[2]]).filter(Boolean);
    const rN=roll(qN), rE=roll(qE);
    const b=(r)=>{ const p=r.find(p=>Math.abs(p[0]-2021.875)<0.01); return p?p[1]:r[0][1]; };
    const bN=b(rN), bE=b(rE);
    const iN=rN.map(p=>[p[0],p[1]/bN*100,p[2],p[1]]), iE=rE.map(p=>[p[0],p[1]/bE*100,p[2],p[1]]);
    const minN=iN.reduce((a,c)=>c[1]<a[1]?c:a), minE=iE.filter(p=>p[0]>2021).reduce((a,c)=>c[1]<a[1]?c:a);
    const c1=ctx.card(host,{
      headline:`New-build sales fell ${pa(minN[1]-100)} after 2021; sales of existing homes only ${pa(minE[1]-100)}`,
      sub:"Homes sold over the last four quarters, indexed to 2021 = 100.",
      caption:`In 2023 only ${num(nY.get(2023))} new homes changed hands, against ${num(nY.get(2021))} in 2021. Developers kept prices up and sold less instead, and every unsold project is one that may not get built.`});
    lines(c1,{H:280,ref:100,yFmt:v=>Math.round(v),tipFmt:(v,p)=>`${Math.round(v)} (${num(p[3])} homes in 4 quarters)`,
      series:[{name:"Existing homes",pts:iE,color:COL.blue,label:"Existing"},{name:"New-build",pts:iN,color:COL.orange,label:"New-build"}],
      ann:[{x:minN[0],y:minN[1],dx:12,dy:16,text:`${minN[2]}: ${Math.round(minN[1])}`}]});
  }
  // premium per year
  const aN=new Map(seriesOf(D,af,"Y",r=>r[dd]===kNew).map(p=>[p[0],p[1]])), aE=new Map(seriesOf(D,af,"Y",r=>r[dd]===kEx).map(p=>[p[0],p[1]]));
  const items=[...aN.keys()].filter(y=>aE.get(y)).sort().map(y=>({x:y,v:(aN.get(y)/aE.get(y)-1)*100,label:String(y),n:aN.get(y),e:aE.get(y)}));
  if(items.length){
    const top=items.reduce((a,b)=>b.v>a.v?b:a), now=last(items);
    items.forEach(d=>{ d.hi=d===top||d===now; });
    const c2=ctx.card(host,{
      headline:`A new home cost ${pa(top.v)} more than an existing one in ${top.x}; in ${now.x} just ${pa(now.v)} more`,
      sub:"Average price of a new-build home compared with the average existing home, per year.",
      caption:`Existing homes caught up: in ${now.x} the average new-build sold for ${eur(now.n)}, an existing home for ${eur(now.e)}. Part of this is mix: new construction leans more and more towards smaller apartments.`});
    vbars(c2,{items,H:240,fmt:v=>"+"+Math.round(v)+"%",tip:d=>`<b>${d.x}</b><br>New-build: ${eur(d.n)}<br>Existing: ${eur(d.e)}<br>Premium: ${pct(d.v,1)}`,
      xTicks:items.map(d=>d.x),ann:[top,now].map(d=>({x:d.x,y:d.v,text:pct(d.v),dy:-6}))});
  }
};

/* =========================================================
   83625ENG — average price by region
   ========================================================= */
V2.notes["83625ENG"] = "Location still sets the price more than anything else. The most expensive municipality (Blaricum, in the Gooi) is about four times dearer than the cheapest (Kerkrade, in South Limburg). But since the 2013 low, the cheaper provinces have caught up a little: Flevoland's prices grew fastest of all, Zeeland's slowest.";
V2.warnings["83625ENG"] = [
  {level:"warn", text:"Municipality codes follow the boundaries of each year: 728 codes in total, of which only 342 have a 2025 value. Municipalities that merged have no long series, so track over time with provinces or the four parts of the country."},
  {level:"warn", text:"These are averages of actual sales, so a few sales of luxury villas or small flats can move a small municipality's figure a lot. Rozendaal, Schiermonnikoog and Vlieland are tiny and volatile."}
];
V2.charts["83625ENG"] = async (D,host,ctx)=>{
  const gd=G(D), td=T(D), f=fieldLike(D,/^AveragePurchasePrice/)||"AveragePurchasePrice_1";
  const lk=latestKey(D,f,"Y",r=>/^GM/.test(r[gd]));
  const nlV=(D.raw.find(r=>/^NL/.test(r[gd])&&r[td]===lk)||{})[f];
  const gm=D.raw.filter(r=>/^GM/.test(r[gd])&&r[td]===lk&&r[f]!=null).map(r=>({k:r[gd],n:cleanRegion(label(D,gd,r[gd])),v:r[f]}));
  if(gm.length){
    gm.sort((a,b)=>b.v-a.v); const hi=gm[0], lo=last(gm);
    const c1=ctx.card(host,{wide:true,
      headline:`The priciest town costs ${(hi.v/lo.v).toFixed(1)}× the cheapest: ${hi.n} ${eurK(hi.v)}, ${lo.n} ${eurK(lo.v)}`,
      sub:`Average purchase price of an existing home in ${label(D,td,lk)}, one dot per municipality (${gm.length}). Line: Netherlands average.`,
      caption:"Most municipalities sit between €350k and €550k. The long tail to the right is the Gooi and the dunes around Haarlem and The Hague; the big cities are only mid-to-high."});
    const W=860,H=230,m={l:20,r:20,t:30,b:30};
    const svg=c1.svg(W,H), g=d3.select(svg);
    const x=d3.scaleLog().domain([d3.min(gm,d=>d.v)*0.95,d3.max(gm,d=>d.v)*1.03]).range([m.l,W-m.r]);
    const ticks=[250e3,300e3,400e3,500e3,600e3,800e3,1e6].filter(v=>v>=x.domain()[0]&&v<=x.domain()[1]);
    ticks.forEach(v=>{ g.append("line").attr("x1",x(v)).attr("x2",x(v)).attr("y1",m.t).attr("y2",H-m.b).attr("stroke",COL.grid); g.append("text").attr("x",x(v)).attr("y",H-m.b+15).attr("text-anchor","middle").text(eurK(v)); });
    const mid=(H-m.b+m.t)/2;
    const nodes=gm.map(d=>({...d,x:x(d.v),y:mid}));
    const sim=d3.forceSimulation(nodes).force("x",d3.forceX(d=>x(d.v)).strength(1)).force("y",d3.forceY(mid).strength(0.06)).force("c",d3.forceCollide(3.4)).stop();
    for(let i=0;i<220;i++) sim.tick();
    const big=new Set(["GM0363","GM0599","GM0518","GM0344"]);
    if(nlV) { g.append("line").attr("x1",x(nlV)).attr("x2",x(nlV)).attr("y1",m.t-8).attr("y2",H-m.b).attr("stroke",COL.ink).attr("stroke-dasharray","3 3"); mtext(g,x(nlV)+4,m.t-10,`NL average ${eurK(nlV)}`,{cls:"lbl"}); }
    nodes.forEach(d=>g.append("circle").attr("cx",d.x).attr("cy",Math.max(m.t,Math.min(H-m.b-3,d.y))).attr("r",3).attr("fill",big.has(d.k)?COL.orange:COL.blue).attr("opacity",big.has(d.k)?1:0.65)
      .on("mousemove",ev=>c1.showTip(ev,`<b>${esc(d.n)}</b><br>${eur(d.v)}`)).on("mouseleave",()=>c1.hideTip()));
    const lab=(d,dy,anchor)=>{ const nd=nodes.find(n=>n.k===d.k); if(!nd) return; annot(g,{x:nd.x,y:nd.y,tx:nd.x,ty:nd.y+dy,text:d.n,anchor,dot:false}); };
    lab(hi,-26,"end"); lab(lo,40,"start");
    nodes.filter(n=>big.has(n.k)).forEach((n,i)=>annot(g,{x:n.x,y:n.y,tx:n.x,ty:(i%2? H-m.b+2 : m.t+2),text:n.n.replace(/ \(.*\)$/,"").replace("'s-Gravenhage","The Hague"),anchor:"middle",dot:false}));
  }
  // slopegraph provinces 2013 -> latest
  const pv=D.raw.filter(r=>/^PV/.test(r[gd]));
  const y0=pv.some(r=>r[td]==="2013JJ00")?"2013JJ00":null, y1=latestKey(D,f,"Y",r=>/^PV/.test(r[gd]));
  if(y0 && y1){
    const rows=[...new Set(pv.map(r=>r[gd]))].map(k=>{ const a=(pv.find(r=>r[gd]===k&&r[td]===y0)||{})[f], b=(pv.find(r=>r[gd]===k&&r[td]===y1)||{})[f]; return {k,n:cleanRegion(label(D,gd,k)),a,b,g:b/a}; }).filter(d=>d.a&&d.b);
    rows.sort((a,b)=>b.g-a.g);
    const top=rows[0], bot=last(rows);
    const c2=ctx.card(host,{
      headline:`Since the 2013 low, prices in ${top.n} grew ×${top.g.toFixed(2)}; in ${bot.n} ×${bot.g.toFixed(2)}`,
      sub:`Average purchase price per province, ${label(D,td,y0)} vs ${label(D,td,y1)}. Lines sorted by growth; the steepest in orange.`,
      caption:"Every province more than doubled, and the order barely changed: Noord-Holland and Utrecht were the most expensive in 2013 and still are. Flevoland, full of commuter towns near Amsterdam, climbed the most."});
    const W=520,H=380,m={l:130,r:150,t:24,b:16};
    const svg=c2.svg(W,H), g=d3.select(svg);
    const y=d3.scaleLinear().domain([d3.min(rows,d=>d.a)*0.95,d3.max(rows,d=>d.b)*1.02]).range([H-m.b,m.t]);
    mtext(g,m.l,12,label(D,td,y0),{anchor:"middle",weight:600}); mtext(g,W-m.r,12,label(D,td,y1),{anchor:"middle",weight:600});
    g.append("line").attr("x1",m.l).attr("x2",m.l).attr("y1",m.t).attr("y2",H-m.b).attr("stroke",COL.axis);
    g.append("line").attr("x1",W-m.r).attr("x2",W-m.r).attr("y1",m.t).attr("y2",H-m.b).attr("stroke",COL.axis);
    const place=(arr,acc)=>{ const s=[...arr].sort((a,b)=>y(acc(a))-y(acc(b))); const ys=s.map(d=>y(acc(d))+4);
      for(let i=1;i<ys.length;i++) ys[i]=Math.max(ys[i],ys[i-1]+12);
      ys[ys.length-1]=Math.min(ys[ys.length-1],H-m.b+4); for(let i=ys.length-2;i>=0;i--) ys[i]=Math.min(ys[i],ys[i+1]-12);
      return new Map(s.map((d,i)=>[d.k,ys[i]])); };
    const L=place(rows,d=>d.a), R=place(rows,d=>d.b);
    rows.forEach((d,i)=>{ const hot=i<2, cold=i===rows.length-1; const col=hot?COL.orange:cold?COL.blue:COL.ctx;
      const gg=g.append("g");
      gg.append("line").attr("x1",m.l).attr("x2",W-m.r).attr("y1",y(d.a)).attr("y2",y(d.b)).attr("stroke",col).attr("stroke-width",hot||cold?2:1.2);
      gg.append("circle").attr("cx",m.l).attr("cy",y(d.a)).attr("r",2.5).attr("fill",col); gg.append("circle").attr("cx",W-m.r).attr("cy",y(d.b)).attr("r",2.5).attr("fill",col);
      gg.append("line").attr("x1",m.l-2).attr("x2",m.l-5).attr("y1",y(d.a)).attr("y2",L.get(d.k)-4).attr("stroke",COL.axis);
      gg.append("text").attr("x",m.l-6).attr("y",L.get(d.k)).attr("text-anchor","end").text(`${d.n} ${eurK(d.a)}`);
      gg.append("text").attr("x",W-m.r+6).attr("y",R.get(d.k)).attr("class",hot||cold?"lbl":null).text(`${eurK(d.b)} ${d.n} ×${d.g.toFixed(2)}`);
      gg.on("mousemove",ev=>c2.showTip(ev,`<b>${esc(d.n)}</b><br>${label(D,td,y0)}: ${eur(d.a)}<br>${label(D,td,y1)}: ${eur(d.b)}<br>×${d.g.toFixed(2)}`)).on("mouseleave",()=>c2.hideTip()); });
  }
};

/* =========================================================
   85792ENG — regional price index, quarterly
   ========================================================= */
V2.notes["85792ENG"] = "This is the “wave” in numbers. From 2013 to 2020 the big cities led: Amsterdam's prices more than doubled. Since 2020 the order has flipped. The cities have grown least and the north and east of the country most. Part of this is buyers priced out of the Randstad moving outward, and part is that the cities had simply run out of room to rise.";
V2.warnings["85792ENG"] = [
  {level:"warn", text:"The Dutch label “Nederland” appears for NL01 even in this English table, and the four cities carry “(municipality)” in their names. Labels are cleaned in the charts."},
  {level:"warn", text:"An index shows change, not level: Groningen rising fastest doesn't mean it is expensive. Combine with table 83625 for price levels."}
];
V2.charts["85792ENG"] = async (D,host,ctx)=>{
  const gd=G(D), td=T(D), f=fieldLike(D,/^PriceIndexPurchasePrices/)||"PriceIndexPurchasePrices_1";
  const nm=k=>k==="GM0344"?"Utrecht city":cleanRegion(label(D,gd,k)).replace(/^'s-Gravenhage \(The Hague\)$/,"The Hague").replace(/^Nederland$/,"Netherlands").replace(/^Utrecht \(municipality\)$/,"Utrecht (city)").replace(/ \(municipality\)$/,"");
  const regs=[...new Set(D.raw.map(r=>r[gd]))].filter(k=>/^(PV|GM)/.test(k));
  const lq=latestKey(D,f,"Q");
  const v=(k,p)=>(D.raw.find(r=>r[gd]===k&&r[td]===p)||{})[f];
  const P13="2013JJ00", P20="2020JJ00";
  const rows=regs.map(k=>{ const a=v(k,P13), b=v(k,P20), c=v(k,lq); return {k,label:nm(k).replace(/ city$/,"")+(/^GM/.test(k)?" (city)":""),a:a&&b?(b/a-1)*100:null,b:b&&c?(c/b-1)*100:null,hi:/^GM/.test(k)}; }).filter(d=>d.a!=null&&d.b!=null).sort((x,y)=>y.b-x.b);
  if(rows.length){
    const ams=rows.find(d=>d.k==="GM0363"), top=rows[0];
    const c1=ctx.card(host,{
      headline: ams? `Amsterdam led the boom (${pct(ams.a)} in 2013–2020), but since 2020 it grew least: ${pct(ams.b)} vs ${pct(top.b)} in ${top.label}` : `Since 2020, prices rose most in ${top.label}: ${pct(top.b)}`,
      sub:`Change in the price index per region: grey = 2013 to 2020 (yearly averages), blue = 2020 to ${label(D,td,lq)}. Sorted by the recent change.`,
      caption:"The four big cities (shaded) sit at the bottom of the recent ranking after topping the earlier one. The price wave has rolled outward from the Randstad to the rest of the country."});
    dumbbell(c1,{rows,aName:"2013→2020",bName:`2020→${label(D,td,lq)}`,fmt:v=>pct(v),m:{l:150,r:52}});
  }
  // small multiples
  const picks=[...regs.filter(k=>/^PV/.test(k)),...["GM0363","GM0599","GM0518","GM0344"].filter(k=>regs.includes(k))];
  const nlK=[...new Set(D.raw.map(r=>r[gd]))].find(k=>/^NL/.test(k));
  const sr=k=>seriesOf(D,f,"Q",r=>r[gd]===k).filter(p=>p[0]>=2013);
  const nlS=nlK?sr(nlK):[];
  const dips=picks.map(k=>{ const s=sr(k); const pk=s.filter(p=>p[0]>2021&&p[0]<2023.5).reduce((a,b)=>b[1]>a[1]?b:a,[0,-1]); const tr=s.filter(p=>p[0]>pk[0]&&p[0]<2024.5).reduce((a,b)=>b[1]<a[1]?b:a,pk); return {k,s,dip:(tr[1]/pk[1]-1)*100,now:last(s)}; });
  if(dips.length){
    const deep=dips.reduce((a,b)=>b.dip<a.dip?b:a), shallow=dips.reduce((a,b)=>b.dip>a.dip?b:a);
    const c2=ctx.card(host,{wide:true,
      headline:`The 2022–23 dip was deepest in ${nm(deep.k)} (${pct(deep.dip,1)}) and smallest in ${nm(shallow.k)} (${pct(shallow.dip,1)})`,
      sub:`Price index per province and big city, quarterly since 2013 (2020 = 100). Grey: the Netherlands. The number is the fall from the 2022 peak to the 2023 low.`,
      caption:"Everywhere the shape is the same: a steep climb, a short dip, a new climb. The expensive areas fell furthest; the cheaper north and Limburg barely dipped."});
    const cols=4, rowsN=Math.ceil(dips.length/cols), W=860, cw=W/cols, chH=92, H=rowsN*chH+6;
    const svg=c2.svg(W,H), g=d3.select(svg);
    const allY=dips.flatMap(d=>d.s.map(p=>p[1])).concat(nlS.map(p=>p[1]));
    const y0=d3.min(allY), y1=d3.max(allY);
    dips.forEach((d,i)=>{
      const ox=(i%cols)*cw, oy=Math.floor(i/cols)*chH, pm={l:30,r:40,t:16,b:14};
      const x=d3.scaleLinear().domain([2013,d3.max(d.s,p=>p[0])]).range([ox+pm.l,ox+cw-pm.r]);
      const y=d3.scaleLinear().domain([y0,y1]).nice(3).range([oy+chH-pm.b,oy+pm.t]);
      const gg=g.append("g");
      y.ticks(3).forEach(t=>{ gg.append("line").attr("x1",x.range()[0]).attr("x2",x.range()[1]).attr("y1",y(t)).attr("y2",y(t)).attr("stroke",COL.grid); if(i%cols===0) gg.append("text").attr("x",ox+pm.l-4).attr("y",y(t)+3).attr("text-anchor","end").style("font-size","9px").text(t); });
      [2013,2020,2026].forEach(t=>{ if(t<=x.domain()[1]+0.9 && Math.floor(i/cols)===rowsN-1) gg.append("text").attr("x",x(Math.min(t,x.domain()[1]))).attr("y",oy+chH-2).attr("text-anchor","middle").style("font-size","9px").text(t); });
      const ln=d3.line().x(p=>x(p[0])).y(p=>y(p[1]));
      gg.append("path").attr("d",ln(nlS)).attr("fill","none").attr("stroke",COL.ctx).attr("stroke-width",1.25);
      const isCity=/^GM/.test(d.k);
      gg.append("path").attr("d",ln(d.s)).attr("fill","none").attr("stroke",isCity?COL.orange:COL.blue).attr("stroke-width",1.75);
      gg.append("text").attr("x",ox+pm.l).attr("y",oy+10).attr("class","lbl").attr("font-weight",600).text(nm(d.k));
      gg.append("text").attr("x",ox+cw-pm.r+3).attr("y",y(d.now[1])+3).style("font-size","10px").text(Math.round(d.now[1]));
      gg.append("text").attr("x",ox+cw-pm.r).attr("y",oy+10).attr("text-anchor","end").style("font-size","10px").style("fill",d===deep?COL.rent:COL.muted).text(`dip ${pct(d.dip,1)}`);
      gg.append("rect").attr("x",ox).attr("y",oy).attr("width",cw).attr("height",chH).attr("fill","transparent")
        .on("mousemove",ev=>c2.showTip(ev,`<b>${esc(nm(d.k))}</b><br>Index ${label(D,td,lq)}: ${d.now[1]}<br>2022–23 dip: ${pct(d.dip,1)}`)).on("mouseleave",()=>c2.hideTip());
    });
  }
};

/* =========================================================
   83131ENG — CPI
   ========================================================= */
V2.notes["83131ENG"] = "The CPI is here to translate house prices into real terms. Since 1996, everyday prices have roughly doubled, while house prices rose more than fourfold. The 2022 energy shock (10% inflation) shows up as one huge bar, and it is also why the ECB raised rates, which in turn caused the 2023 house-price dip.";
V2.warnings["83131ENG"] = [
  {level:"bad", text:"Stale series: this table is discontinued and stops at December 2025, while house prices run to October 2026. Any real-price calculation that uses it alone ends ten months early. The v2 charts splice in the successor table 86141ENG (CPI 2025=100), rescaled to 2015=100 (factor ≈ 1.3456 on the 2025 overlap)."},
  {level:"warn", text:"Mixed bases on this page: CPI is 2015=100, the CBS house-price indices are 2020=100 and Eurostat's index is 2015=100. Don't put them on one axis without rebasing (the v2 charts rebase to 1996 = 100)."},
  {level:"warn", text:"The successor table gives 2025 inflation as 3.2%, this one 3.3%. That small method difference is within rounding."}
];
V2.charts["83131ENG"] = async (D,host,ctx)=>{
  const cpi=await cpiMonthly(ctx);
  const yo=seriesOf(D,"YearOnYearChangeCPI_5","Y");
  const items=yo.map(p=>({x:p[0],v:p[1],label:String(p[0])}));
  if(cpi.spliced && cpi.newYoY.size){ const lk=d3.max([...cpi.newYoY.keys()]); const ly=Math.floor(lk/12); if(!items.find(d=>d.x===ly)) items.push({x:ly,v:cpi.newYoY.get(lk),label:`${mlab(lk)} (12-month change, successor table)`,color:COL.ctx}); }
  if(items.length){
    const top=items.reduce((a,b)=>b.v>a.v?b:a); top.hi=true;
    const c1=ctx.card(host,{
      headline:`Inflation hit ${pct(top.v,1)} in ${top.x}, the highest since this series began in 1996`,
      sub:"Consumer prices, change compared with the year before. Grey last bar: latest 12-month rate from the successor table.",
      caption:"High inflation made the ECB raise rates from July 2022. Mortgage rates followed within months, and that is what briefly pushed house prices down in 2023."});
    vbars(c1,{items,H:240,fmt:v=>v+"%",tip:d=>`<b>${esc(d.label)}</b><br>${pct(d.v,1)}`,xTicks:items.map(d=>d.x).filter(y=>y%5===0),ann:[{x:top.x,y:top.v,text:pct(top.v,1),dy:-6}]});
  }
  // houses vs everything else, 1996=100
  const H=await ctx.need("85773ENG");
  const hp=seriesOf(H,"PriceIndexSellingPrices_1","M");
  const k0=mk(1996+0.5/12);
  const c0=cpi.m.get(k0), h0=(hp.find(p=>mk(p[0])===k0)||[])[1];
  if(c0 && h0){
    const sc=[...cpi.m.entries()].sort((a,b)=>a[0]-b[0]).map(([k,v])=>[k/12+1/24,v/c0*100,mlab(k)]);
    const sh=hp.filter(p=>mk(p[0])>=k0).map(p=>[p[0],p[1]/h0*100,p[2]]);
    const c2=ctx.card(host,{
      headline:`Since 1996, everyday prices rose ×${(last(sc)[1]/100).toFixed(1)}; house prices ×${(last(sh)[1]/100).toFixed(1)}`,
      sub:"Consumer price index and the house price index for existing homes, both rebased to January 1996 = 100, monthly.",
      caption:"The gap between the two lines is the real rise in house prices. It widened in the late 1990s, closed partly after 2008, and has widened again since 2014."});
    lines(c2,{H:290,yFmt:v=>Math.round(v),ref:100,
      series:[{name:"House prices",pts:sh,color:COL.buy,label:`Houses ${Math.round(last(sh)[1])}`},{name:"Consumer prices",pts:sc,color:COL.ctx,label:`CPI ${Math.round(last(sc)[1])}`}]});
  }
};

/* =========================================================
   83932NED — household income, national  → years of income
   ========================================================= */
V2.notes["83932NED"] = "Put the price of the average home next to the income of a typical (median) household and you get the clearest measure of the crisis. In 2013 a home cost under seven years of income. By 2022 it was over ten. Big wage and benefit increases in 2023–24 (to compensate for inflation) pulled the ratio down a little, but rising prices have pushed it back up since. For young households (main earner 25–35) it is worse still.";
V2.warnings["83932NED"] = [
  {level:"bad", text:"Average income is distorted: it jumps +12.5% in 2023 (median +7.2%) and +5% in 2014 (median +2.5%). Both years match changes in the tax on dividends paid by owner-managed companies (box 2), which made a few high earners take out large one-off dividends. Use the median for affordability, not the average shown in v1."},
  {level:"warn", text:"2025 is provisional. Income is disposable household income per year (after tax and benefits); price is the average sale of an existing home. Households that rent are included, so this is a ratio for the whole population, not for buyers only."},
  {level:"warn", text:"The 25–35 series is not part of the page's filter. The v2 chart fetches it separately from the same table (household type A025342, main earner 25 to 35)."}
];
V2.charts["83932NED"] = async (D,host,ctx)=>{
  const medF=fieldLike(D,/^MediaanInkomen/)||"MediaanInkomen_5", avgF=fieldLike(D,/^GemiddeldInkomen/)||"GemiddeldInkomen_4";
  const med=new Map(seriesOf(D,medF,"Y").map(p=>[p[0],p[1]])), mean=new Map(seriesOf(D,avgF,"Y").map(p=>[p[0],p[1]]));
  const P=await ctx.need("85773ENG");
  const price=new Map(seriesOf(P,"AveragePurchasePrice_7","Y").map(p=>[p[0],p[1]]));
  const young=await youngIncome();
  const yrs=[...med.keys()].filter(y=>price.get(y)).sort();
  const ratio=yrs.map(y=>[y,price.get(y)/(med.get(y)*1000),String(y)]);
  const ratioY=yrs.filter(y=>young.get(y)).map(y=>[y,price.get(y)/(young.get(y)*1000),String(y)]);
  if(ratio.length){
    const lo=ratio.reduce((a,b)=>b[1]<a[1]?b:a), pk=ratio.reduce((a,b)=>b[1]>a[1]?b:a), now=last(ratio);
    const c1=ctx.card(host,{wide:true,
      headline:`The average home costs ${now[1].toFixed(1)} years of a typical household's income, up from ${lo[1].toFixed(1)} in ${lo[0]}`,
      sub:"Average purchase price of an existing home divided by the median disposable income of all private households, per year." + (ratioY.length?" Orange: households whose main earner is 25–35 (typical first-time buyers).":""),
      caption:`Three extra years of income in just over a decade. The ratio peaked at ${pk[1].toFixed(1)} in ${pk[0]}, dipped when incomes caught up with inflation in 2023, and is climbing again. ${now[0]} income is provisional.`});
    const yd=[Math.floor(d3.min(ratio.concat(ratioY),p=>p[1]))-0.5, Math.ceil(d3.max(ratio.concat(ratioY),p=>p[1]))+0.5];
    lines(c1,{W:860,H:300,m:{r:140},yDomain:yd,yFmt:v=>v.toFixed(0)+" yrs",tipFmt:v=>v.toFixed(1)+" years",xTicks:yrs.filter(y=>y%2===1),
      series:[{name:"All households",pts:ratio,color:COL.buy,width:2.5,label:`All households ${now[1].toFixed(1)}`},
              ...(ratioY.length?[{name:"Main earner 25–35",pts:ratioY,color:COL.orange,width:2,label:`Age 25–35 ${last(ratioY)[1].toFixed(1)}`}]:[])],
      ann:[{x:lo[0],y:lo[1],dy:28,text:`${lo[0]}: ${lo[1].toFixed(1)} years`,anchor:"middle"},{x:pk[0],y:pk[1],dy:-22,dx:-8,text:`${pk[0]} peak: ${pk[1].toFixed(1)}`,anchor:"end"}]});
  }
  // real income vs real price, 2011=100
  const cpi=await cpiMonthly(ctx);
  const y0=yrs[0];
  if(y0 && cpi.yearly.get(y0)){
    const ry=yrs.filter(y=>cpi.yearly.get(y));
    const ri=ry.map(y=>[y,(med.get(y)/cpi.yearly.get(y))/(med.get(y0)/cpi.yearly.get(y0))*100,String(y)]);
    const rp=ry.map(y=>[y,(price.get(y)/cpi.yearly.get(y))/(price.get(y0)/cpi.yearly.get(y0))*100,String(y)]);
    const c2=ctx.card(host,{
      headline:`After inflation, incomes rose ${pa(last(ri)[1]-100)} since ${y0}; house prices ${pa(last(rp)[1]-100)}`,
      sub:`Median household income and average house price, both corrected for consumer prices and indexed to ${y0} = 100.`,
      caption:"Real incomes went nowhere for most of the 2010s and only started rising in 2023. Real house prices fell until 2013 and then took off."});
    lines(c2,{H:280,ref:100,yFmt:v=>Math.round(v),xTicks:ry.filter(y=>y%2===1),
      series:[{name:"House price",pts:rp,color:COL.buy,label:`Price ${Math.round(last(rp)[1])}`},{name:"Income",pts:ri,color:COL.green,label:`Income ${Math.round(last(ri)[1])}`}]});
  }
  // mean vs median growth
  const gy=[...med.keys()].sort().slice(1).filter(y=>mean.get(y-1)&&med.get(y-1)).map(y=>({x:y,mean:(mean.get(y)/mean.get(y-1)-1)*100,med:(med.get(y)/med.get(y-1)-1)*100}));
  if(gy.length){
    const odd=gy.reduce((a,b)=>(b.mean-b.med)>(a.mean-a.med)?b:a);
    const c3=ctx.card(host,{
      headline:`In ${odd.x} average income jumped ${pa(odd.mean,1)}; the median only ${pa(odd.med,1)}`,
      sub:"Growth in disposable household income compared with the year before: average (orange) vs median (blue).",
      caption:"When a small group takes out unusually large dividends, the average jumps and the typical household sees nothing of it. That is why the affordability charts above use the median."});
    const W=520,Hh=240,m={l:40,r:12,t:14,b:26}; const svg=c3.svg(W,Hh), g=d3.select(svg);
    const x=d3.scaleBand().domain(gy.map(d=>d.x)).range([m.l,W-m.r]).padding(0.2), xi=d3.scaleBand().domain(["med","mean"]).range([0,x.bandwidth()]).padding(0.08);
    const y=d3.scaleLinear().domain([Math.min(0,d3.min(gy,d=>Math.min(d.mean,d.med))),d3.max(gy,d=>Math.max(d.mean,d.med))]).nice().range([Hh-m.b,m.t]);
    yGrid(g,y,m.l,W-m.r,y.ticks(5),v=>v+"%"); g.append("line").attr("x1",m.l).attr("x2",W-m.r).attr("y1",y(0)).attr("y2",y(0)).attr("stroke",COL.axis);
    gy.forEach(d=>{ ["med","mean"].forEach(s=>g.append("rect").attr("x",x(d.x)+xi(s)).attr("width",xi.bandwidth()).attr("y",y(Math.max(0,d[s]))).attr("height",Math.max(1,Math.abs(y(d[s])-y(0)))).attr("fill",s==="mean"?COL.orange:COL.blue)
        .on("mousemove",ev=>c3.showTip(ev,`<b>${d.x}</b><br>Average: ${pct(d.mean,1)}<br>Median: ${pct(d.med,1)}`)).on("mouseleave",()=>c3.hideTip()));
      if(d.x%2===1) g.append("text").attr("x",x(d.x)+x.bandwidth()/2).attr("y",Hh-m.b+15).attr("text-anchor","middle").text(d.x); });
    mtext(g,m.l+6,m.t+4,"■ average",{fill:COL.orange}); mtext(g,m.l+72,m.t+4,"■ median",{fill:COL.blue});
  }
};

/* =========================================================
   86380NED — household income by region → regional price-to-income
   ========================================================= */
V2.notes["86380NED"] = "Combining the regional incomes with the regional prices (table 83625) gives a price-to-income map. Everywhere a home costs two to three more years of income than in 2013. Among municipalities the spread is huge: in Amsterdam or Blaricum a home costs 15–17 years of the local median income, in Terneuzen or Urk about 6. Income alone barely predicts the burden: rich and poor towns appear at both ends.";
V2.warnings["86380NED"] = [
  {level:"bad", text:"v1 chart “Lowest median income, municipalities” claims these are “the places where a home costs the most years of income”. The data doesn't support that: the 12 lowest-income places include Kerkrade (6.7 years) and Heerlen (7.3), below the national 9.7, and across all municipalities the correlation between income and years-of-income is about 0.1. The list is mostly student cities (Wageningen, Groningen, Maastricht, Delft, Nijmegen, Leiden), because the filter includes student households."},
  {level:"warn", text:"The filter uses “private households including students” (Populatie 1050010). For a price-to-income ratio, “excluding students” (3000870) is the better denominator in student cities, where it is markedly higher. Students rarely buy homes."},
  {level:"warn", text:"Region codes follow 2026 boundaries; the price table follows each year's boundaries. For 2024–2025 all 342 municipalities match. For older years about 20 merged municipalities have no price."},
  {level:"warn", text:"2025 is provisional, and Rozendaal, Schiermonnikoog and Vlieland have no 2025 income (too few households)."}
];
V2.charts["86380NED"] = async (D,host,ctx)=>{
  const gd=G(D), td=T(D), f=fieldLike(D,/^MediaanBesteedbaarInkomen/)||"MediaanBesteedbaarInkomen_6";
  const P=await ctx.need("83625ENG"); const pg=G(P), pt=T(P), pf=fieldLike(P,/^AveragePurchasePrice/)||"AveragePurchasePrice_1";
  const price=new Map(); P.raw.forEach(r=>{ if(r[pf]!=null) price.set(r[pg]+"|"+r[pt],r[pf]); });
  const inc=new Map(); D.raw.forEach(r=>{ if(r[f]!=null) inc.set(r[gd]+"|"+r[td],r[f]); });
  const ratio=(k,p)=>{ const a=price.get(k+"|"+p), b=inc.get(k+"|"+p); return a&&b? a/(b*1000) : null; };
  const lk=[...new Set(D.raw.filter(r=>r[f]!=null).map(r=>r[td]))].sort().filter(p=>[...price.keys()].some(k=>k.endsWith("|"+p))).pop();
  const nm=k=>cleanRegion(label(D,gd,k)).replace(/ \(gemeente\)$/,"").replace(/^Nederland$/,"Netherlands").replace(/^'s-Gravenhage$/,"The Hague");
  // 1. provinces dumbbell 2013 vs latest
  const p0="2013JJ00";
  const regs=[...new Set(D.raw.map(r=>r[gd]))];
  const pv=regs.filter(k=>/^(PV|NL)/.test(k)).map(k=>({k,label:nm(k),a:ratio(k,p0),b:ratio(k,lk),hi:/^NL/.test(k)})).filter(d=>d.a&&d.b).sort((x,y)=>y.b-x.b);
  if(pv.length && lk){
    const nl=pv.find(d=>d.hi), top=pv.find(d=>!d.hi);
    const c1=ctx.card(host,{
      headline:`In ${top.label} a home now costs ${top.b.toFixed(1)} years of income; nationally ${nl?nl.b.toFixed(1):"–"}, up from ${nl?nl.a.toFixed(1):"–"} in 2013`,
      sub:`Average house price ÷ median disposable household income, per province: ${label(D,td,p0)} (grey) vs ${label(D,td,lk)} (blue).`,
      caption:"Every province got about 2½–3 years of income further from a home. Even the cheapest province today (Zeeland) is above where the most expensive (Noord-Holland) stood in 2013."});
    dumbbell(c1,{rows:pv,aName:label(D,td,p0),bName:label(D,td,lk),fmt:v=>v==null?"–":v.toFixed(1)+" yrs",domain:[4,d3.max(pv,d=>d.b)+0.5],m:{l:120,r:60},
      tip:r=>`<b>${esc(r.label)}</b><br>${label(D,td,p0)}: ${r.a.toFixed(1)} years<br>${label(D,td,lk)}: ${r.b.toFixed(1)} years`});
  }
  // 2. municipalities scatter
  const gm=regs.filter(k=>/^GM/.test(k)).map(k=>({k,n:nm(k),i:inc.get(k+"|"+lk),p:price.get(k+"|"+lk)})).filter(d=>d.i&&d.p).map(d=>({...d,r:d.p/(d.i*1000)}));
  if(gm.length>20){
    const sorted=[...gm].sort((a,b)=>b.r-a.r), hi=sorted[0], lo=last(sorted);
    const ams=gm.find(d=>d.k==="GM0363");
    const c2=ctx.card(host,{wide:true,
      headline:`${ams?`In Amsterdam a home costs ${ams.r.toFixed(0)} years of the local median income`:`In ${hi.n} a home costs ${hi.r.toFixed(0)} years of income`}; in ${lo.n} about ${lo.r.toFixed(0)}`,
      sub:`One dot per municipality, ${label(D,td,lk)}: median disposable household income (across) vs average house price (up). Diagonal lines mark 6, 9, 12 and 15 years of income.`,
      caption:"Dots above the 12-year line are where local earners are most priced out. They are a mix of wealthy commuter villages and student or big cities, where many small, low-income households live next to expensive homes."});
    const W=860,H=380,m={l:56,r:30,t:14,b:36}; const svg=c2.svg(W,H), g=d3.select(svg);
    const x=d3.scaleLinear().domain(d3.extent(gm,d=>d.i)).nice().range([m.l,W-m.r]);
    const y=d3.scaleLog().domain([d3.min(gm,d=>d.p)*0.95,d3.max(gm,d=>d.p)*1.05]).range([H-m.b,m.t]);
    [250e3,300e3,400e3,500e3,600e3,800e3,1e6].filter(v=>v>=y.domain()[0]&&v<=y.domain()[1]).forEach(v=>{ g.append("line").attr("x1",m.l).attr("x2",W-m.r).attr("y1",y(v)).attr("y2",y(v)).attr("stroke",COL.grid); g.append("text").attr("x",m.l-6).attr("y",y(v)+4).attr("text-anchor","end").text(eurK(v)); });
    xAxis(g,x,H-m.b,x.ticks(8),v=>"€"+v+"k");
    mtext(g,(m.l+W-m.r)/2,H-4,"Median disposable household income (× €1,000 per year)",{anchor:"middle",cls:"axt"});
    [6,9,12,15].forEach(yrs=>{ const [a,b]=x.domain(); const pts=d3.range(a,b+0.01,(b-a)/40).map(v=>[v,v*1000*yrs]).filter(p=>p[1]>=y.domain()[0]&&p[1]<=y.domain()[1]);
      if(pts.length<2) return; g.append("path").attr("d",d3.line().x(p=>x(p[0])).y(p=>y(p[1]))(pts)).attr("fill","none").attr("stroke",COL.axis).attr("stroke-dasharray","3 4");
      const e=last(pts); mtext(g,x(e[0])-2,y(e[1])-4,yrs+" yrs",{anchor:"end",fill:COL.muted,size:10}); });
    const big=new Set(["GM0363","GM0599","GM0518","GM0344"]);
    gm.forEach(d=>g.append("circle").attr("cx",x(d.i)).attr("cy",y(d.p)).attr("r",big.has(d.k)?4.5:3).attr("fill",d.r>=12?COL.orange:COL.blue).attr("opacity",big.has(d.k)?1:0.55).attr("stroke",big.has(d.k)?COL.ink:null)
      .on("mousemove",ev=>c2.showTip(ev,`<b>${esc(d.n)}</b><br>Avg price: ${eur(d.p)}<br>Median income: €${num(d.i*1000)}<br><b>${d.r.toFixed(1)} years</b> of income`)).on("mouseleave",()=>c2.hideTip()));
    const labelSet=[...sorted.slice(0,3),...sorted.slice(-2),...gm.filter(d=>big.has(d.k))];
    const seen=new Set();
    labelSet.forEach(d=>{ if(seen.has(d.k)) return; seen.add(d.k); const right=x(d.i)<W*0.75; mtext(g,x(d.i)+(right?7:-7),y(d.p)+4,`${d.n} ${d.r.toFixed(1)}`,{anchor:right?"start":"end",cls:"lbl"}); });
  }
};

/* =========================================================
   EUROSTAT_HPI — NL vs Europe
   ========================================================= */
V2.notes["EUROSTAT_HPI"] = "On Eurostat's default base (2015 = 100) the Netherlands tops the chart: prices more than doubled. But 2015 was close to the bottom of the long Dutch slump, which flatters the growth. Measured from each country's pre-2008 peak, the Netherlands is in the pack with Germany and Sweden; Ireland and Spain, whose bubbles burst hardest, are only now passing their old highs. The Dutch market also bounced back from the 2022–23 dip faster than its neighbours.";
V2.warnings["EUROSTAT_HPI"] = [
  {level:"warn", text:"The base year changes the ranking. On 2015=100 the Netherlands ranks first; measured from each country's 2005–2009 peak it does not. The v1 bar chart (“growth since 2015”) shows only the first view."},
  {level:"warn", text:"These are nominal indices (not corrected for inflation) and include new and existing homes. Spain's series starts in 2005 Q4. The latest quarter is provisional (flag “p”) for several countries."},
  {level:"warn", text:"The Eurostat NL index uses 2015=100, CBS uses 2020=100. They agree: CBS's 155/69.5 ≈ 2.23 matches Eurostat's 222.6."}
];
V2.charts["EUROSTAT_HPI"] = async (D,host,ctx)=>{
  const E=D.euro; if(!E) throw new Error("No Eurostat data");
  const ps=g=>euroPts(E,g);
  const rows=E.geos.map(g=>{ const s=ps(g); if(!s.length) return null; const nw=last(s);
    const pre=s.filter(p=>p[0]<2010); const pk=pre.length? pre.reduce((a,b)=>b[1]>a[1]?b:a) : null;
    const v15=d3.mean(s.filter(p=>Math.floor(p[0])===2015),p=>p[1]);
    return {g,label:E.labels[g]||g,a:pk?(nw[1]/pk[1]-1)*100:null,b:v15?(nw[1]/v15-1)*100:null,pk,nw,hi:g==="NL",s}; }).filter(Boolean);
  const nl=rows.find(r=>r.g==="NL");
  if(rows.length && nl){
    const srt=[...rows].sort((x,y)=>y.b-x.b); const rk15=srt.indexOf(nl)+1; const rkPk=[...rows].filter(r=>r.a!=null).sort((x,y)=>y.a-x.a).indexOf(nl)+1;
    const c1=ctx.card(host,{
      headline:`Since 2015 Dutch prices rose ${pa(nl.b)}, #${rk15} of ${rows.length}; measured from the pre-2008 peak, ${pa(nl.a)}, #${rkPk}`,
      sub:`Change in the house price index up to ${last(nl.s)[2]}: grey = from each country's highest quarter in 2005–2009, blue = from the 2015 average.`,
      caption:"Where you start counting changes the story. The Dutch slump lasted until 2013, so 2015 is a low starting point. Spain and Ireland lost so much after 2008 that they are only now back near their old peaks."});
    dumbbell(c1,{rows:srt,aName:"From 2005–09 peak",bName:"From 2015",fmt:v=>v==null?"–":pct(v),m:{l:110,r:52},
      tip:r=>`<b>${esc(r.label)}</b><br>From peak (${r.pk?r.pk[2]:"–"}): ${pct(r.a)}<br>From 2015: ${pct(r.b)}`});
    // drop and rebound
    const dr=rows.map(r=>{ const w=r.s.filter(p=>p[0]>=2021&&p[0]<2024); if(!w.length) return null; const pk=w.reduce((a,b)=>b[1]>a[1]?b:a); const after=r.s.filter(p=>p[0]>pk[0]); const tr=after.length? after.filter(p=>p[0]<2025).reduce((a,b)=>b[1]<a[1]?b:a,pk) : pk;
      return {...r,drop:(tr[1]/pk[1]-1)*100,reb:(r.nw[1]/tr[1]-1)*100,pkL:pk[2],trL:tr[2]}; }).filter(Boolean).sort((a,b)=>a.drop-b.drop);
    if(dr.length){
      const nld=dr.find(d=>d.g==="NL"), deep=dr[0];
      const c2=ctx.card(host,{
        headline:`${deep.label} fell ${pa(deep.drop,1)} after 2022; the Netherlands ${pa(nld.drop,1)}, then rebounded ${pa(nld.reb)}`,
        sub:"Fall from the 2021–23 peak to the following low (left) and the rise from that low to the latest quarter (right), nominal.",
        caption:"Every country with a rate-sensitive market dipped when the ECB raised rates. The Dutch dip was middle-of-the-pack, but its rebound is among the strongest. The shortage put a floor under prices."});
      const W=520,H=40+dr.length*22,m={l:110,r:20,t:24,b:10}; const svg=c2.svg(W,H), g=d3.select(svg);
      const x=d3.scaleLinear().domain([Math.min(-20,d3.min(dr,d=>d.drop)),Math.max(30,d3.max(dr,d=>d.reb))]).nice().range([m.l,W-m.r]);
      x.ticks(6).forEach(v=>{ g.append("line").attr("x1",x(v)).attr("x2",x(v)).attr("y1",m.t-4).attr("y2",H-m.b).attr("stroke",v===0?COL.axis:COL.grid); g.append("text").attr("x",x(v)).attr("y",m.t-8).attr("text-anchor","middle").text(pct(v)); });
      dr.forEach((d,i)=>{ const yy=m.t+i*22, gg=g.append("g");
        gg.append("rect").attr("x",0).attr("y",yy).attr("width",W).attr("height",22).attr("fill",d.g==="NL"?"#f4efe4":"transparent");
        gg.append("text").attr("x",m.l-8).attr("y",yy+15).attr("text-anchor","end").attr("class","lbl").attr("font-weight",d.g==="NL"?600:null).text(d.label);
        gg.append("rect").attr("x",x(d.drop)).attr("y",yy+5).attr("width",Math.max(1,x(0)-x(d.drop))).attr("height",12).attr("fill",COL.blue);
        gg.append("rect").attr("x",x(0)).attr("y",yy+5).attr("width",Math.max(1,x(d.reb)-x(0))).attr("height",12).attr("fill",COL.orange);
        gg.append("text").attr("x",x(d.reb)+4).attr("y",yy+15).style("font-size","10px").text(pct(d.reb));
        if(d.drop<-0.5) gg.append("text").attr("x",x(d.drop)-4).attr("y",yy+15).attr("text-anchor","end").style("font-size","10px").text(pct(d.drop,1));
        gg.on("mousemove",ev=>c2.showTip(ev,`<b>${esc(d.label)}</b><br>Peak ${d.pkL} → low ${d.trL}: ${pct(d.drop,1)}<br>Low → ${d.nw[2]}: ${pct(d.reb,1)}`)).on("mouseleave",()=>c2.hideTip()); });
    }
  }
};

/* =========================================================
   MANUAL — Kadaster: who buys
   ========================================================= */
const KAD="Who buys homes: first-time buyers and investors (Kadaster)";
V2.notes[KAD] = "The Kadaster figures can be checked against CBS's monthly sales count (table 85773). The Q4 2025 “record” checks out exactly: CBS counts 67,227 sales of existing owner-occupied homes, the most in any quarter since 1995. The 2026 Q2 figure does not: CBS counts about 59,000. The jump in sales after mid-2024 coincides with the Affordable Rent Act (1 July 2024), when private landlords started selling rental homes to owner-occupiers. It also coincides with the average sale price rising slower than the price index, a sign that more of the homes sold were cheaper ones.";
V2.warnings[KAD] = [
  {level:"bad", text:"The rows mix two definitions. “67,200 (record)” in 2025 Q4 matches CBS's count of existing owner-occupied homes (67,227). “≈ 77,000 (+4% YoY)” in 2026 Q2 cannot be the same measure: CBS counts 58,952 (+2.7%), and 77,000 would make Q2 2026 a bigger record than Q4 2025. It is probably Kadaster's count of all housing transactions. Use one definition per series."},
  {level:"warn", text:"“Investors bought ≈ 88,000 homes in 2020” could not be checked against an open CBS table. Verify it in the Kadaster investor report before publishing."}
];
V2.charts[KAD] = async (M,host,ctx)=>{
  const P=await ctx.need("85773ENG");
  const q=seriesOf(P,"SoldHomes_4","Q").filter(p=>p[0]>=2015);
  if(!q.length) throw new Error("No quarterly sales in 85773ENG");
  const rec=q.reduce((a,b)=>b[1]>a[1]?b:a);
  const items=q.map(p=>({x:p[2].replace(/^(\d{4}) (\d)\w* quarter$/,"$1 Q$2"),v:p[1],t:p[0],hi:p===rec}));
  items.forEach(d=>{ if(/^\d{4} \d/.test(d.x)) d.x=d.x.replace(/^(\d{4}) (\d).*/,"$1 Q$2"); });
  const c=ctx.card(host,{wide:true,
    headline:`${rec[2].replace(/^(\d{4}) (\d).*/,"Q$2 $1")} was the busiest quarter on record: ${num(rec[1])} existing homes sold`,
    sub:"Existing owner-occupied homes sold per quarter (CBS, from Kadaster registrations). Orange: the record. Dots: figures in the manual Kadaster table.",
    caption:"Sales slumped in 2022–23 when rates rose, then took off after mid-2024, when the Affordable Rent Act pushed landlords to sell rental homes, often to first-time buyers. The 2026 Q2 dot sits far above the CBS bar because it counts something different."});
  const manV=(M.rows||[]).map(r=>{ const m=String(r[1]).replace(/,/g,"").match(/(\d{4,6})/); return m?+m[1]:0; });
  const r=vbars(c,{items,W:860,H:290,m:{t:30},yMax:d3.max(manV)*1.04,fmt:v=>compact(v),tip:d=>`<b>${esc(d.x)}</b><br>${num(d.v)} homes sold (CBS)`,xTicks:items.filter(d=>/Q1$/.test(d.x)).map(d=>d.x)});
  if(!r) return;
  // relabel x ticks to years
  r.g.selectAll("text").filter(function(){ return /Q1$/.test(this.textContent); }).text(function(){ return this.textContent.slice(0,4); });
  // rent-law marker
  const law=items.find(d=>d.x==="2024 Q3");
  if(law){ const lx=r.x(law.x)-r.x.step()*r.x.padding()/2; r.g.append("line").attr("x1",lx).attr("x2",lx).attr("y1",r.y(80000)).attr("y2",290-26).attr("stroke",COL.rent).attr("stroke-dasharray","3 3");
    mtext(r.g,lx-4,r.y(78000),"1 Jul 2024: Affordable\nRent Act in force",{anchor:"end",fill:COL.rent,size:10.5}); }
  // manual points
  const parseQ=s=>{ const m=String(s).match(/(\d{4})\s*Q(\d)/); return m? `${m[1]} Q${m[2]}` : null; };
  const parseN=s=>{ const m=String(s).replace(/,/g,"").match(/(\d{4,6})/); return m? +m[1] : null; };
  (M.rows||[]).forEach(row=>{ const k=parseQ(row[0]), v=parseN(row[1]); if(!k||!v||r.x(k)==null) return;
    const cx=r.x(k)+r.x.bandwidth()/2, cy=r.y(v);
    r.g.append("circle").attr("cx",cx).attr("cy",cy).attr("r",5).attr("fill","var(--surface-1)").attr("stroke",COL.ink).attr("stroke-width",2)
      .on("mousemove",ev=>c.showTip(ev,`<b>Manual table, ${esc(row[0])}</b><br>${esc(row[1])}<br>${esc(row[3]||"")}`)).on("mouseleave",()=>c.hideTip());
    const cb=items.find(d=>d.x===k);
    mtext(r.g,cx-8,cy-8,`Manual: ${num(v)}${cb&&Math.abs(cb.v-v)/cb.v>0.05?` vs CBS ${num(cb.v)}`:" ✓"}`,{anchor:"end",cls:"lbl"});
  });
};

})();
