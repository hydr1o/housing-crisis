/* Chapter 05 — v2 story charts. Registers into window.V2 (see datasets.html). */
(function(){
"use strict";

/* ============================================================
   Small helpers (scoped to this chapter)
   ============================================================ */
const C = {
  own:"var(--buy)", buy:"var(--buy)", rent:"var(--rent)", priv:"var(--rent)", corp:"var(--series-3)", social:"var(--series-3)",
  other:"var(--series-4)", cpi:"var(--text-secondary)", ctx:"var(--context)", eu:"var(--text-primary)", nl:"var(--series-2)"
};
const heat = d3.scaleSequential(d3.interpolateRgb("#fbeee4","#8e2f10"));
const pct = (v,d=1)=> v==null||isNaN(v) ? "–" : (+v).toFixed(d)+"%";
const pp  = (v,d=1)=> v==null||isNaN(v) ? "–" : (v>0?"+":v<0?"−":"")+Math.abs(v).toFixed(d);
const eur = v => v==null||isNaN(v) ? "–" : "€"+Math.round(v).toLocaleString("en-US");
const num = s => { if(s==null||s==="") return null; if(typeof s==="number") return s;
  const m=String(s).replace(/,/g,"").match(/-?\d+(\.\d+)?/); return m? +m[0] : null; };
const yr = k => +String(k).slice(0,4);
const trimK = v => (v==null? "" : String(v).trim());
function txt(svg,x,y,s,attrs={}){ const t=el("text",Object.assign({x,y},attrs),svg); t.textContent=s; return t; }
function line(svg,x1,y1,x2,y2,stroke="var(--axis)",extra={}){ return el("line",Object.assign({x1,y1,x2,y2,stroke,"stroke-width":1},extra),svg); }
/* annotation: leader from data point (px,py) to label anchor (lx,ly); lines = [bold, normal, ...] */
function note(svg,px,py,lx,ly,lines,anchor="start"){
  line(svg,px,py,lx,ly+(ly<py?4:-10),"var(--text-secondary)",{"stroke-width":0.75});
  lines.forEach((s,i)=>txt(svg,lx,ly+i*13+(ly<py?-((lines.length-1)*13):0),s,{"text-anchor":anchor,class:i===0?"lbl":"","font-weight":i===0?600:400}));
}
/* run one chart; an error in one chart must not kill the others */
async function safe(host,name,fn){
  try{ await fn(); }
  catch(e){ console.error("s5 v2",name,e); const d=document.createElement("div"); d.className="status err"; d.textContent=`Chart "${name}" could not be drawn: ${e.message}`; host.appendChild(d); }
}
/* generic multi-line chart with crosshair tooltip, end labels */
function v2line(c,{W=520,H=290,m={},series,xDom,yDom,yFmt=v=>v+"%",xTicks,yTickMin=-Infinity,xFmt=v=>String(v),tipTitle=v=>String(v),tipVal=v=>pct(v),zeroLine=true}){
  m=Object.assign({l:40,r:96,t:18,b:28},m);
  const svg=c.svg(W,H);
  const all=series.flatMap(s=>s.pts);
  const x=d3.scaleLinear().domain(xDom||d3.extent(all,p=>p[0])).range([m.l,W-m.r]);
  const y=d3.scaleLinear().domain(yDom||[Math.min(0,d3.min(all,p=>p[1])),d3.max(all,p=>p[1])]).nice().range([H-m.b,m.t]);
  y.ticks(5).filter(v=>v>=yTickMin).forEach(v=>{ line(svg,m.l,y(v),W-m.r,y(v),v===0&&zeroLine?"var(--axis)":"var(--grid)"); txt(svg,m.l-6,y(v)+4,yFmt(v),{"text-anchor":"end"}); });
  (xTicks||x.ticks(6).filter(Number.isInteger)).forEach(v=>txt(svg,x(v),H-m.b+16,xFmt(v),{"text-anchor":"middle"}));
  const g=el("g",{},svg);
  const ends=[];
  series.forEach(s=>{
    const pts=s.pts.filter(p=>p[1]!=null); if(!pts.length) return;
    const a={d:d3.line().x(p=>x(p[0])).y(p=>y(p[1]))(pts),fill:"none",stroke:s.color,"stroke-width":s.w||2,"stroke-linejoin":"round","stroke-linecap":"round"};
    if(s.dash) a["stroke-dasharray"]=s.dash;
    el("path",a,g);
    if(s.dots) pts.forEach(p=>el("circle",{cx:x(p[0]),cy:y(p[1]),r:2.5,fill:s.color},g));
    const last=pts[pts.length-1];
    el("circle",{cx:x(last[0]),cy:y(last[1]),r:3.5,fill:s.color,stroke:"var(--surface-1)","stroke-width":1.5},g);
    if(s.label!==false) ends.push({y:y(last[1]),x:x(last[0]),t:(s.label||s.name)+" "+(s.endFmt||tipVal)(last[1]),c:s.color});
  });
  ends.sort((a,b)=>a.y-b.y); let prev=-99;
  ends.forEach(e=>{ const yy=Math.max(e.y+4,prev+13); txt(svg,e.x+7,yy,e.t,{class:"lbl",fill:e.c,"font-weight":600}); prev=yy; });
  // crosshair
  const xs=[...new Set(all.map(p=>p[0]))].sort((a,b)=>a-b);
  const cross=line(svg,0,m.t,0,H-m.b,"var(--axis)",{opacity:0});
  const ov=el("rect",{x:m.l,y:m.t,width:W-m.l-m.r,height:H-m.t-m.b,fill:"transparent"},svg);
  ov.addEventListener("mousemove",ev=>{
    const r=svg.getBoundingClientRect(), sx=(ev.clientX-r.left)/r.width*W, xv=x.invert(sx);
    const near=xs.reduce((a,b)=>Math.abs(b-xv)<Math.abs(a-xv)?b:a,xs[0]);
    cross.setAttribute("x1",x(near)); cross.setAttribute("x2",x(near)); cross.setAttribute("opacity",1);
    const rows=series.map(s=>{ const p=s.pts.find(p=>p[0]===near); return p&&p[1]!=null? `<div><i style="background:${s.color}"></i>${esc(s.name)}: <b>${tipVal(p[1])}</b></div>`:""; }).join("");
    c.showTip(ev,`<div style="opacity:.75">${esc(tipTitle(near))}</div>${rows}`);
  });
  ov.addEventListener("mouseleave",()=>{c.hideTip(); cross.setAttribute("opacity",0);});
  return {svg,x,y,m,W,H};
}
/* dot plot rows: rows=[{label, dots:[{v,color,name}]}] */
function dotRows(c,{rows,W=520,m={},xDom,xFmt=v=>v+"%",rowH=22,connect=true,valFmt=v=>pct(v),groupGap=[]}){
  m=Object.assign({l:170,r:24,t:22,b:26},m);
  const extra=groupGap.length*8;
  const H=m.t+m.b+rows.length*rowH+extra; const svg=c.svg(W,H);
  const vals=rows.flatMap(r=>r.dots.map(d=>d.v)).filter(v=>v!=null);
  const x=d3.scaleLinear().domain(xDom||[Math.min(0,d3.min(vals)),d3.max(vals)]).nice().range([m.l,W-m.r]);
  x.ticks(5).forEach(v=>{ line(svg,x(v),m.t-6,x(v),H-m.b,"var(--grid)"); txt(svg,x(v),H-m.b+15,xFmt(v),{"text-anchor":"middle"}); });
  let off=0;
  rows.forEach((r,i)=>{
    if(groupGap.includes(i)) off+=8;
    const cy=m.t+i*rowH+rowH/2+off;
    const g=el("g",{},svg);
    el("rect",{x:0,y:cy-rowH/2,width:W,height:rowH,fill:"transparent"},g);
    txt(g,m.l-10,cy+4,r.label,{"text-anchor":"end",class:r.bold?"lbl":"", "font-weight":r.bold?600:400});
    const ds=r.dots.filter(d=>d.v!=null);
    if(connect&&ds.length>1){ const ext=d3.extent(ds,d=>d.v); line(g,x(ext[0]),cy,x(ext[1]),cy,"var(--axis)",{"stroke-width":2}); }
    ds.forEach(d=>el("circle",{cx:x(d.v),cy,r:d.r||5,fill:d.color,stroke:"var(--surface-1)","stroke-width":1.5},g));
    if(r.after) txt(g,x(d3.max(ds,d=>d.v)||0)+9,cy+4,r.after,{class:"lbl"});
    g.addEventListener("mousemove",ev=>c.showTip(ev,`<b>${esc(r.tipLabel||r.label)}</b>`+r.dots.map(d=>`<div><i style="background:${d.color}"></i>${esc(d.name)}: <b>${d.v==null?"no data":valFmt(d.v)}</b></div>`).join("")));
    g.addEventListener("mouseleave",()=>c.hideTip());
  });
  return {svg,x,H,m};
}
/* simple inline legend in the svg */
function legend(svg,x,y,items){ let cx=x; items.forEach(([lab,col])=>{ el("circle",{cx:cx+5,cy:y-4,r:5,fill:col},svg); const t=txt(svg,cx+14,y,lab,{class:"lbl"}); cx+=14+lab.length*6.1+14; }); }
/* deterministic beeswarm along x: returns y offsets */
function swarm(xs,r){
  const placed=[]; const out=new Array(xs.length);
  xs.map((v,i)=>[v,i]).sort((a,b)=>a[0]-b[0]).forEach(([v,i])=>{
    let k=0, yOff=0;
    for(;;){ yOff = k===0?0 : (k%2? 1:-1)*Math.ceil(k/2)*(r*2+0.4);
      const ok=placed.every(p=>Math.abs(p.x-v)>=r*2+0.4 || Math.abs(p.y-yOff)>=r*2+0.4);
      if(ok) break; k++; if(k>200) break; }
    placed.push({x:v,y:yOff}); out[i]=yOff;
  });
  return out;
}
/* Eurostat JSON-stat helper: value for a full coordinate object */
function jstat(j){
  const ids=j.id, size=j.size, stride=size.map((_,i)=>size.slice(i+1).reduce((a,b)=>a*b,1));
  const idx=Object.fromEntries(ids.map(d=>[d,j.dimension[d].category.index]));
  const flat=o=>ids.reduce((s,d,i)=>{ const v=o[d]!=null? idx[d][o[d]] : 0; return v==null? NaN : s+v*stride[i]; },0);
  return {get:o=>{ const f=flat(o); return isNaN(f)? null : (j.value[f]??null); }, status:o=>{ const f=flat(o); return (j.status||{})[f]||""; },
    cats:d=>Object.keys(idx[d]||{}), label:(d,k)=>j.dimension[d].category.label[k]||k};
}

/* ============================================================
   CHAPTER STORY
   ============================================================ */
V2.stories.s5 = "Dutch rents have gone up <b>every single year since 1960</b>, and since 1996 they have risen faster than prices in general (+121% vs. +97%). For a decade private landlords raised rents fastest; after the 2021 freeze and the 2022 inflation shock, <b>social rents are now catching up at 4–6% a year</b> in every region at once. Renters spend far more of their income on housing than owners do — in all 341 municipalities, without exception — and private renters carry the heaviest load: <b>30% of income, and 43% for the poorest fifth</b>. Seen from Brussels the Netherlands looks affordable, but <b>4 in 10 Dutch market-rent tenants are overburdened</b>, twice the EU rate, while asking rents in the free sector keep climbing ~7% a year.";

/* ============================================================
   70675ENG — rent increase since 1959
   ============================================================ */
V2.notes["70675ENG"] = "<b>What we found</b>Rents rose in every year since 1960. The 1960s–80s brought 5–11% a year; the 2000s and 2010s were calmer (2–3%). The 2021 rent freeze (+0.8%) was followed by the biggest increases in three decades: <b>+5.4% in 2024</b>, matching 1993. Compounded, a rent of 100 guilders in 1959 corresponds to roughly <b>1,885</b> today. Set against inflation: since 1996 rents rose 121%, consumer prices 97%.";
V2.warnings["70675ENG"] = [
  {level:"warn", text:"1959 shows 0.0%. It is the first year of the series and probably not a measured increase (rents were state-set then); the v1 line starts at 0, which looks like a real flat year. Start comparisons in 1960."},
  {level:"warn", text:"The increase is measured on 1 July each year and includes harmonisation (higher rent when a home gets a new tenant). The inflation comparison here uses CPI year-on-year for July from table 83131ENG, which stops in December 2025, so 2026 cannot be compared yet (CBS continues the CPI in a new 2025=100 table)."}
];
V2.charts["70675ENG"] = async (D, host, ctx) => {
  const rent = seriesOf(D,"RentIncrease_1","Y").map(p=>({y:Math.round(p[0]),v:p[1]}));
  if(!rent.length) throw new Error("no rent series");

  await safe(host,"heat strip",()=>{
    const r=rent.filter(d=>d.y>=1960);
    const max=r.reduce((a,b)=>b.v>a.v?b:a), y24=r.find(d=>d.y===2024), fr=r.find(d=>d.y===2021), last=r[r.length-1];
    const c=ctx.card(host,{wide:true,
      headline:`Rents rose in every one of the last ${r.length} years — 2024's ${pct(y24?.v)} was the steepest jump in three decades`,
      sub:"Average rent increase on 1 July, all rented homes, % per year (incl. new-tenant increases). Colour and bar height = size of the increase.",
      caption:"Rent rises were the norm for half a century: 5–11% a year until the mid-1980s. After two quiet decades, the 2021 freeze was followed by a catch-up that pushed increases back to early-1990s levels."});
    const W=900,H=226,m={l:30,r:20,t:70,b:24}, n=r.length, cw=(W-m.l-m.r)/n;
    const svg=c.svg(W,H); heat.domain([0,Math.max(11,max.v)]);
    const y=d3.scaleLinear().domain([0,Math.ceil(max.v)]).range([H-m.b,m.t+26]);
    [0,5,10].forEach(v=>{ line(svg,m.l,y(v),W-m.r,y(v),"var(--grid)"); txt(svg,m.l-4,y(v)+4,v+"%",{"text-anchor":"end"}); });
    r.forEach((d,i)=>{
      const x=m.l+i*cw, g=el("g",{},svg);
      el("rect",{x:x+0.5,y:m.t,width:cw-1,height:16,fill:heat(d.v)},g);
      el("rect",{x:x+1,y:y(d.v),width:Math.max(1,cw-2),height:Math.max(0.5,y(0)-y(d.v)),fill:heat(d.v)},g);
      el("rect",{x,y:m.t,width:cw,height:H-m.b-m.t,fill:"transparent"},g);
      if(d.y%10===0) txt(svg,x+cw/2,H-m.b+15,d.y,{"text-anchor":"middle"});
      g.addEventListener("mousemove",ev=>c.showTip(ev,`<b>${d.y}</b><br>Rent increase: <b>${pct(d.v)}</b>`));
      g.addEventListener("mouseleave",()=>c.hideTip());
    });
    txt(svg,W-m.r,H-m.b+15,last.y,{"text-anchor":"end",class:"lbl"});
    const X=yy=>m.l+(r.findIndex(d=>d.y===yy)+0.5)*cw;
    const v76=(r.find(d=>d.y===1976)||{}).v;
    const ann=[[max.y,`${max.y}: ${pct(max.v)}`,"highest ever","start",12],[1976,`1976: ${pct(v76)}`,"","start",40],
      [fr?.y,`2021: ${pct(fr?.v)} (freeze)`,"","end",12],[2024,`2024: ${pct(y24?.v)}`,"post-inflation catch-up","end",40]];
    ann.forEach(([yy,a,b,anc,ly])=>{ if(yy==null||r.findIndex(d=>d.y===yy)<0) return; if(yy===1976&&max.y===1976) return;
      const px=X(yy); line(svg,px,m.t-2,px,ly+4,"var(--text-secondary)",{"stroke-width":0.75});
      txt(svg,px+(anc==="end"?-3:3),ly,a,{"text-anchor":anc,class:"lbl","font-weight":600}); if(b) txt(svg,px+(anc==="end"?-3:3),ly+12,b,{"text-anchor":anc}); });
  });

  // CPI for the next two charts
  let cpiJul=null;
  try{
    const P=await ctx.need("83131ENG"); const td=timeDim(P);
    const f=fieldLike(P,/^YearOnYearChangeCPI/)||"YearOnYearChangeCPI_5";
    cpiJul={}; P.raw.forEach(r=>{ const k=r[td]; if(/MM07$/.test(k)&&r[f]!=null&&(!r.ExpenditureCategories||/^T001112/.test(r.ExpenditureCategories))) cpiJul[yr(k)]=r[f]; });
    if(!Object.keys(cpiJul).length) cpiJul=null;
  }catch(e){ console.warn("s5: CPI not available",e); }
  if(!cpiJul){ const d=document.createElement("div"); d.className="status"; d.textContent="Inflation (table 83131ENG) could not be loaded, so the rent-vs-inflation charts are skipped."; host.appendChild(d); return; }

  const years=rent.filter(d=>cpiJul[d.y]!=null).map(d=>d.y);
  const y0=years[0]-1;
  let ri=100, ci=100; const cum=[[y0,100,100]];
  years.forEach(yy=>{ ri*=1+rent.find(d=>d.y===yy).v/100; ci*=1+cpiJul[yy]/100; cum.push([yy,ri,ci]); });
  const lastC=cum[cum.length-1];

  await safe(host,"cumulative vs CPI",()=>{
    const real=(lastC[1]/lastC[2]-1)*100;
    const c=ctx.card(host,{
      headline:`Since ${y0}, rents rose ${Math.round(lastC[1]-100)}% and prices ${Math.round(lastC[2]-100)}%: renting got ${Math.round(real)}% dearer in real terms`,
      sub:`Index, July ${y0} = 100. Rent: CBS rent increase on 1 July. Prices: consumer price index, July year-on-year.`,
      caption:"Rent outpaced inflation in most years until 2021. The 2022 energy-price shock briefly closed the gap — rents rose 3% while prices jumped 10% — but rents are making up ground again."});
    const ch=v2line(c,{series:[
        {name:"Rent",label:"Rent",pts:cum.map(p=>[p[0],p[1]]),color:C.rent,w:2.5},
        {name:"Consumer prices",label:"Prices",pts:cum.map(p=>[p[0],p[2]]),color:C.cpi}],
      yDom:[90,d3.max(cum,p=>Math.max(p[1],p[2]))],yFmt:v=>v,tipVal:v=>v.toFixed(1),endFmt:v=>Math.round(v),zeroLine:false,m:{r:84}});
    // shade gap
    const area=d3.area().x(p=>ch.x(p[0])).y0(p=>ch.y(p[2])).y1(p=>ch.y(p[1]))(cum);
    const sh=el("path",{d:area,fill:"var(--rent)",opacity:0.10},null); ch.svg.insertBefore(sh,ch.svg.firstChild);
    const p22=cum.find(p=>p[0]===2022);
    if(p22) note(ch.svg,ch.x(2022),ch.y(p22[2]),ch.x(2022)-8,ch.y(p22[2])-38,["2022: prices +"+(cpiJul[2022]||0).toFixed(1)+"%",`rent only +${(rent.find(d=>d.y===2022)||{}).v}%`],"end");
    const p21=cum.find(p=>p[0]===2021);
    if(p21) note(ch.svg,ch.x(2021),ch.y(p21[1]),ch.x(2016),ch.y(p21[1])-30,["2021: rent freeze"],"end");
  });

  await safe(host,"rent minus inflation",()=>{
    const gap=years.map(yy=>({y:yy,g:rent.find(d=>d.y===yy).v-cpiJul[yy],r:rent.find(d=>d.y===yy).v,c:cpiJul[yy]}));
    const above=gap.filter(d=>d.g>0).length, recent=gap.slice(-2);
    const c=ctx.card(host,{
      headline:`Rents beat inflation in ${above} of ${gap.length} years — and are doing so again (${recent.map(d=>`${d.y}: ${pp(d.g)} pts`).join(", ")})`,
      sub:"Rent increase minus inflation (July CPI, year-on-year), percentage points. Above zero = rent grew faster than prices.",
      caption:"Below the line, tenants gained real purchasing power; above it, rent took a bigger bite. 2022 was the one big real-terms cut in rent — since 2024 it is being clawed back."});
    const W=520,H=280,m={l:40,r:14,t:16,b:26}; const svg=c.svg(W,H);
    const x=d3.scaleBand().domain(gap.map(d=>d.y)).range([m.l,W-m.r]).padding(0.18);
    const y=d3.scaleLinear().domain(d3.extent([...gap.map(d=>d.g),3,-3])).nice().range([H-m.b,m.t]);
    y.ticks(6).forEach(v=>{ line(svg,m.l,y(v),W-m.r,y(v),v===0?"var(--axis)":"var(--grid)"); txt(svg,m.l-6,y(v)+4,(v>0?"+":"")+v,{"text-anchor":"end"}); });
    gap.forEach(d=>{ const g=el("g",{},svg);
      el("rect",{x:x(d.y),y:y(Math.max(0,d.g)),width:x.bandwidth(),height:Math.max(0.5,Math.abs(y(d.g)-y(0))),fill:d.g>=0?C.rent:C.ctx,rx:1.5},g);
      el("rect",{x:x(d.y),y:m.t,width:x.bandwidth(),height:H-m.t-m.b,fill:"transparent"},g);
      if(d.y%5===0) txt(svg,x(d.y)+x.bandwidth()/2,H-m.b+15,d.y,{"text-anchor":"middle"});
      g.addEventListener("mousemove",ev=>c.showTip(ev,`<b>${d.y}</b><br>Rent ${pct(d.r)} · Prices ${pct(d.c)}<br>Gap: <b>${pp(d.g)} pts</b>`));
      g.addEventListener("mouseleave",()=>c.hideTip()); });
    const g22=gap.find(d=>d.y===2022);
    if(g22) note(svg,x(2022)+x.bandwidth()/2,y(g22.g),x(2022)-6,y(g22.g)+14,[`2022: ${pp(g22.g)} pts`,"energy-price shock"],"end");
    txt(svg,m.l+4,m.t+10,"Rent rose faster than prices ↑",{class:"lbl",fill:C.rent});
    txt(svg,m.l+4,H-m.b-6,"Prices rose faster than rent ↓",{fill:"var(--text-secondary)"});
  });
};

/* ============================================================
   83163ENG — rent increase by type of rental
   ============================================================ */
V2.notes["83163ENG"] = "<b>What we found</b>From 2015 to 2023 the free (liberalised) sector raised rents fastest every year — up to <b>4.5% in 2023</b>, when social landlords raised theirs by just 0.1%. Then the lines crossed: social rents rose 5.6% in 2024 and 5.1% in 2025 as the government let regulated rents catch up with inflation. Over the whole period a free-sector rent rose about <b>46%</b>, a social-landlord rent about <b>31%</b>. The mid-tier category promised in the title has no data at all.";
V2.warnings["83163ENG"] = [
  {level:"bad", text:"The <b>mid-tier rental</b> category (code A053178) is empty: every value 2015–2026 is null in the live table. The card title and description promise mid-tier figures that do not exist, and the v1 line chart silently drops the series. The new mid-tier regime from the July 2024 Affordable Rent Act is therefore not visible in this table."},
  {level:"warn", text:"Since 1 July 2024 the Affordable Rent Act moved many homes from the liberalised to the regulated mid-tier segment. The 'liberalised' group from 2024 on is therefore a smaller, more expensive set of homes than before; treat the 2024–2026 free-sector values as a new series."},
  {level:"warn", text:"'Including harmonisation' adds the rent increase when a home gets a new tenant. In the free sector that adds about 0.8 percentage points a year on average; in social housing about 0.5."}
];
V2.charts["83163ENG"] = async (D, host, ctx) => {
  const dd="TypeOfRental", f=fieldLike(D,/^RentIncreaseIncludingHarmonisation/);
  if(!f||!D.dimLabels[dd]) throw new Error("expected fields missing");
  const S=[["A048269","Free sector (liberalised)","Free sector",C.priv],["A049498","Social landlords (regulated)","Social",C.social],["A049499","Other landlords (regulated)","Other regulated",C.other]]
    .filter(([k])=>D.dimLabels[dd][k]).map(([k,n,s,col])=>({k,name:n,label:s,color:col,pts:seriesOf(D,f,"Y",r=>r[dd]===k).map(p=>[Math.round(p[0]),p[1]])}))
    .filter(s=>s.pts.length);

  await safe(host,"by type",()=>{
    const fr=S.find(s=>s.k==="A048269"), so=S.find(s=>s.k==="A049498");
    const at=(s,yy)=>(s?.pts.find(p=>p[0]===yy)||[])[1];
    const c=ctx.card(host,{wide:true,
      headline:`Free-sector rents rose fastest until 2023 — since 2024 social rents rise just as fast (${pct(at(so,2024))} in 2024)`,
      sub:"Yearly rent increase on 1 July, incl. new-tenant increases, % — by type of landlord",
      caption:"In 2021 social rents were frozen (+0.3%) and in 2023 they barely moved (+0.1%), while free-sector rents kept rising 4–5%. From 2024 the government allowed regulated rents to catch up with the 2022 inflation, and the gap closed."});
    const ch=v2line(c,{W:900,H:300,series:S.map(s=>({...s,dots:true})),xTicks:d3.range(2015,2027),yDom:[-2,7],yTickMin:0,m:{r:120},tipTitle:v=>String(v)});
    const fy=(s,yy)=>ch.y(at(s,yy));
    if(at(so,2021)!=null) note(ch.svg,ch.x(2021),fy(so,2021),ch.x(2021),ch.y(-0.7),["2021 freeze",`social +${at(so,2021)}%`],"middle");
    if(at(so,2023)!=null&&at(fr,2023)!=null) note(ch.svg,ch.x(2023),fy(so,2023),ch.x(2023),ch.y(-0.7),[`2023: social +${at(so,2023)}%`,`free sector +${at(fr,2023)}%`],"middle");
    if(at(so,2024)!=null) note(ch.svg,ch.x(2024),fy(so,2024),ch.x(2024)+8,ch.y(6.7),["July 2024: Affordable Rent Act;","regulated rents catch up"]);
  });

  await safe(host,"cumulative",()=>{
    const cum=S.map(s=>{ const ps=s.pts.filter(p=>p[0]>=2016); return {...s,v:(ps.reduce((a,p)=>a*(1+p[1]/100),1)-1)*100,first:ps[0]?.[0]-1,last:ps[ps.length-1]?.[0]}; }).sort((a,b)=>b.v-a.v);
    const tot=seriesOf(D,f,"Y",r=>r[dd]==="T001549").filter(p=>p[0]>=2016).reduce((a,p)=>a*(1+p[1]/100),1);
    const fr=cum.find(s=>s.k==="A048269"), so=cum.find(s=>s.k==="A049498");
    const c=ctx.card(host,{
      headline:`Since 2015 a free-sector rent rose ${Math.round(fr?.v)}%, a social rent ${Math.round(so?.v)}%`,
      sub:`Cumulative rent increase ${fr?.first}–${fr?.last}, incl. new-tenant increases, by type of landlord`,
      caption:`On a €1,000 rent in 2015, that is about €${Math.round((fr?.v-so?.v)*10)} a month more for the free-sector tenant than a social one would have seen. All rentals together: +${Math.round((tot-1)*100)}%.`});
    const W=520,H=40+cum.length*44,m={l:130,r:60,t:10,b:20}; const svg=c.svg(W,H);
    const x=d3.scaleLinear().domain([0,Math.max(50,d3.max(cum,d=>d.v))]).range([m.l,W-m.r]);
    x.ticks(5).forEach(v=>{ line(svg,x(v),m.t,x(v),H-m.b,"var(--grid)"); txt(svg,x(v),H-m.b+14,v+"%",{"text-anchor":"middle"}); });
    if(tot>1){ const xv=x((tot-1)*100); line(svg,xv,m.t,xv,H-m.b,"var(--text-secondary)",{"stroke-dasharray":"3 3"}); txt(svg,xv+3,m.t+8,"all rentals",{}); }
    cum.forEach((d,i)=>{ const cy=m.t+12+i*44; const g=el("g",{},svg);
      el("rect",{x:m.l,y:cy,width:Math.max(1,x(d.v)-m.l),height:20,fill:d.color,rx:3},g);
      txt(svg,m.l-8,cy+14,d.label,{"text-anchor":"end",class:"lbl"}); txt(svg,x(d.v)+6,cy+14,"+"+d.v.toFixed(0)+"%",{class:"lbl","font-weight":600});
      g.addEventListener("mousemove",ev=>c.showTip(ev,`<b>${esc(d.name)}</b><br>${d.first}→${d.last}: <b>+${d.v.toFixed(1)}%</b>`)); g.addEventListener("mouseleave",()=>c.hideTip()); });
  });
};

/* ============================================================
   83162ENG — rent increase by region
   ============================================================ */
V2.notes["83162ENG"] = "<b>What we found</b>Until 2023 the big cities raised rents fastest — Amsterdam mostly by 2.5–3.6% a year while Drenthe and Limburg often stayed under 2%. Since 2024 the whole country moves in lock-step: every region between 4.0% and 5.9%. Over 2015–2026 rents rose <b>44% in Amsterdam</b> and 43% in Rotterdam, against 32% in Drenthe (national: 37%).";
V2.warnings["83162ENG"] = [
  {level:"warn", text:"The v1 bar chart shows only the latest year (2026), where all regions sit between 4.0% and 4.7% — this hides the real regional story, which is the gap that built up in 2015–2023."},
  {level:"warn", text:"These are increases for sitting and new tenants together (incl. harmonisation), across all landlord types; they say nothing about rent <i>levels</i>, which are far higher in Amsterdam."}
];
V2.charts["83162ENG"] = async (D, host, ctx) => {
  const gd=geoDim(D), f=fieldLike(D,/^RentIncreaseIncludingHarmonisation/);
  if(!gd||!f) throw new Error("expected fields missing");
  const codes=Object.keys(D.dimLabels[gd]);
  const nm=k=>{ const l=cleanRegion(label(D,gd,k)).replace(/\s*\((municipality|gemeente)\)/i,"").replace(/'s-Gravenhage/,"The Hague"); return l.replace(/\s*\(LD\)$/,""); };
  const regs=codes.map(k=>({k,name:nm(k),type:/^NL/.test(k)?"nl":/^GM/.test(k)?"city":/^PV/.test(k)?"prov":"part",pts:seriesOf(D,f,"Y",r=>r[gd]===k).map(p=>[Math.round(p[0]),p[1]])})).filter(r=>r.pts.length);
  regs.forEach(r=>{ const ps=r.pts.filter(p=>p[0]>=2016); r.cum=(ps.reduce((a,p)=>a*(1+p[1]/100),1)-1)*100; r.first=ps[0]?.[0]-1; r.last=ps[ps.length-1]?.[0]; });
  const colOf=t=>t==="city"?C.rent:t==="nl"?"var(--text-primary)":t==="part"?C.ctx:C.buy;

  await safe(host,"cumulative by region",()=>{
    const rs=regs.filter(r=>r.type!=="part").sort((a,b)=>b.cum-a.cum);
    const top=rs[0], bot=rs[rs.length-1], nl=rs.find(r=>r.type==="nl");
    const c=ctx.card(host,{
      headline:`Since 2015, rents rose ${Math.round(top.cum)}% in ${top.name} but ${Math.round(bot.cum)}% in ${bot.name}`,
      sub:`Cumulative rent increase ${top.first}–${top.last}, incl. new tenants. Orange = four largest cities, blue = provinces, black = Netherlands.`,
      caption:`The four big cities top the list: a decade of slightly higher yearly rises adds up. The national figure is +${Math.round(nl?.cum)}%.`});
    dotRows(c,{rows:rs.map(r=>({label:r.name,bold:r.type!=="prov",dots:[{v:r.cum,color:colOf(r.type),name:"Cumulative increase",r:5.5}],after:"+"+r.cum.toFixed(0)+"%"})),
      xDom:[25,50],m:{l:120,r:40},rowH:17,valFmt:v=>"+"+v.toFixed(1)+"%",xFmt:v=>"+"+v+"%"});
  });

  await safe(host,"heatmap",()=>{
    const order=[...regs.filter(r=>r.type==="nl"),...regs.filter(r=>r.type==="city").sort((a,b)=>b.cum-a.cum),...regs.filter(r=>r.type==="prov").sort((a,b)=>b.cum-a.cum)];
    const years=[...new Set(order.flatMap(r=>r.pts.map(p=>p[0])))].sort();
    const spread=years.map(yy=>{ const v=order.filter(r=>r.type!=="nl").map(r=>(r.pts.find(p=>p[0]===yy)||[])[1]).filter(v=>v!=null); return {y:yy,min:d3.min(v),max:d3.max(v)}; });
    const s24=spread.find(s=>s.y===2024);
    const c=ctx.card(host,{wide:true,
      headline:`Until 2023 the big cities raised rents fastest; in 2024 every region jumped together (${s24?pct(s24.min):"–"} to ${s24?pct(s24.max):"–"})`,
      sub:"Yearly rent increase on 1 July by region, % (darker = bigger rise). Hover for values.",
      caption:"The 2021 freeze shows as a pale column everywhere; Friesland even saw rents fall slightly. After 2023 the colour turns uniformly dark: national policy, not local markets, now sets the pace."});
    const W=900,rowH=17,m={l:120,r:60,t:22,b:6},H=m.t+m.b+order.length*rowH+(order.length>5?16:0); const svg=c.svg(W,H);
    heat.domain([0,6]);
    const x=d3.scaleBand().domain(years).range([m.l,W-m.r]).padding(0.04);
    years.forEach(yy=>txt(svg,x(yy)+x.bandwidth()/2,m.t-8,yy,{"text-anchor":"middle"}));
    let off=0;
    order.forEach((r,i)=>{ if(i===1||i===1+regs.filter(q=>q.type==="city").length) off+=8;
      const yy0=m.t+i*rowH+off;
      txt(svg,m.l-8,yy0+rowH/2+4,r.name,{"text-anchor":"end",class:r.type!=="prov"?"lbl":"","font-weight":r.type==="nl"?600:400});
      years.forEach(yy=>{ const v=(r.pts.find(p=>p[0]===yy)||[])[1]; const g=el("g",{},svg);
        el("rect",{x:x(yy),y:yy0+1,width:x.bandwidth(),height:rowH-2,fill:v==null?"var(--grid)":heat(Math.max(0,v)),rx:2},g);
        if(v!=null&&(v>=5||v<=0.5)) txt(svg,x(yy)+x.bandwidth()/2,yy0+rowH/2+4,v.toFixed(1),{"text-anchor":"middle",fill:v>=4.5?"#fff":"var(--text-primary)","font-size":10,"pointer-events":"none"});
        g.addEventListener("mousemove",ev=>c.showTip(ev,`<b>${esc(r.name)}, ${yy}</b><br>Rent increase: <b>${pct(v)}</b>`)); g.addEventListener("mouseleave",()=>c.hideTip()); });
      txt(svg,W-m.r+6,yy0+rowH/2+4,"+"+r.cum.toFixed(0)+"%",{class:"lbl"});
    });
    txt(svg,W-m.r+6,m.t-8,"total",{});
  });
};

/* ============================================================
   85949NED — housing cost burden by tenure and household
   ============================================================ */
const HH = {A052656:"Single, under 35",A052657:"Single, 35–64",A052658:"Single, 65+",A052659:"Couple, no kids, <35",A052660:"Couple, no kids, 35–64",
  A052661:"Couple, no kids, 65+","1016090":"Couple with children","1050190":"Single parent","1014752":"Lowest income fifth","1014753":"2nd income fifth",
  "1014754":"Middle income fifth","1014755":"4th income fifth","1014756":"Highest income fifth"};
V2.notes["85949NED"] = "<b>What we found</b>In 2024 the median private renter spent <b>30% of disposable income</b> on housing, a corporation tenant 25% and an owner 16%. For the poorest fifth of private renters it is <b>43%</b>. Burdens fell for everyone since 2015 because incomes rose faster than costs — but private renters' monthly bill still rose from €816 (2017) to <b>€1,122</b> (+38%), against +9% for owners. The 2022 dip is an energy-compensation effect, not cheaper housing.";
V2.warnings["85949NED"] = [
  {level:"warn", text:"The table <b>excludes student households and households sharing an address</b> — exactly the groups hit hardest by the private rental market. Private-renter burdens here are therefore an underestimate of the crunch."},
  {level:"warn", text:"Latest year is <b>2024 (provisional)</b>; 2025 follows in Q2 2027. The 2024–2026 rent rises (5.4%, 4.9%, 4.4%) are only partly in these numbers."},
  {level:"warn", text:"2022 is an outlier: corporation tenants' energy and local-tax costs fell from €165 to €107 a month (the 2022 energy-tax cut and price compensation), so burdens dip and bounce back in 2023. Don't read 2022 as a turning point."},
  {level:"warn", text:"Private renters (code A047048, 'tenant of a non-corporation landlord') have no data for 2015–2016, and many sub-groups (couples, the 3rd–5th income fifths) are suppressed in most years. Net costs are after rent allowance (renters) and mortgage-interest tax relief (owners)."},
  {level:"warn", text:"The v1 bar chart 'Renters: who pays the most' ranks overlapping categories (household type, income fifth and years in the home) against each other, and uses all renters (A025404), which blends corporation and private tenants and hides the 43% burden of low-income private renters."}
];
V2.charts["85949NED"] = async (D, host, ctx) => {
  const eh="EigenaarHuurder", hh="Huishoudenskenmerken", td=timeDim(D);
  if(!D.dimLabels[eh]||!D.dimLabels[hh]) throw new Error("expected dimensions missing");
  const tot=r=>r[hh]==="T001139";
  const T=[["A025403","Owners","Owners",C.own],["A047047","Corporation tenants","Corporation",C.corp],["A047048","Private tenants","Private",C.priv]];

  await safe(host,"burden over time",()=>{
    const S=T.map(([k,n,s,col])=>({name:n,label:s,color:col,dots:true,pts:seriesOf(D,"Woonquote_9","Y",r=>r[eh]===k&&tot(r)).map(p=>[Math.round(p[0]),p[1]])}));
    const L=s=>s.pts[s.pts.length-1]||[];
    const c=ctx.card(host,{
      headline:`Private renters spend ${pct(L(S[2])[1],0)} of their income on housing — almost twice the ${pct(L(S[0])[1],0)} owners pay`,
      sub:`Median housing cost burden: rent or mortgage, energy and local taxes as % of disposable income, Netherlands, ${S[0].pts[0]?.[0]}–${L(S[0])[0]}`,
      caption:"Burdens drifted down for everyone as incomes rose faster than housing costs. But the ranking never changed: private tenants pay most, owners least."});
    const ch=v2line(c,{series:S,yDom:[0,35],xTicks:d3.range(2015,2025,1).filter(y=>y%2===0||y===2024),m:{r:100}});
    const p=S[1].pts.find(p=>p[0]===2022);
    if(p) note(ch.svg,ch.x(2022),ch.y(p[1]),ch.x(2021.4),ch.y(p[1])+38,["2022 dip: energy","compensation, not cheaper rent"],"end");
  });

  await safe(host,"by group",()=>{
    const lk=latestKey(D,"Woonquote_9","Y",r=>r[eh]==="A025403");
    const val=(k,h)=>{ const r=D.raw.find(r=>r[eh]===k&&r[hh]===h&&r[td]===lk); return r? r.Woonquote_9 : null; };
    const codes=Object.keys(HH).filter(h=>D.dimLabels[hh][h]);
    const rows=codes.map(h=>({label:HH[h],dots:T.map(([k,n,,col])=>({v:val(k,h),color:col,name:n}))}));
    const q1=val("A047048","1014752"), q1o=val("A025403","1014752");
    const c=ctx.card(host,{
      headline:`The poorest fifth of private renters spend ${pct(q1,0)} of their income on housing`,
      sub:`Median housing cost burden by group, ${label(D,td,lk)}. Missing dot = too few private renters in that group to publish.`,
      caption:`Private renters top almost every group, and single people over 65 renting privately spend 36%. One surprise: low-income <i>owners</i> also pay a lot (${pct(q1o,0)}), often older people with little registered income.`});
    const svg=dotRows(c,{rows,xDom:[0,50],m:{l:150,r:20,t:26},groupGap:[8]}).svg;
    legend(svg,150,14,[["Owners",C.own],["Corporation tenants",C.corp],["Private tenants",C.priv]]);
  });

  await safe(host,"monthly cost",()=>{
    const S=T.map(([k,n,s,col])=>({name:n,label:s,color:col,raw:seriesOf(D,"TotaleWoonlasten_6","Y",r=>r[eh]===k&&tot(r)).map(p=>[Math.round(p[0]),p[1]])}));
    const base=d3.max(S.map(s=>s.raw[0]?.[0]));   // first year all three exist (2017)
    S.forEach(s=>{ const b=(s.raw.find(p=>p[0]===base)||[])[1]; s.pts=s.raw.filter(p=>p[0]>=base).map(p=>[p[0],b?p[1]/b*100:null]); s.lastEur=s.raw[s.raw.length-1]?.[1]; s.baseEur=b; });
    const pv=S[2], ow=S[0];
    const c=ctx.card(host,{
      headline:`Private renters' monthly housing bill rose ${Math.round((pv.lastEur/pv.baseEur-1)*100)}% since ${base}, to ${eur(pv.lastEur)}; owners' just ${Math.round((ow.lastEur/ow.baseEur-1)*100)}%`,
      sub:`Median total housing costs per month (rent/mortgage + energy + local taxes), index ${base} = 100. Labels show euros in the latest year.`,
      caption:"Owners locked in cheap mortgages; private tenants faced yearly increases and pricier new contracts. Their share of income fell only because their incomes rose too."});
    const ch=v2line(c,{series:S.map(s=>({name:s.name,label:s.label,color:s.color,dots:true,pts:s.pts,endFmt:()=>eur(s.lastEur)})),
      yDom:[90,d3.max(S.flatMap(s=>s.pts.map(p=>p[1])))],yFmt:v=>v,zeroLine:false,m:{r:118},
      tipVal:v=>"index "+v.toFixed(0)});
  });
};

/* ============================================================
   85950NED — housing cost burden by municipality
   ============================================================ */
V2.notes["85950NED"] = "<b>What we found</b>Where you live matters much less than whether you rent. In 2024 the median renter's burden ranged only from about 23% to 29% across municipalities, and the owner's from 13% to 19%. <b>In all 341 municipalities with data, renters spend more</b> — the gap is 6 to 12 percentage points (median 9). The top-12 lists in v1 are mostly tiny places where a few hundred households decide the rank.";
V2.warnings["85950NED"] = [
  {level:"bad", text:"Private-renter values (A047048) are suppressed for many large municipalities in 2024 — including <b>Amsterdam and Utrecht</b> — and only 144 of 342 municipalities have a private-renter figure that year (257 in 2021). A private-renter map for 2024 would be missing exactly the cities where the private market matters most. v1 uses all renters (A025404), which avoids this but blends corporation and private tenants."},
  {level:"warn", text:"The v1 top-12 bars are driven by very small populations: Laren (≈1,400 renter households), Ameland (≈500), Alphen-Chaam (≈900); the owners' top is led by Schiermonnikoog (≈300 owner households). Differences of 1–2 points between municipalities are within noise. The bars also start at 0, so the 28%-ish bars all look the same."},
  {level:"warn", text:"The table holds 417 municipality codes because dissolved municipalities stay in for earlier years; 2024 has 342. Students and households sharing an address are excluded (see 85949NED). Latest year 2024 is provisional."}
];
V2.charts["85950NED"] = async (D, host, ctx) => {
  const eh="EigenaarHuurder", gd=geoDim(D), td=timeDim(D);
  if(!gd||!D.dimLabels[eh]) throw new Error("expected dimensions missing");
  const lk=latestKey(D,"Woonquote_9","Y",r=>/^GM/.test(r[gd])&&r[eh]==="A025404");
  const by=k=>{ const o={}; D.raw.forEach(r=>{ if(r[td]===lk&&r[eh]===k&&/^GM/.test(r[gd])) o[r[gd]]=r; }); return o; };
  const O=by("A025403"), R=by("A025404"), Tt=by("T001096");
  const nm=k=>cleanRegion(label(D,gd,k)).replace(/\s*\((gemeente|municipality)\)/i,"").replace("'s-Gravenhage","The Hague");
  const M=Object.keys(R).filter(k=>R[k].Woonquote_9!=null&&O[k]&&O[k].Woonquote_9!=null)
    .map(k=>({k,name:nm(k),o:O[k].Woonquote_9,r:R[k].Woonquote_9,n:(Tt[k]?.AantalHuishoudens_1)||0,nR:R[k].AantalHuishoudens_1,nO:O[k].AantalHuishoudens_1}));
  if(!M.length) throw new Error("no municipalities with both values");
  const gaps=M.map(d=>d.r-d.o).sort((a,b)=>a-b), worse=M.filter(d=>d.o>=d.r).length;
  const G4=["GM0363","GM0599","GM0518","GM0344"];

  await safe(host,"strip",()=>{
    const c=ctx.card(host,{wide:true,
      headline: worse===0 ? `In all ${M.length} municipalities, renters spend a bigger share of income on housing than owners — by ${gaps[0].toFixed(0)} to ${gaps[gaps.length-1].toFixed(0)} points`
                          : `In ${M.length-worse} of ${M.length} municipalities renters spend a bigger share of income on housing than owners`,
      sub:`Median housing cost burden per municipality, ${label(D,td,lk)}. One dot = one municipality. Ringed: the four largest cities.`,
      caption:`The two clouds don't overlap: the highest owner burden anywhere (${pct(d3.max(M,d=>d.o))}) is below the lowest renter burden (${pct(d3.min(M,d=>d.r))}). Tenure, not place, decides how much of your income housing eats.`});
    const W=900,H=290,m={l:70,r:20,t:20,b:28}; const svg=c.svg(W,H);
    const x=d3.scaleLinear().domain([Math.floor(d3.min(M,d=>d.o))-1,Math.ceil(d3.max(M,d=>d.r))+1]).range([m.l,W-m.r]);
    x.ticks(10).forEach(v=>{ line(svg,x(v),m.t,x(v),H-m.b,"var(--grid)"); txt(svg,x(v),H-m.b+15,v+"%",{"text-anchor":"middle"}); });
    const rr=2.3, rows=[["Owners","o",C.own,m.t+(H-m.t-m.b)*0.28],["Renters","r",C.rent,m.t+(H-m.t-m.b)*0.74]];
    rows.forEach(([lab,f,col,cy])=>{
      txt(svg,m.l-10,cy+4,lab,{"text-anchor":"end",class:"lbl","font-weight":600,fill:col});
      const off=swarm(M.map(d=>x(d[f])),rr);
      M.forEach((d,i)=>{ const isG=G4.includes(d.k);
        const ci=el("circle",{cx:x(d[f]),cy:cy+Math.max(-48,Math.min(48,off[i])),r:isG?4.5:rr,fill:col,opacity:isG?1:0.6,stroke:isG?"var(--text-primary)":"none","stroke-width":isG?1.5:0},svg);
        ci.addEventListener("mousemove",ev=>c.showTip(ev,`<b>${esc(d.name)}</b><br>Owners: <b>${pct(d.o)}</b> · Renters: <b>${pct(d.r)}</b><br>Gap: ${pp(d.r-d.o)} pts · ${Math.round((d.n||0)*1000).toLocaleString("en-US")} households`));
        ci.addEventListener("mouseleave",()=>c.hideTip()); });
      const med=d3.median(M,d=>d[f]); line(svg,x(med),cy-52,x(med),cy+52,col,{"stroke-dasharray":"2 2"});
      txt(svg,x(med)-4,cy-44,"median "+pct(med),{fill:col,"text-anchor":"end"});
    });
    const ams=M.find(d=>d.k==="GM0363");
    if(ams) txt(svg,x(ams.r),rows[1][3]+60,"Amsterdam "+pct(ams.r),{"text-anchor":"middle",class:"lbl"});
  });

  await safe(host,"dumbbell",()=>{
    const big=[...M].sort((a,b)=>b.n-a.n).slice(0,16).sort((a,b)=>(b.r-b.o)-(a.r-a.o));
    const a=big.find(d=>d.k==="GM0363")||big[0];
    const c=ctx.card(host,{
      headline:`In the big cities renters spend about 9–10 points more of their income: ${a.name} ${pct(a.r)} vs. ${pct(a.o)}`,
      sub:`Median housing cost burden, owners vs. all renters, the 16 municipalities with the most households, ${label(D,td,lk)}. Sorted by gap.`,
      caption:"Owners in cities pay high prices, but mostly on old, cheap mortgages; renters' costs reset with every move. Note that 'renters' here mixes corporation and private tenants."});
    const svg=dotRows(c,{rows:big.map(d=>({label:d.name,dots:[{v:d.o,color:C.own,name:"Owners"},{v:d.r,color:C.rent,name:"Renters"}],after:pp(d.r-d.o)})),
      xDom:[10,30],m:{l:110,r:40,t:26},rowH:19}).svg;
    legend(svg,110,14,[["Owners",C.own],["Renters",C.rent]]);
  });
};

/* ============================================================
   EUROSTAT_OVERBURDEN — housing cost overburden rate
   ============================================================ */
const EU_API="https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/";
V2.notes["EUROSTAT_OVERBURDEN"] = "<b>What we found</b>On the headline measure the Netherlands looks good: 6.5% of people were overburdened in 2025 (housing costs ≥ 40% of disposable income), below the EU's 7.6% and down from 20% in 2005. But split by tenure the picture flips: <b>39.5% of Dutch tenants paying market rent are overburdened — twice the EU rate (18.5%)</b> and the highest of the countries shown. Part of the long fall is a 2016 change of method.";
V2.warnings["EUROSTAT_OVERBURDEN"] = [
  {level:"bad", text:"The page's Eurostat loader drops the status flags, so the v1 line chart draws straight through <b>series breaks</b>: Netherlands 2016 (14.9% → 10.7%, flagged 'b'), Germany 2020 and 2023, Denmark 2011, 2020 and 2025, France 2020/2022 (2021 missing), Belgium 2019, Spain 2008. EU-27 2014–2018 are estimates ('e'). The big Dutch drop in 2016 is partly a method change, not only better affordability."},
  {level:"warn", text:"In the tenure breakdown (ilc_lvho07c, loaded directly for the v2 chart), the Netherlands reclassified tenants in 2021: 'market-price tenants' fell from 30% to 5.5% of the population, as social-housing tenants moved to 'reduced price'. No break flag marks it. Dutch market-rent figures from 2021 on therefore mean roughly 'private free-sector tenants' and cannot be compared with 2020 or earlier."},
  {level:"warn", text:"EU-SILC is a survey with a one-year income lag; Sweden reports 0% for reduced-rent tenants because the category barely exists there."}
];
V2.charts["EUROSTAT_OVERBURDEN"] = async (D, host, ctx) => {
  const E=D.euro; if(!E) throw new Error("no Eurostat data");
  const ds=DATASETS.find(d=>d.id==="EUROSTAT_OVERBURDEN")||{};
  const geos=E.geos||["NL","EU27_2020"];
  const lab=g=>g==="EU27_2020"?"EU-27":(E.labels[g]||g);

  await safe(host,"tenure dumbbell",async ()=>{
    const j=await getJSON(EU_API+"ilc_lvho07c?format=JSON&unit=PC&"+geos.map(g=>"geo="+g).join("&")+"&sinceTimePeriod=2021");
    const J=jstat(j); const years=J.cats("time").sort();
    const pick=(g,t)=>{ for(let i=years.length-1;i>=0;i--){ const v=J.get({freq:"A",unit:"PC",tenure:t,geo:g,time:years[i]}); if(v!=null) return {v,y:years[i]}; } return {v:null}; };
    const rows=geos.map(g=>({g,tot:pick(g,"TOTAL"),mkt:pick(g,"RENT_MKT"),own:pick(g,"OWN_L")})).filter(r=>r.mkt.v!=null).sort((a,b)=>b.mkt.v-a.mkt.v);
    const nl=rows.find(r=>r.g==="NL"), eu=rows.find(r=>r.g==="EU27_2020");
    const c=ctx.card(host,{
      headline: nl&&eu ? `Only ${pct(nl.tot.v)} of the Dutch are overburdened by housing costs — but ${pct(nl.mkt.v,0)} of Dutch market-rent tenants are, ${(nl.mkt.v/eu.mkt.v).toFixed(1)}× the EU rate`
                       : "Tenants paying market rent are far more often overburdened than anyone else",
      sub:`Share of people in households spending 40%+ of disposable income on housing, latest year (${nl?.mkt.y||""}), by tenure. Eurostat ilc_lvho07c.`,
      caption:"The low Dutch average hides a split: owners with a mortgage are almost never overburdened (about 1%), while the ~5% of the population renting privately carries an extreme load."});
    const svg=dotRows(c,{rows:rows.map(r=>({label:lab(r.g),bold:r.g==="NL"||r.g==="EU27_2020",dots:[
        {v:r.own.v,color:C.own,name:"Owners with mortgage"},{v:r.tot.v,color:"var(--text-primary)",name:"Everyone",r:4},{v:r.mkt.v,color:C.rent,name:"Tenants at market rent"}],after:pct(r.mkt.v,0)})),
      xDom:[0,Math.max(45,d3.max(rows,r=>r.mkt.v))],m:{l:100,r:40,t:28},rowH:24}).svg;
    legend(svg,100,14,[["Owners with mortgage",C.own],["Everyone","var(--text-primary)"],["Market-rent tenants",C.rent]]);
  });

  await safe(host,"NL trend with breaks",async ()=>{
    let flags={};
    try{ const j=await getJSON(EU_API+ds.dataset+"?format=JSON&"+ds.params+"&geo=NL&geo=EU27_2020"); const J=jstat(j);
      for(const g of ["NL","EU27_2020"]) for(const t of J.cats("time")){ const s=J.status({freq:"A",unit:"PC",age:"TOTAL",sex:"T",rskpovth:"TOTAL",geo:g,time:t}); if(s) (flags[g]=flags[g]||{})[t]=s; } }
    catch(e){ console.warn("s5: no Eurostat flags",e); }
    const nl=euroPts(E,"NL").map(p=>[Math.round(p[0]),p[1]]), eu=euroPts(E,"EU27_2020").map(p=>[Math.round(p[0]),p[1]]);
    const ctxS=geos.filter(g=>g!=="NL"&&g!=="EU27_2020").map(g=>({name:lab(g),color:C.ctx,w:1,label:false,pts:euroPts(E,g).map(p=>[Math.round(p[0]),p[1]])}));
    const first=nl[0], last=nl[nl.length-1];
    const c=ctx.card(host,{
      headline:`The Dutch overburden rate fell from ${pct(first?.[1],0)} (${first?.[0]}) to ${pct(last?.[1])} (${last?.[0]}) — partly a change of method in 2016`,
      sub:"% of people in households spending 40%+ of disposable income on housing. Grey: Belgium, Germany, France, Denmark, Sweden, Spain. Open circles = series break.",
      caption:"The Netherlands went from one of the worst in this group to below the EU average. Treat the 2015→2016 step with care: Eurostat flags it as a break in the series."});
    const ch=v2line(c,{series:[...ctxS,{name:"EU-27",label:"EU",pts:eu,color:"var(--text-primary)",w:1.75},{name:"Netherlands",label:"NL",pts:nl,color:C.nl,w:2.5,dots:false}],yDom:[0,25],m:{r:64},xTicks:[2005,2010,2015,2020,2025]});
    for(const [g,pts,col] of [["NL",nl,C.nl],["EU27_2020",eu,"var(--text-primary)"]]){
      Object.entries(flags[g]||{}).forEach(([t,s])=>{ if(!/b/.test(s)) return; const p=pts.find(p=>p[0]===+t); if(!p) return;
        el("circle",{cx:ch.x(p[0]),cy:ch.y(p[1]),r:5,fill:"var(--surface-1)",stroke:col,"stroke-width":2},ch.svg);
        if(g==="NL") note(ch.svg,ch.x(p[0]),ch.y(p[1]),ch.x(p[0])+12,ch.y(p[1])-34,[`${t}: break in series`,"new method"]); });
    }
  });
};

/* ============================================================
   MANUAL — Pararius / Huurwoningen.nl Rent Monitor
   ============================================================ */
const PAR="Pararius / Huurwoningen.nl Rent Monitor (unregulated sector)";
const NVM="NVM / VGM NL: rental transactions (actual contracts)";
const qx=s=>{ const m=String(s).match(/(\d{4})\s*Q(\d)/); return m? +m[1]+(+m[2]-0.5)/4 : null; };
const qlab=x=>{ const y=Math.floor(x), q=Math.round((x-y)*4+0.5); return `${y} Q${q}`; };
const colIdx=(M,re)=>M.cols.findIndex(c=>re.test(c));

V2.notes[PAR] = "<b>What we found</b>Free-sector asking rents keep climbing about <b>7% a year</b> (€21.12/m² in 2026 Q1; average asking rent €1,914 by 2026 Q3). Cheap homes are scarce and fought over: listings up to €1,500 are 1 in 5 of supply but draw more than 1 in 3 responses. To pass the usual income test for the average listing you need about <b>€5,490 gross a month</b> — the typical single earner makes about €3,400. Several figures in this hand-typed table don't add up (see below).";
V2.warnings[PAR] = [
  {level:"bad", text:"<b>Responses per listing</b> drop from 57 (2025 Q2, 'record') to 25 (2026 Q1) in three quarters, while NVM reports ≈45 per home in 2025 Q4. A halving in nine months is implausible for one consistent metric — probably different measures (Pararius vs. Huurwoningen.nl, or responses vs. viewing requests). Check the press releases before charting it as a trend."},
  {level:"bad", text:"The <b>tightness indicator</b> cannot be reproduced from the listed supply figures: 2026 Q1 new/withdrawn = 12,947/14,816 = 0.87 (reported 1.11); 2026 Q2 = 11,389/12,150 = 0.94 (reported 0.89). It also swings from 0.62 to 1.11 in one quarter. Its definition is not given, so don't interpret it without the source."},
  {level:"warn", text:"Average asking rent ÷ rent per m² implies an average home of ≈90 m² (2026 Q1: 1,892 / 21.12), large for the free sector — the two averages are probably computed over different sets of listings. Don't derive sizes from them."},
  {level:"warn", text:"Asking prices, not contract rents; only 5 sparse quarters (2025 Q2–2026 Q3), most cells empty. The July 2024 free-sector redefinition means none of this can be compared with pre-2024 Rent Monitor figures."}
];
V2.charts[PAR] = async (M, host, ctx) => {
  const iQ=colIdx(M,/^Quarter/), iM2=colIdx(M,/per m²/), iYoY=colIdx(M,/YoY/), iAvg=colIdx(M,/Avg\. rent/), iOther=colIdx(M,/^Other/);
  const rows=(M.rows||[]).map(r=>({q:r[iQ],x:qx(r[iQ]),m2:num(r[iM2]),yoy:num(r[iYoY]),avg:num(r[iAvg]),other:String(r[iOther]||"")}));

  await safe(host,"per m2",()=>{
    const pts=rows.filter(r=>r.m2!=null&&r.x!=null);
    const implied=pts.filter(r=>r.yoy!=null).map(r=>({x:r.x-1,v:r.m2/(1+r.yoy/100),from:r}));
    const l=pts[pts.length-1];
    const c=ctx.card(host,{
      headline:`Asking rents rise about ${l?.yoy!=null?pct(l.yoy):"7%"} a year: ${l?"€"+l.m2.toFixed(2):"–"} per m² in ${l?.q||""}`,
      sub:"Average free-sector asking rent, € per m² per month. Solid dots: reported. Open dots: the year-earlier level implied by the reported yearly change.",
      caption:"A 70 m² flat at these prices costs about €1,480 a month before service costs — and every year it gets ~€100 dearer. The average listing asks €1,914 (2026 Q3)."});
    const all=[...pts.map(p=>[p.x,p.m2]),...implied.map(p=>[p.x,p.v])];
    const W=520,H=270,m={l:46,r:30,t:20,b:28}; const svg=c.svg(W,H);
    const x=d3.scaleLinear().domain([d3.min(all,p=>p[0])-0.15,d3.max(all,p=>p[0])+0.15]).range([m.l,W-m.r]);
    const y=d3.scaleLinear().domain([d3.min(all,p=>p[1])-0.6,d3.max(all,p=>p[1])+0.4]).nice().range([H-m.b,m.t]);
    y.ticks(5).forEach(v=>{ line(svg,m.l,y(v),W-m.r,y(v),"var(--grid)"); txt(svg,m.l-6,y(v)+4,"€"+v.toFixed(0),{"text-anchor":"end"}); });
    const qs=d3.range(Math.ceil((x.domain()[0]-0.125)*4),Math.floor((x.domain()[1]-0.125)*4)+1).map(k=>k/4+0.125);
    qs.forEach(v=>txt(svg,x(v),H-m.b+15,qlab(v).replace(/^20/,"’"),{"text-anchor":"middle"}));
    el("path",{d:d3.line().x(p=>x(p.x)).y(p=>y(p.m2))(pts),fill:"none",stroke:C.rent,"stroke-width":2},svg);
    implied.forEach(p=>{ line(svg,x(p.x),y(p.v),x(p.from.x),y(p.from.m2),C.rent,{"stroke-dasharray":"3 3",opacity:0.7});
      const ci=el("circle",{cx:x(p.x),cy:y(p.v),r:4.5,fill:"var(--surface-1)",stroke:C.rent,"stroke-width":1.5},svg);
      txt(svg,x(p.x),y(p.v)+18,"€"+p.v.toFixed(2),{"text-anchor":"middle"});
      ci.addEventListener("mousemove",ev=>c.showTip(ev,`<b>${qlab(p.x)} (implied)</b><br>€${p.v.toFixed(2)}/m² = ${p.from.q} ÷ (1 ${pp(p.from.yoy)}%)`)); ci.addEventListener("mouseleave",()=>c.hideTip()); });
    pts.forEach(p=>{ const ci=el("circle",{cx:x(p.x),cy:y(p.m2),r:5,fill:C.rent,stroke:"var(--surface-1)","stroke-width":1.5},svg);
      txt(svg,x(p.x),y(p.m2)-10,"€"+p.m2.toFixed(2)+(p.yoy!=null?` (${pp(p.yoy)}%)`:""),{"text-anchor":"middle",class:"lbl","font-weight":600});
      ci.addEventListener("mousemove",ev=>c.showTip(ev,`<b>${p.q}</b><br>€${p.m2.toFixed(2)}/m²${p.yoy!=null?`<br>Year-on-year: ${pp(p.yoy)}%`:""}${p.avg?`<br>Average asking rent: ${eur(p.avg)}`:""}`)); ci.addEventListener("mouseleave",()=>c.hideTip()); });
  });

  await safe(host,"price band butterfly",()=>{
    const bands=rows.map(r=>{ const m=r.other.match(/≤\s*€\s*1,?500[^\d]*?(\d+(?:\.\d+)?)%[^\d]+?(\d+(?:\.\d+)?)%/); return m? {q:r.q,sup:+m[1],resp:+m[2],approx:/[~≈]\s*\d/.test(r.other)} : null; }).filter(Boolean);
    if(!bands.length) throw new Error("no price-band figures found");
    const l=bands[bands.length-1];
    const c=ctx.card(host,{
      headline:`Homes up to €1,500 are ${Math.round(l.sup)}% of listings but draw ${Math.round(l.resp)}% of all responses`,
      sub:"Free-sector listings up to €1,500 a month: share of supply vs. share of tenant responses, Pararius.",
      caption:`Demand piles up at the cheap end: each affordable listing attracts ${(l.resp/l.sup).toFixed(1)}× its 'fair share' of applicants. The cheap end is also shrinking.`});
    const W=520,H=70+bands.length*46,m={l:76,r:20,t:34,b:16}; const svg=c.svg(W,H);
    const mid=(m.l+W-m.r)/2, half=(W-m.r-m.l)/2-10, s=v=>v/50*half;
    txt(svg,mid-12,m.t-14,"← share of listings",{"text-anchor":"end",class:"lbl",fill:C.buy}); txt(svg,mid+12,m.t-14,"share of responses →",{class:"lbl",fill:C.rent});
    [0,25,50].forEach(v=>{ line(svg,mid-s(v),m.t-4,mid-s(v),H-m.b,"var(--grid)"); line(svg,mid+s(v),m.t-4,mid+s(v),H-m.b,"var(--grid)"); });
    bands.forEach((b,i)=>{ const cy=m.t+i*46+6; const g=el("g",{},svg);
      txt(svg,m.l-8,cy+16,b.q,{"text-anchor":"end",class:"lbl"});
      el("rect",{x:mid-s(b.sup)-2,y:cy,width:s(b.sup),height:24,fill:C.buy,rx:3},g); el("rect",{x:mid+2,y:cy,width:s(b.resp),height:24,fill:C.rent,rx:3},g);
      txt(svg,mid-s(b.sup)-8,cy+16,(b.approx?"≈":"")+b.sup+"%",{"text-anchor":"end",class:"lbl","font-weight":600});
      txt(svg,mid+s(b.resp)+8,cy+16,b.resp+"%",{class:"lbl","font-weight":600});
      g.addEventListener("mousemove",ev=>c.showTip(ev,`<b>${b.q}</b><br>Listings ≤ €1,500: ${b.sup}% of supply<br>Responses: ${b.resp}%<br>Over-demand: <b>${(b.resp/b.sup).toFixed(2)}×</b>`)); g.addEventListener("mouseleave",()=>c.hideTip()); });
    line(svg,mid,m.t-4,mid,H-m.b,"var(--axis)");
  });

  await safe(host,"required income",async ()=>{
    const req=rows.map(r=>{ const m=r.other.match(/income\s*≈?\s*€\s*([\d,]+)/i); return m? {q:r.q,v:num(m[1])} : null; }).find(Boolean);
    if(!req) throw new Error("no required-income figure");
    // median GROSS household income (CBS 83932NED, Inkomensbegrippen A043965 = bruto), loaded directly
    const groups=[["1050015","Single-person household"],["1050010","All households"],["1050055","Couples"]];
    const flt=encodeURIComponent("Inkomensbegrippen eq 'A043965' and Inkomensklassen eq 'T001226' and ("+groups.map(g=>`KenmerkenVanHuishoudens eq '${g[0]}'`).join(" or ")+")");
    const j=await getJSON(FEED+"83932NED/TypedDataSet?$format=json&$filter="+flt);
    const v=j.value||[]; const lastY=v.reduce((a,r)=>r.MediaanInkomen_5!=null&&r.Perioden>a?r.Perioden:a,"");
    const inc=groups.map(([k,n])=>{ const r=v.find(r=>trimK(r.KenmerkenVanHuishoudens)===k&&r.Perioden===lastY); return {n,v:r&&r.MediaanInkomen_5!=null? r.MediaanInkomen_5*1000/12 : null}; }).filter(d=>d.v!=null);
    if(!inc.length) throw new Error("income data missing");
    const single=inc[0];
    const c=ctx.card(host,{
      headline:`Renting the average listing takes ≈${eur(req.v)} gross a month — the median single earner makes ${eur(single.v)}, ${Math.round(single.v/req.v*100)}% of that`,
      sub:`Required gross monthly income for the average free-sector listing (Pararius, ${req.q}) vs. median gross household income per month (CBS 83932NED, ${String(lastY).slice(0,4)}).`,
      caption:"Landlords usually ask for a gross income of 3–4× the rent. A typical single person, or a household on one income, simply doesn't qualify for the average free-sector home."});
    const items=[{n:`Required (Pararius ${req.q})`,v:req.v,col:C.rent},...inc.map(d=>({n:"Median: "+d.n.toLowerCase(),v:d.v,col:d.v>=req.v?C.buy:"var(--context)"}))];
    const W=520,H=40+items.length*36,m={l:200,r:60,t:8,b:22}; const svg=c.svg(W,H);
    const x=d3.scaleLinear().domain([0,d3.max(items,d=>d.v)]).nice().range([m.l,W-m.r]);
    x.ticks(5).forEach(t=>{ line(svg,x(t),m.t,x(t),H-m.b,"var(--grid)"); txt(svg,x(t),H-m.b+14,"€"+(t/1000)+"k",{"text-anchor":"middle"}); });
    items.forEach((d,i)=>{ const cy=m.t+6+i*36; const g=el("g",{},svg);
      el("rect",{x:m.l,y:cy,width:x(d.v)-m.l,height:20,fill:d.col,rx:3},g);
      txt(svg,m.l-8,cy+14,d.n,{"text-anchor":"end",class:"lbl"}); txt(svg,x(d.v)+6,cy+14,eur(d.v),{class:"lbl","font-weight":600});
      g.addEventListener("mousemove",ev=>c.showTip(ev,`<b>${esc(d.n)}</b><br>${eur(d.v)} gross / month`)); g.addEventListener("mouseleave",()=>c.hideTip()); });
    line(svg,x(req.v),m.t,x(req.v),H-m.b,C.rent,{"stroke-dasharray":"3 3"});
  });
};

/* ============================================================
   MANUAL — NVM / VGM contract rents
   ============================================================ */
V2.notes[NVM] = "<b>What we found</b>Contract rents rise even faster than asking rents: NVM/VGM agents report <b>+9.4%</b> a year in 2026 Q2 (€19.32/m²), against +7.3% for Pararius asking prices in 2026 Q1. Asking rents still sit roughly 9% above what is signed. Competition is fierce whichever source you use: 25 to 57 responses per listing.";
V2.warnings[NVM] = [
  {level:"warn", text:"Only two quarters, and the €/m² figures are not from the same quarter as Pararius (NVM 2026 Q2 vs. Pararius 2026 Q1), so the asking-vs-contract gap is approximate."},
  {level:"warn", text:"NVM/VGM covers only contracts handled by their member agents (≈2,900 a quarter), a minority of the free sector; the mix of homes can shift between quarters."},
  {level:"warn", text:"'≈45 responses / viewing requests per home' mixes two different measures in one cell; compare with Pararius 'responses per listing' with care."}
];
V2.charts[NVM] = async (M, host, ctx) => {
  const P=ctx.manual(PAR);
  const iQ=colIdx(M,/^Quarter/), iM2=colIdx(M,/per m²/), iYoY=colIdx(M,/YoY/), iNote=colIdx(M,/^Note/);
  const nv=(M.rows||[]).map(r=>({q:r[iQ],x:qx(r[iQ]),m2:num(r[iM2]),yoy:num(r[iYoY]),note:String(r[iNote]||"")}));
  const pr=P? P.rows.map(r=>({q:r[colIdx(P,/^Quarter/)],x:qx(r[colIdx(P,/^Quarter/)]),m2:num(r[colIdx(P,/per m²/)]),yoy:num(r[colIdx(P,/YoY/)]),resp:num(r[colIdx(P,/Responses/)])})) : [];

  await safe(host,"asking vs contract",()=>{
    const A=pr.filter(r=>r.m2!=null), K=nv.filter(r=>r.m2!=null);
    if(!K.length) throw new Error("no NVM €/m² values");
    const impl=s=>s.filter(r=>r.yoy!=null).map(r=>({x:r.x-1,v:r.m2/(1+r.yoy/100)}));
    const ser=[{n:"Asking (Pararius)",c:C.rent,pts:[...impl(A),...A.map(r=>({x:r.x,v:r.m2}))].sort((a,b)=>a.x-b.x)},
               {n:"Contract (NVM/VGM)",c:C.buy,pts:[...impl(K),...K.map(r=>({x:r.x,v:r.m2}))].sort((a,b)=>a.x-b.x)}];
    const a=A[A.length-1], k=K[K.length-1];
    const c=ctx.card(host,{
      headline:`Contract rents rise faster than asking rents (+${k.yoy}% vs. +${a?.yoy}%), yet asking rents still sit ~${a?Math.round((a.m2/k.m2-1)*100):"–"}% higher`,
      sub:"Free sector, € per m² per month. Solid = reported, open = year-earlier level implied by the reported yearly change.",
      caption:"Asking prices are what landlords hope for; contracts are what tenants sign. The gap is narrowing because signed rents are catching up — not because asking rents are falling."});
    const all=ser.flatMap(s=>s.pts);
    const W=520,H=270,m={l:46,r:120,t:18,b:28}; const svg=c.svg(W,H);
    const x=d3.scaleLinear().domain([d3.min(all,p=>p.x)-0.15,d3.max(all,p=>p.x)+0.15]).range([m.l,W-m.r]);
    const y=d3.scaleLinear().domain([d3.min(all,p=>p.v)-0.5,d3.max(all,p=>p.v)+0.5]).nice().range([H-m.b,m.t]);
    y.ticks(5).forEach(v=>{ line(svg,m.l,y(v),W-m.r,y(v),"var(--grid)"); txt(svg,m.l-6,y(v)+4,"€"+v,{"text-anchor":"end"}); });
    d3.range(Math.ceil((x.domain()[0]-0.125)*4),Math.floor((x.domain()[1]-0.125)*4)+1).map(k=>k/4+0.125).forEach(v=>txt(svg,x(v),H-m.b+15,qlab(v).replace(/^20/,"’"),{"text-anchor":"middle"}));
    const reported=new Set([...A,...K].map(r=>r.x+"|"+r.m2));
    ser.forEach(s=>{ el("path",{d:d3.line().x(p=>x(p.x)).y(p=>y(p.v))(s.pts),fill:"none",stroke:s.c,"stroke-width":2,"stroke-dasharray":"4 3"},svg);
      s.pts.forEach(p=>{ const rep=reported.has(p.x+"|"+p.v); const ci=el("circle",{cx:x(p.x),cy:y(p.v),r:5,fill:rep?s.c:"var(--surface-1)",stroke:s.c,"stroke-width":1.5},svg);
        ci.addEventListener("mousemove",ev=>c.showTip(ev,`<b>${esc(s.n)}, ${qlab(p.x)}</b><br>€${p.v.toFixed(2)}/m²${rep?"":" (implied)"}`)); ci.addEventListener("mouseleave",()=>c.hideTip()); });
      const l=s.pts[s.pts.length-1]; txt(svg,x(l.x)+9,y(l.v)+4,s.n,{class:"lbl",fill:s.c,"font-weight":600}); txt(svg,x(l.x)+9,y(l.v)+17,"€"+l.v.toFixed(2),{});
    });
  });

  await safe(host,"competition",()=>{
    const pts=[];
    pr.forEach(r=>{ if(r.resp!=null) pts.push({src:"Pararius",q:r.q,x:r.x,v:r.resp,c:C.rent}); });
    nv.forEach(r=>{ const m=r.note.match(/(\d+)\s*responses/i); if(m) pts.push({src:"NVM/VGM",q:r.q,x:r.x,v:+m[1],c:C.buy}); });
    if(!pts.length) throw new Error("no competition figures");
    pts.sort((a,b)=>a.x-b.x);
    const lo=d3.min(pts,p=>p.v), hi=d3.max(pts,p=>p.v);
    const c=ctx.card(host,{
      headline:`${lo} to ${hi} people chase every free-sector home — depending on who counts`,
      sub:"Responses or viewing requests per listing, as reported by Pararius and NVM/VGM",
      caption:"Every source agrees on dozens of applicants per home, but the three figures use different definitions, so the drop from 57 to 25 is not a reliable trend."});
    const W=520,H=230,m={l:40,r:20,t:24,b:30}; const svg=c.svg(W,H);
    const x=d3.scaleLinear().domain([d3.min(pts,p=>p.x)-0.3,d3.max(pts,p=>p.x)+0.3]).range([m.l,W-m.r]);
    const y=d3.scaleLinear().domain([0,Math.max(60,hi)]).nice().range([H-m.b,m.t]);
    y.ticks(4).forEach(v=>{ line(svg,m.l,y(v),W-m.r,y(v),v===0?"var(--axis)":"var(--grid)"); txt(svg,m.l-6,y(v)+4,v,{"text-anchor":"end"}); });
    pts.forEach(p=>{ const g=el("g",{},svg); const bw=34;
      el("rect",{x:x(p.x)-bw/2,y:y(p.v),width:bw,height:y(0)-y(p.v),fill:p.c,rx:3},g);
      txt(svg,x(p.x),y(p.v)-6,p.v,{"text-anchor":"middle",class:"lbl","font-weight":600});
      txt(svg,x(p.x),H-m.b+14,p.q,{"text-anchor":"middle"}); txt(svg,x(p.x),H-m.b+26,p.src,{"text-anchor":"middle",fill:p.c});
      g.addEventListener("mousemove",ev=>c.showTip(ev,`<b>${p.src}, ${p.q}</b><br>${p.v} per listing`)); g.addEventListener("mouseleave",()=>c.hideTip()); });
  });
};

})();
