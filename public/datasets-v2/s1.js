/* Chapter 01 — v2 story charts. Registers into window.V2 (see datasets.html). */
(function(){
"use strict";
const S1="var(--series-1)", S2="var(--series-2)", S3="var(--series-3)", S4="var(--series-4)", S5="var(--series-5)";
const CTX="var(--context)", GRID="var(--grid)", AXIS="var(--axis)", TP="var(--text-primary)", TS="var(--text-secondary)";
const n0 = v => v==null||isNaN(v) ? "–" : Math.round(v).toLocaleString("en-US");
const n1 = v => v==null||isNaN(v) ? "–" : (+v).toLocaleString("en-US",{maximumFractionDigits:1});
const kk = v => v==null||isNaN(v) ? "–" : (Math.abs(v)>=1000? (v/1000).toLocaleString("en-US",{maximumFractionDigits:Math.abs(v)>=1e5?0:1})+"k" : n0(v));
const yr = k => +String(k).slice(0,4);
function T(p,x,y,s,a={}){ const t=el("text",Object.assign({x,y},a),p); t.textContent=s; return t; }
function L(p,x1,y1,x2,y2,stroke=GRID,a={}){ return el("line",Object.assign({x1,y1,x2,y2,stroke,"stroke-width":1},a),p); }
/* small annotation: leader line + text */
function note(p,x,y,tx,ty,lines,anchor="start"){
  L(p,x,y,tx,ty+(ty<y?4:-10),AXIS);
  [].concat(lines).forEach((s,i)=>T(p,tx,ty+i*13,s,{"text-anchor":anchor,class:i?"":"lbl",style:"font-size:11px"}));
}
function yAxis(svg,y,ticks,x0,x1,fmt){ ticks.forEach(v=>{ L(svg,x0,y(v),x1,y(v),v===0?AXIS:GRID); T(svg,x0-6,y(v)+4,fmt(v),{"text-anchor":"end"}); }); }
function xYears(svg,x,ticks,yb){ ticks.forEach(v=>T(svg,x(v),yb+15,String(v),{"text-anchor":"middle"})); }
/* hover over a series of x positions (svg units); html(i) builds the tip */
function hover(c,svg,W,box,xs,html){
  const cross=L(svg,0,box.y,0,box.y+box.h,AXIS,{opacity:0});
  const ov=el("rect",{x:box.x,y:box.y,width:box.w,height:box.h,fill:"transparent"},svg);
  ov.addEventListener("mousemove",ev=>{ const r=svg.getBoundingClientRect(), sx=(ev.clientX-r.left)/r.width*W;
    let bi=0; xs.forEach((v,i)=>{ if(Math.abs(v-sx)<Math.abs(xs[bi]-sx)) bi=i; });
    cross.setAttribute("x1",xs[bi]); cross.setAttribute("x2",xs[bi]); cross.setAttribute("opacity",1); c.showTip(ev,html(bi)); });
  ov.addEventListener("mouseleave",()=>{ cross.setAttribute("opacity",0); c.hideTip(); });
}
function tipEl(node,c,html){ node.addEventListener("mousemove",ev=>c.showTip(ev,html)); node.addEventListener("mouseleave",()=>c.hideTip()); }
const dot = col => `<i style="background:${col}"></i>`;
const yearRows = (D,f) => { const td=timeDim(D); return (D.raw||[]).filter(r=>per(r[td]).type==="Y" && (!f||f(r))).sort((a,b)=>a[td]<b[td]?-1:1); };

/* ================================================================
   STORY + WARNINGS
   ================================================================ */
V2.stories.s1 = "The Netherlands has built homes in waves. At the 1973 peak it finished <b>157,000 homes in a year</b>; since 2015 it has managed about <b>70,000</b>, and permits only turn into homes slowly. Building has become dearer (costs have about doubled since 2016), but house prices have risen <b>far faster than building costs</b>, so the price of bricks and labour is not the whole story. New homes are getting <b>smaller and more often rented</b>, and land is not really the limit: homes take up <b>7.7% of Dutch land</b>, farms 64%.";

V2.notes["82235NED"] = "<b>A century of building in three charts.</b> The post-war boom peaked in 1973 at 157,000 new homes. Since then output has roughly halved, and every extra million homes has taken longer. Since 2012 the series also counts homes made by splitting and converting buildings. That is why the official <i>housing production</i> figure (82,000 in 2024) is higher than the real growth of the stock (70,400).";
V2.warnings["82235NED"] = [
  {level:"warn", text:"<b>Method break in 2012.</b> The source moved to the BAG register. 'Other additions' jumps from about 8,000 to 42,000–64,000 a year (2012–2013), so housing production and net change before and after 2012 are not like for like. New construction itself is not affected."},
  {level:"warn", text:"<b>Gaps.</b> New construction is empty for 1921–1925. Demolition and other flows are empty for 1940–1944, so war destruction only shows up in the net change (–13,000 in 1940, –21,000 in 1944, –28,000 in 1945). The v1 'Building and demolition' line draws straight across these gaps as if they were data."},
  {level:"warn", text:"<b>Large one-off corrections:</b> –61,308 in 1947, –20,265 in 1960, –32,148 in 1975 and +12,189 in 2008. These are register clean-ups, not real demolition or construction."},
  {level:"warn", text:"The page's text quotes '82k net additions in 2024'. That is <i>housing production</i> (new construction plus conversions, before demolition). The net growth of the stock in 2024 was <b>70,420</b>."}
];

V2.notes["86098ENG"] = "<b>The pipeline is filling up, the tap is not.</b> Permits rose to a record in 2024–2026, but finished homes have stayed close to 70,000 a year since 2019. Starts fell by a fifth in 2023. Since 2015, about 120,000 more homes have been permitted than completed.";
V2.warnings["86098ENG"] = [
  {level:"bad", text:"<b>June 2026 permits = 29,756</b>, about 3–4× a normal month (z-score ≈ 9). It is probably an administrative batch or a single very large plan. It inflates every 12-month and year-to-date permit total for 2026; treat '2026 is a record year for permits' with caution."},
  {level:"warn", text:"<b>'Construction started' is below 'completed' in every year 2015–2025</b> (by 700 to 24,800 a year). About 12,000–17,500 completions a year never had a recorded start ('new construction, no construction started'). Starts are therefore undercounted, and the v1 pipeline chart makes it look as though more homes are finished than started."},
  {level:"warn", text:"Withdrawals spike in 2016 (25,008, of which 8,217 in October alone). This looks like a register clean-up, and it is why net growth dips in 2016."},
  {level:"warn", text:"For 2015–2018, demolition here is 1,000–2,000 a year higher than in table 82235NED (e.g. 2016: 12,139 vs 10,138), although the stock totals agree. The two tables come from different vintages of the source."},
  {level:"warn", text:"The card text says 'net additions per year (82k in 2024)'. In this table the stock balance for 2024 is <b>70,392</b>. 82k is the housing-production figure from table 82235NED, which is before demolition."}
];

V2.notes["80334ENG"] = "<b>Building costs explain part of the price rise, not most of it.</b> Since 1996 the cost of building a new home has risen 2.4×, about in line with inflation plus a bit. House prices have risen 4.6×. Costs fell for eight years after 2008, then rose about 70% from 2016 to 2025.";
V2.warnings["80334ENG"] = [
  {level:"warn", text:"The series is <b>linked from separate older series</b> (council housing only until 1991, permit-based from 1995), so CBS calls it an estimate. Before about 1950 the index is below 10 and rounded to one decimal, so early year-on-year changes are coarse: 1916, 1935, 1937 and 1940 differ from the published % change by 4–5 points."},
  {level:"warn", text:"The last four quarters are provisional. In December 2025 CBS corrected a calculation error and revised the index by several points from 2023 onwards. Excluding VAT is only available from 1969."},
  {level:"warn", text:"v1 draws the 1914–2025 index on a linear axis that starts at zero, so everything before about 1970 is a flat line. A log scale shows the real rate of change."}
];

V2.notes["85728ENG"] = "<b>A relay of cost shocks.</b> Building materials spiked first: +18% in a year by April 2022. They then went flat through 2023–2024, while wages took over with increases of up to 9% a year in 2025. The input index excludes land, profit and overheads.";
V2.warnings["85728ENG"] = [
  {level:"warn", text:"Provisional: wages and total costs are final only up to 2025, and materials up to May 2026. In November 2025 the method was improved and some figures were revised by up to 0.4 points."}
];

V2.notes["86084NED"] = "<b>New homes are smaller, more often apartments and more often rented.</b> In 2024, homes of 50–75 m² overtook 100–150 m² as the most common size of new build. Corporations built 58% more than in 2018, while new owner-occupied homes fell by a fifth. Conversions of offices and shops into homes are drying up.";
V2.warnings["86084NED"] = [
  {level:"warn", text:"The rent-band rows (up to / above the liberalisation threshold) are <b>empty for 2024</b> and rounded to hundreds in other years; some cells are missing (e.g. 2018 and 2023 conversions above the threshold)."},
  {level:"warn", text:"The WOZ value is <b>unknown for 31% of 2018 new builds</b> (20,410 of 66,310) and for 4% in 2024. Shifts between WOZ bands before about 2021 are partly just better coverage."},
  {level:"warn", text:"Counts are homes still present at 31 December, which is slightly different from the completion counts in 86098ENG (2024: 68,495 vs 68,970)."}
];

V2.notes["37105ENG"] = "<b>We build denser than before.</b> Between 1977 and 2017 the number of homes rose 69%, but residential land rose only 29%: from about 25 to 32 homes per hectare of residential land. Farmland shrank by 2,068 km², and housing took about a quarter of that.";
V2.warnings["37105ENG"] = [
  {level:"bad", text:"<b>v1 divides by 'total surface' including water.</b> Total surface jumps from 37,334 to 41,543 km² between 1985 and 1996 because CBS started counting more water (tidal and large inland water). Only water grew. As a result the v1 built-up share falls artificially in 1989, and provinces with a lot of water (Fryslân, Noord-Holland, Flevoland, Zeeland) look far less built up than they are. Example: Fryslân is 3.2% built up 'of total surface' but 5.5% of its land. The v2 charts use land area (total minus water)."},
  {level:"bad", text:"<b>Series break in 1977.</b> Residential land drops from 2,233 km² (1976) to 1,871 km² (1977), and transport jumps from 742 to 1,269 km², because the categories were redefined. v1 draws one continuous line through it. v2 starts in 1977."},
  {level:"warn", text:"Only 9 survey years (1977, 1979 … 2015, 2017) have the full set of categories. The table stops in 2017; the 2022 figures (86211NED) use a new method and are not directly comparable."}
];

V2.notes["86211NED"] = "<b>Land is not the bottleneck it seems.</b> Homes and their gardens and streets take up 7.7% of Dutch land, about one eighth of the area used by farming. At today's average density, the whole 384,000-home shortage would need about 12,000 ha, which is less than the land already marked as building site.";
V2.warnings["86211NED"] = [
  {level:"warn", text:"v1's first bar chart shows 'Semi-built-up land' and 'Building sites' as separate bars, but building sites are <b>part of</b> semi-built-up land, so 0.6% is counted twice. Retail, public and socio-cultural land (1.2%) is left out."},
  {level:"warn", text:"2022 is a single year under the new method. Residential land (2,581 km²) cannot be compared directly with 2,414 km² in 2017 (37105ENG)."},
  {level:"warn", text:"The density used here (homes per ha of residential land) is a national average (≈31.5 homes/ha, stock at end of 2022). City districts reach 100+ homes/ha, villages 15–20."}
];

/* ================================================================
   82235NED — housing stock since 1921
   ================================================================ */
V2.charts["82235NED"] = async (D, host, ctx) => {
  const td=timeDim(D), rows=yearRows(D);
  const NB=fieldLike(D,/^Nieuwbouw/), SL=fieldLike(D,/^Sloop/), SA=fieldLike(D,/^SaldoVoorraad/), EI=fieldLike(D,/^EindstandVoorraad/),
        OT=fieldLike(D,/^OverigeToevoeging/), OO=fieldLike(D,/^OverigeOnttrekking/), WB=fieldLike(D,/^Woningbouw/);
  if(!rows.length||!NB) return;
  const data=rows.map(r=>({y:yr(r[td]), nb:r[NB], sl:r[SL], sa:r[SA], ei:r[EI]!=null?r[EI]*1000:null, ot:r[OT], oo:r[OO], wb:WB?r[WB]:null}));
  const last=data[data.length-1], peak=data.reduce((a,b)=>(b.nb||0)>(a.nb||0)?b:a);

  /* 1. diverging columns: built above, demolished below */
  { const c=ctx.card(host,{wide:true,
      headline:`The Dutch built ${n0(peak.nb)} homes in ${peak.y}. In ${last.y} they built ${n0(last.nb)}, ${last.nb<peak.nb/2?"less than half":"about half"} as many`,
      sub:"New homes built (up) and homes demolished (down) per year, Netherlands, "+data[0].y+"–"+last.y,
      caption:"Rebuilding after the war and the baby boom drove a 25-year building boom. Since the 1980s output has slowly drifted down, and the 2008 crisis pushed it to its lowest level since 1948."});
    const W=1000,H=330,m={l:56,r:16,t:22,b:28}, svg=c.svg(W,H);
    const x=d3.scaleBand().domain(data.map(d=>d.y)).range([m.l,W-m.r]).padding(0.15);
    const ymax=d3.max(data,d=>d.nb||0), ymin=-d3.max(data,d=>d.sl||0);
    const y=d3.scaleLinear().domain([ymin*1.1,ymax*1.08]).range([H-m.b,m.t]);
    yAxis(svg,y,y.ticks(6),m.l,W-m.r,v=>kk(Math.abs(v)));
    el("rect",{x:x(1940),y:m.t,width:x(1945)+x.bandwidth()-x(1940),height:H-m.t-m.b,fill:CTX,opacity:.18},svg);
    data.forEach(d=>{
      if(d.nb!=null) el("rect",{x:x(d.y),y:y(d.nb),width:x.bandwidth(),height:y(0)-y(d.nb),fill:d.y===peak.y||d.y===last.y?S1:"var(--series-1)",opacity:d.y===peak.y||d.y===last.y?1:.55},svg);
      if(d.sl!=null) el("rect",{x:x(d.y),y:y(0),width:x.bandwidth(),height:y(-d.sl)-y(0),fill:S2,opacity:.75},svg);
    });
    xYears(svg,v=>x(v)+x.bandwidth()/2,data.map(d=>d.y).filter(v=>v%10===0),H-m.b);
    T(svg,m.l+4,y(ymax*0.97),"Built",{class:"lbl",fill:S1}); T(svg,m.l+4,y(ymin*0.85),"Demolished",{class:"lbl"});
    note(svg,x(peak.y)+x.bandwidth()/2,y(peak.nb),x(peak.y)+40,y(peak.nb)+4,[`${peak.y}: ${n0(peak.nb)}`,"all-time peak"]);
    T(svg,x(1942)+x.bandwidth()/2,m.t+10,"WWII",{"text-anchor":"middle"});
    const s39=data.find(d=>d.y===1939), s46=data.find(d=>d.y===1946);
    if(s39&&s46&&s39.ei&&s46.ei) note(svg,x(1944),y(0)+2,x(1944)-6,y(ymin*0.55),[`1939–46: stock shrank`,`by ≈${n0(s39.ei-s46.ei)} homes`],"end");
    const low=data.filter(d=>d.y>=2009&&d.y<=2016&&d.nb!=null).reduce((a,b)=>b.nb<a.nb?b:a,{nb:1e9});
    if(low.y) note(svg,x(low.y)+x.bandwidth()/2,y(low.nb),x(low.y)-30,y(low.nb)-58,[`${low.y}: ${n0(low.nb)}`,"crisis low"],"end");
    note(svg,x(last.y)+x.bandwidth()/2,y(last.nb),x(last.y)-4,y(last.nb)-34,[`${last.y}: ${n0(last.nb)}`],"end");
    hover(c,svg,W,{x:m.l,y:m.t,w:W-m.l-m.r,h:H-m.t-m.b},data.map(d=>x(d.y)+x.bandwidth()/2),i=>{const d=data[i];
      return `<b>${d.y}</b><br>${dot(S1)}Built: <b>${n0(d.nb)}</b><br>${dot(S2)}Demolished: <b>${n0(d.sl)}</b><br>Net change in stock: <b>${d.sa>0?"+":""}${n0(d.sa)}</b>`;});
  }

  /* 2. million milestones */
  { const ms=[]; for(let mil=2; mil<=9; mil++){ const d=data.find(d=>d.ei!=null&&d.ei>=mil*1e6); if(d) ms.push({mil,y:d.y}); }
    if(ms.length>=3){
      const pace=d3.mean(data.slice(-5),d=>d.sa)||70000, nextM=Math.floor(last.ei/1e6)+1, eta=Math.round(last.y+(nextM*1e6-last.ei)/pace);
      const gaps=ms.slice(1).map((d,i)=>({mil:d.mil,yrs:d.y-ms[i].y}));
      const lastGap=gaps[gaps.length-1], fastest=gaps.reduce((a,b)=>b.yrs<a.yrs?b:a);
      const c=ctx.card(host,{headline:`The ${lastGap.mil}${["","st","nd","rd"][lastGap.mil]||"th"} million homes took ${lastGap.yrs} years; at its fastest a million took ${fastest.yrs}`,
        sub:`Year the housing stock first passed each million (end of year). Dashed: ${nextM} million at the ${n0(pace)}/year pace of the last 5 years.`,
        caption:`The stock grew from ${(data[0].ei/1e6).toFixed(2)} million homes at the end of ${data[0].y} to ${(last.ei/1e6).toFixed(2)} million at the end of ${last.y}. At today's pace the ${nextM} millionth home arrives around ${eta}.`});
      const W=520,H=210,m={l:24,r:24,t:40,b:40}, svg=c.svg(W,H);
      const x=d3.scaleLinear().domain([ms[0].y-4,eta+3]).range([m.l,W-m.r]), yb=H-m.b-20;
      L(svg,m.l,yb,W-m.r,yb,AXIS);
      ms.forEach((d,i)=>{ el("circle",{cx:x(d.y),cy:yb,r:5,fill:S1},svg); T(svg,x(d.y),yb+18,String(d.y),{"text-anchor":"middle"});
        T(svg,x(d.y),yb-12,d.mil+"M",{"text-anchor":"middle",class:"lbl"});
        if(i){ const g=gaps[i-1], mid=(x(ms[i-1].y)+x(d.y))/2; const hh=Math.max(10,g.yrs*3.2);
          el("path",{d:`M${x(ms[i-1].y)+6},${yb-26} Q${mid},${yb-26-hh} ${x(d.y)-6},${yb-26}`,fill:"none",stroke:g===fastest?S3:CTX,"stroke-width":1.5},svg);
          T(svg,mid,yb-30-hh/2-2,g.yrs+" yrs",{"text-anchor":"middle",fill:g===lastGap?TP:TS,style:"font-size:10.5px"}); }
        const node=el("circle",{cx:x(d.y),cy:yb,r:12,fill:"transparent"},svg); tipEl(node,c,`<b>${d.mil} million homes</b><br>first passed in ${d.y}`); });
      el("line",{x1:x(ms[ms.length-1].y)+6,y1:yb,x2:x(eta),y2:yb,stroke:S1,"stroke-dasharray":"3 3","stroke-width":1.5},svg);
      el("circle",{cx:x(eta),cy:yb,r:5,fill:"var(--surface-1)",stroke:S1,"stroke-width":1.5},svg);
      T(svg,x(eta),yb-12,nextM+"M?",{"text-anchor":"middle",class:"lbl"}); T(svg,x(eta),yb+18,"≈"+eta,{"text-anchor":"middle"});
    }
  }

  /* 3. what 'housing production' really adds, 2000–latest */
  { const rec=data.filter(d=>d.y>=2000&&d.nb!=null);
    const l=rec[rec.length-1], prod=l.wb!=null?l.wb:(l.nb+(l.ot||0)-(l.oo||0)), lost=(l.sl||0);
    const c=ctx.card(host,{headline:`In ${l.y}, ${n0(prod)} homes were added, but ${n0(lost)} were demolished: the stock grew by ${n0(l.sa)}`,
      sub:"Homes added and removed per year, Netherlands. Stacked: new construction + other additions (conversions, splits) above, demolition + other withdrawals below",
      caption:"Since the 2012 switch to the BAG register, conversions and splits add a large extra stream. The '82,000 homes built in 2024' figure includes them, while demolition takes about 10,000 a year back off."});
    const W=520,H=300,m={l:50,r:12,t:16,b:28}, svg=c.svg(W,H);
    const x=d3.scaleBand().domain(rec.map(d=>d.y)).range([m.l,W-m.r]).padding(0.18);
    const up=d=>d.nb+(d.ot||0), dn=d=>(d.sl||0)+(d.oo||0);
    const y=d3.scaleLinear().domain([-d3.max(rec,dn)*1.15,d3.max(rec,up)*1.08]).range([H-m.b,m.t]);
    yAxis(svg,y,y.ticks(6),m.l,W-m.r,v=>kk(Math.abs(v)));
    rec.forEach(d=>{ const X=x(d.y), w=x.bandwidth();
      el("rect",{x:X,y:y(d.nb),width:w,height:y(0)-y(d.nb),fill:S1},svg);
      if(d.ot) el("rect",{x:X,y:y(d.nb+d.ot),width:w,height:y(d.nb)-y(d.nb+d.ot),fill:S3},svg);
      if(d.sl) el("rect",{x:X,y:y(0),width:w,height:y(-d.sl)-y(0),fill:S2},svg);
      if(d.oo) el("rect",{x:X,y:y(-d.sl),width:w,height:y(-d.sl-d.oo)-y(-d.sl),fill:CTX},svg);
      el("circle",{cx:X+w/2,cy:y(d.sa),r:2.6,fill:TP},svg); });
    xYears(svg,v=>x(v)+x.bandwidth()/2,rec.map(d=>d.y).filter(v=>v%5===0),H-m.b);
    if(x(2012)!=null){ L(svg,x(2012)-2,m.t,x(2012)-2,H-m.b,AXIS,{"stroke-dasharray":"2 3"}); T(svg,x(2012)+2,m.t+8,"2012: BAG register",{style:"font-size:10.5px"}); }
    T(svg,m.l+4,y(d3.max(rec,up)*0.98),"New construction",{class:"lbl",fill:S1});
    const o13=rec.find(d=>d.y===2013); if(o13) T(svg,x(2013)+x.bandwidth()+3,y(o13.nb+o13.ot)+8,"conversions & splits",{fill:S3,style:"font-size:10.5px"});
    T(svg,m.l+4,y(-d3.max(rec,dn)*1.05),"Demolished · other withdrawals",{style:"font-size:10.5px"});
    T(svg,W-m.r,m.t+8,"● net change",{"text-anchor":"end",style:"font-size:10.5px"});
    hover(c,svg,W,{x:m.l,y:m.t,w:W-m.l-m.r,h:H-m.t-m.b},rec.map(d=>x(d.y)+x.bandwidth()/2),i=>{const d=rec[i];
      return `<b>${d.y}</b><br>${dot(S1)}New construction: <b>${n0(d.nb)}</b><br>${dot(S3)}Other additions: <b>${n0(d.ot)}</b><br>${dot(S2)}Demolished: <b>${n0(d.sl)}</b><br>${dot(CTX)}Other withdrawals: <b>${n0(d.oo)}</b><br>Net change: <b>${n0(d.sa)}</b>`;});
  }
};

/* ================================================================
   86098ENG — lifecycle of dwellings, monthly
   ================================================================ */
V2.charts["86098ENG"] = async (D, host, ctx) => {
  const td=timeDim(D);
  const PM=fieldLike(D,/^BuildingPermitsNewConstruction/), ST=fieldLike(D,/^ConstructionStarted_/)||"ConstructionStarted_3", NC=fieldLike(D,/^NewConstructionTotal/),
        CA=fieldLike(D,/^CanceledNewConstruction/);
  const M=(D.raw||[]).filter(r=>per(r[td]).type==="M").sort((a,b)=>a[td]<b[td]?-1:1);
  const Y=yearRows(D);
  if(M.length<13||!PM||!NC) return;
  const MN=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  const mlab=k=>MN[+String(k).slice(6,8)-1]+" "+String(k).slice(0,4);

  /* 1. rolling 12-month sums */
  { const roll=[]; for(let i=11;i<M.length;i++){ const w=M.slice(i-11,i+1); roll.push({k:M[i][td], x:per(M[i][td]).x,
      pm:d3.sum(w,r=>r[PM]), st:d3.sum(w,r=>r[ST]), nc:d3.sum(w,r=>r[NC])}); }
    const l=roll[roll.length-1], stLow=roll.filter(d=>d.x>=2022).reduce((a,b)=>b.st<a.st?b:a);
    const spike=M.reduce((a,b)=>(b[PM]||0)>(a[PM]||0)?b:a), medPM=d3.median(M,r=>r[PM]);
    const c=ctx.card(host,{wide:true,
      headline: (()=>{ const inWin=M.slice(-12).includes(spike)&&spike[PM]>3*medPM, adj=inWin? l.pm-spike[PM]+medPM : l.pm;
        return `Permits climbed to ${kk(adj)} a year${inWin?" (even without one freak month)":""}, but finished homes are stuck near ${kk(l.nc)}`; })(),
      sub:`Rolling 12-month totals of new homes, Netherlands, monthly to ${mlab(l.k)}`,
      caption:`Starts fell to ${kk(stLow.st)} a year in ${mlab(stLow.k)}, after rising interest rates and costs, and have since recovered. A permit is a promise, not a home: completions have not moved since 2019.`});
    const W=1000,H=300,m={l:56,r:110,t:16,b:28}, svg=c.svg(W,H);
    const x=d3.scaleLinear().domain([roll[0].x,l.x]).range([m.l,W-m.r]);
    const y=d3.scaleLinear().domain([0,d3.max(roll,d=>Math.max(d.pm,d.st,d.nc))*1.05]).nice().range([H-m.b,m.t]);
    yAxis(svg,y,y.ticks(6),m.l,W-m.r,kk);
    xYears(svg,x,d3.range(Math.ceil(roll[0].x),Math.floor(l.x)+1),H-m.b);
    const ser=[["pm","Permits",S2],["st","Started",S4],["nc","Completed",S1]];
    ser.forEach(([k,nm,col])=>{ el("path",{d:d3.line().x(d=>x(d.x)).y(d=>y(d[k]))(roll),fill:"none",stroke:col,"stroke-width":2.2},svg);
      el("circle",{cx:x(l.x),cy:y(l[k]),r:3.5,fill:col},svg); });
    const ends=ser.map(([k,nm,col])=>({nm,col,v:l[k],yy:y(l[k])})).sort((a,b)=>a.yy-b.yy); let prev=-99;
    ends.forEach(e=>{ const yy=Math.max(e.yy,prev+13); T(svg,x(l.x)+8,yy+4,`${e.nm} ${kk(e.v)}`,{class:"lbl",fill:e.col}); prev=yy; });
    note(svg,x(stLow.x),y(stLow.st),x(stLow.x)-8,y(stLow.st)+34,["Starts slump",kk(stLow.st)+"/yr"],"end");
    if(spike[PM]>3*medPM){ const sx=per(spike[td]).x; const rp=roll.find(d=>d.k===spike[td]);
      if(rp) note(svg,x(sx),y(rp.pm),x(sx)-10,m.t+10,[`${mlab(spike[td])}: ${n0(spike[PM])} permits`,"in one month (≈"+Math.round(spike[PM]/medPM)+"× normal)"],"end"); }
    hover(c,svg,W,{x:m.l,y:m.t,w:W-m.l-m.r,h:H-m.t-m.b},roll.map(d=>x(d.x)),i=>{const d=roll[i];
      return `<b>12 months to ${mlab(d.k)}</b><br>${dot(S2)}Permits: <b>${n0(d.pm)}</b><br>${dot(S4)}Started: <b>${n0(d.st)}</b><br>${dot(S1)}Completed: <b>${n0(d.nc)}</b>`;});
  }

  /* 2. cumulative paper homes */
  if(Y.length>=3){ let cg=0, cc=0; const cum=Y.map(r=>{ cg+=(r[PM]||0)-(r[NC]||0); cc+=(r[CA]||0); return {y:yr(r[td]),g:cg,c:cc}; });
    const l=cum[cum.length-1];
    const c=ctx.card(host,{headline:`Since ${cum[0].y}, ${kk(l.g)} more homes were permitted than finished`,
      sub:`Cumulative permits minus completions, and cumulative cancelled plans, Netherlands, ${cum[0].y}–${l.y}`,
      caption:`Not every permit becomes a home: ${kk(l.c)} planned homes were cancelled over the same years. Even so, the gap keeps widening, because permits run ahead of what builders finish.`});
    const W=520,H=280,m={l:50,r:80,t:16,b:28}, svg=c.svg(W,H);
    const x=d3.scaleLinear().domain([cum[0].y,l.y]).range([m.l,W-m.r]);
    const y=d3.scaleLinear().domain([Math.min(0,d3.min(cum,d=>d.g)),d3.max(cum,d=>Math.max(d.g,d.c))*1.08]).nice().range([H-m.b,m.t]);
    yAxis(svg,y,y.ticks(5),m.l,W-m.r,kk); xYears(svg,x,cum.map(d=>d.y).filter((v,i)=>i%2===0),H-m.b);
    el("path",{d:d3.area().x(d=>x(d.y)).y0(y(0)).y1(d=>y(d.g))(cum),fill:S2,opacity:.18},svg);
    el("path",{d:d3.line().x(d=>x(d.y)).y(d=>y(d.g))(cum),fill:"none",stroke:S2,"stroke-width":2.2},svg);
    el("path",{d:d3.line().x(d=>x(d.y)).y(d=>y(d.c))(cum),fill:"none",stroke:CTX,"stroke-width":2,"stroke-dasharray":"4 3"},svg);
    T(svg,x(l.y)+6,y(l.g)+4,"Permitted, not",{class:"lbl",fill:S2}); T(svg,x(l.y)+6,y(l.g)+17,"finished "+kk(l.g),{class:"lbl",fill:S2});
    T(svg,x(l.y)+6,y(l.c)+4,"Cancelled "+kk(l.c),{});
    hover(c,svg,W,{x:m.l,y:m.t,w:W-m.l-m.r,h:H-m.t-m.b},cum.map(d=>x(d.y)),i=>{const d=cum[i];
      return `<b>${cum[0].y}–${d.y}</b><br>${dot(S2)}Permitted minus finished: <b>${n0(d.g)}</b><br>${dot(CTX)}Cancelled: <b>${n0(d.c)}</b>`;});
  }

  /* 3. waterfall of the latest full year */
  { const r=Y[Y.length-1]; if(r){
    const g=re=>{ const f=fieldLike(D,re); return f&&r[f]!=null?r[f]:0; };
    const steps=[["New construction",g(/^NewConstructionTotal/)],["Splits & additions",g(/^AdditionsTotal/)],["Non-housing → homes",g(/^ChangeOfUseFunctionPositive/)],["Other +",g(/^OtherStockMutationPositive/)+g(/^CorrectionToPreviousStockPositive/)],
      ["Demolished",-g(/^Demolition/)],["Other withdrawals",-g(/^Withdrawals/)],["Homes → non-housing",-g(/^ChangeOfUseFunctionNegative/)],["Other −",-(g(/^OtherStockMutationNegative/)+g(/^CorrectionToPreviousStockNegative/))]];
    const net=g(/^StockBalance/), add=d3.sum(steps.filter(s=>s[1]>0),s=>s[1]), rem=-d3.sum(steps.filter(s=>s[1]<0),s=>s[1]);
    const Yr=yr(r[td]);
    const c=ctx.card(host,{headline:`${Yr}: ${kk(add)} homes added, ${kk(rem)} lost, so the stock grew by ${kk(net)}`,
      sub:`Flows into and out of the housing stock in ${Yr}, Netherlands. Bars float from the running total.`,
      caption:`About 1 in 5 added homes is not new construction: it comes from splitting homes, adding units or converting offices and shops. Demolition removes about one home for every seven built.`});
    const W=520,H=300,m={l:120,r:56,t:10,b:30}, svg=c.svg(W,H);
    const all=[...steps,["Net growth",net]];
    let run=0; const bars=all.map(([nm,v],i)=>{ if(i===all.length-1) return {nm,v,a:0,b:v,tot:true}; const a=run; run+=v; return {nm,v,a,b:run}; });
    const x=d3.scaleLinear().domain([0,d3.max(bars,b=>Math.max(b.a,b.b))*1.05]).nice().range([m.l,W-m.r]);
    const y=d3.scaleBand().domain(bars.map(b=>b.nm)).range([m.t,H-m.b]).padding(0.25);
    x.ticks(5).forEach(v=>{ L(svg,x(v),m.t,x(v),H-m.b,v===0?AXIS:GRID); T(svg,x(v),H-m.b+15,kk(v),{"text-anchor":"middle"}); });
    bars.forEach((b,i)=>{ const x0=x(Math.min(b.a,b.b)), w=Math.max(1,Math.abs(x(b.b)-x(b.a)));
      const col=b.tot?TP:b.v>=0?S1:S2;
      const rect=el("rect",{x:x0,y:y(b.nm),width:w,height:y.bandwidth(),fill:col,opacity:b.tot?.85:1},svg);
      if(i<bars.length-1&&i<bars.length-2) L(svg,x(b.b),y(b.nm)+y.bandwidth(),x(b.b),y(bars[i+1].nm),AXIS,{"stroke-dasharray":"2 2"});
      T(svg,m.l-8,y(b.nm)+y.bandwidth()/2+4,b.nm,{"text-anchor":"end",class:b.tot?"lbl":""});
      T(svg,x(Math.max(b.a,b.b))+5,y(b.nm)+y.bandwidth()/2+4,(b.v>0&&!b.tot?"+":"")+n0(b.v),{class:"lbl",style:"font-size:10.5px"});
      tipEl(rect,c,`<b>${esc(b.nm)}</b><br>${b.v>0?"+":""}${n0(b.v)} homes in ${Yr}`); });
  }}
};

/* ================================================================
   80334ENG — building costs since 1914
   ================================================================ */
V2.charts["80334ENG"] = async (D, host, ctx) => {
  const td=timeDim(D), IX=fieldLike(D,/^Indices_1/), YY=fieldLike(D,/^ChangesComparedToOneYearEarlier_2/);
  if(!IX) return;
  const Y=yearRows(D,r=>r[IX]!=null).map(r=>({y:yr(r[td]),v:r[IX],ch:YY?r[YY]:null}));
  const Q=(D.raw||[]).filter(r=>per(r[td]).type==="Q"&&r[IX]!=null).sort((a,b)=>a[td]<b[td]?-1:1);

  /* 1. costs vs house prices vs CPI, 1996=100 */
  try{
    const [H,C]=await Promise.all([ctx.need("85773ENG"),ctx.need("83131ENG")]);
    const hf=fieldLike(H,/^PriceIndexSellingPrices/), cf=fieldLike(C,/^CPI_1/);
    const hy=Object.fromEntries(yearRows(H,r=>r[hf]!=null).map(r=>[yr(r[timeDim(H)]),r[hf]]));
    const cy=Object.fromEntries(yearRows(C,r=>r[cf]!=null).map(r=>[yr(r[timeDim(C)]),r[cf]]));
    const by=Object.fromEntries(Y.map(d=>[d.y,d.v]));
    const yrs=Object.keys(by).map(Number).filter(y=>hy[y]!=null&&cy[y]!=null).sort((a,b)=>a-b);
    if(yrs.length>5){
      const b0=yrs[0], end=yrs[yrs.length-1];
      const ser=[["Home prices",hy,S2],["Building costs",by,S1],["Consumer prices",cy,CTX]].map(([nm,o,col])=>({nm,col,pts:yrs.map(y=>[y,o[y]/o[b0]*100])}));
      const mult=s=>s.pts[s.pts.length-1][1]/100;
      const c=ctx.card(host,{wide:true,
        headline:`Since ${b0}, home prices rose ${mult(ser[0]).toFixed(1)}×, building costs ${mult(ser[1]).toFixed(1)}× and everyday prices ${mult(ser[2]).toFixed(1)}×`,
        sub:`Index, ${b0} = 100. Existing owner-occupied homes (85773ENG), output price of new dwellings incl. VAT (this table), consumer price index (83131ENG). Yearly to ${end}.`,
        caption:"Building a home did get dearer than inflation, but house prices ran much further ahead. The gap is land, scarcity and cheap mortgages, not bricks and labour."});
      const W=1000,H2=300,m={l:46,r:150,t:14,b:28}, svg=c.svg(W,H2);
      const x=d3.scaleLinear().domain([b0,end]).range([m.l,W-m.r]);
      const y=d3.scaleLinear().domain([0,d3.max(ser,s=>d3.max(s.pts,p=>p[1]))*1.05]).nice().range([H2-m.b,m.t]);
      yAxis(svg,y,y.ticks(6),m.l,W-m.r,n0); xYears(svg,x,yrs.filter(v=>v%4===0),H2-m.b);
      L(svg,m.l,y(100),W-m.r,y(100),AXIS);
      el("path",{d:d3.area().x(p=>x(p[0])).y0((p,i)=>y(ser[1].pts[i][1])).y1(p=>y(p[1]))(ser[0].pts),fill:S2,opacity:.1},svg);
      ser.forEach(s=>{ el("path",{d:d3.line().x(p=>x(p[0])).y(p=>y(p[1]))(s.pts),fill:"none",stroke:s.col,"stroke-width":s.col===CTX?1.8:2.4},svg);
        const lp=s.pts[s.pts.length-1]; el("circle",{cx:x(lp[0]),cy:y(lp[1]),r:3.5,fill:s.col},svg);
        T(svg,x(lp[0])+8,y(lp[1])+4,`${s.nm} ${mult(s).toFixed(1)}×`,{class:"lbl",fill:s.col===CTX?TS:s.col}); });
      const mid=yrs[Math.floor(yrs.length*0.62)], i=yrs.indexOf(mid);
      T(svg,x(mid),(y(ser[0].pts[i][1])+y(ser[1].pts[i][1]))/2+4,"the gap: not explained by building costs",{"text-anchor":"middle",fill:S2,style:"font-size:11px"});
      hover(c,svg,W,{x:m.l,y:m.t,w:W-m.l-m.r,h:H2-m.t-m.b},yrs.map(x),j=>`<b>${yrs[j]}</b>`+ser.map(s=>`<br>${dot(s.col)}${s.nm}: <b>${n0(s.pts[j][1])}</b>`).join(""));
    }
  }catch(e){ console.warn("s1 80334 compare",e); }

  /* 2. log-scale century */
  { const f=Y[0], l=Y[Y.length-1], lq=Q[Q.length-1];
    const c=ctx.card(host,{headline:`Building a home costs about ${n0(l.v/f.v)} times what it did in ${f.y}`,
      sub:`Output price index of new dwellings incl. VAT (2000 = 100), yearly ${f.y}–${l.y}. Log scale: equal steps are equal % changes.`,
      caption:`Most of the rise came in two inflation waves: around both world wars, and 1965–1980. Costs then fell for years after 2008, before the fastest climb in 40 years from 2016.${lq?` Latest quarter (${label(D,td,lq[td])}): ${n1(lq[IX])}.`:""}`});
    const W=520,H=300,m={l:40,r:14,t:14,b:28}, svg=c.svg(W,H);
    const x=d3.scaleLinear().domain([f.y,l.y]).range([m.l,W-m.r]);
    const y=d3.scaleLog().domain([d3.min(Y,d=>d.v)*0.8,d3.max(Y,d=>d.v)*1.2]).range([H-m.b,m.t]);
    [1,2,5,10,20,50,100,200].filter(v=>v>=y.domain()[0]&&v<=y.domain()[1]).forEach(v=>{ L(svg,m.l,y(v),W-m.r,y(v),v===100?AXIS:GRID); T(svg,m.l-6,y(v)+4,String(v),{"text-anchor":"end"}); });
    xYears(svg,x,[1920,1940,1960,1980,2000,2020].filter(v=>v>=f.y&&v<=l.y),H-m.b);
    el("path",{d:d3.line().x(d=>x(d.y)).y(d=>y(d.v))(Y),fill:"none",stroke:S1,"stroke-width":2.2},svg);
    const at=yy=>Y.find(d=>d.y===yy);
    const a40=at(1940), a08=at(2008), a16=at(2016);
    if(a40) note(svg,x(1940),y(a40.v),x(1940)-6,y(a40.v)-40,["1940: +"+n0(a40.ch)+"%","in one year"],"end");
    if(a08&&a16) note(svg,x(2012),y(at(2012)?.v||a16.v),x(2012)-10,y(a16.v)+38,["2008–16:",`−${n0((1-a16.v/a08.v)*100)}%`],"end");
    el("circle",{cx:x(l.y),cy:y(l.v),r:3.5,fill:S1},svg);
    hover(c,svg,W,{x:m.l,y:m.t,w:W-m.l-m.r,h:H-m.t-m.b},Y.map(d=>x(d.y)),i=>`<b>${Y[i].y}</b><br>Index: <b>${n1(Y[i].v)}</b>${Y[i].ch!=null?`<br>vs year before: <b>${Y[i].ch>0?"+":""}${n1(Y[i].ch)}%</b>`:""}`);
  }

  /* 3. heat strip of yearly change */
  { const ch=Y.filter(d=>d.ch!=null); if(ch.length>10){
    const neg=ch.filter(d=>d.ch<0), lastNegRun=[]; for(let i=ch.length-1;i>=0;i--){ if(ch[i].ch<0) lastNegRun.unshift(ch[i].y); else if(lastNegRun.length) break; }
    const c=ctx.card(host,{headline:`Building costs rose in ${ch.length-neg.length} of ${ch.length} years; the last fall was ${lastNegRun.length?lastNegRun[0]+"–"+lastNegRun[lastNegRun.length-1]:"long ago"}`,
      sub:"Change vs. a year earlier, incl. VAT. Each cell is a year; blue = cheaper, orange/red = dearer.",
      caption:"Falls were common before 1940, but since the war costs have dropped only in deep slumps, most recently after the financial crisis, when building nearly stopped. Since then they have risen every year."});
    const cols=20, cw=24, chh=24, rowsN=Math.ceil(ch.length/cols), W=40+cols*cw+10, H=rowsN*chh+40, svg=c.svg(W,H);
    const ext=d3.max(ch,d=>Math.abs(d.ch));
    const color=v=> v<0 ? d3.interpolateRgb("#e6f0fb","#257de0")(Math.min(1,-v/10)) : d3.interpolateRgb("#fff3e8","#c2410c")(Math.min(1,v/Math.min(ext,20)));
    ch.forEach((d,i)=>{ const cx=40+(i%cols)*cw, cy=10+Math.floor(i/cols)*chh;
      const r=el("rect",{x:cx+1,y:cy+1,width:cw-2,height:chh-2,rx:2,fill:color(d.ch)},svg);
      if(i%cols===0) T(svg,36,cy+chh/2+4,String(d.y),{"text-anchor":"end"});
      if(Math.abs(d.ch)>=15||d.ch<0&&d.ch<=-5) T(svg,cx+cw/2,cy+chh/2+4,n0(d.ch),{"text-anchor":"middle",style:"font-size:9px",fill:Math.abs(d.ch)>=12?"#fff":TP});
      tipEl(r,c,`<b>${d.y}</b><br>${d.ch>0?"+":""}${n1(d.ch)}% vs. ${d.y-1}`); });
    const ly=10+rowsN*chh+16; [-8,-3,3,8,15].forEach((v,i)=>el("rect",{x:40+i*14,y:ly-9,width:12,height:12,rx:2,fill:color(v)},svg));
    T(svg,40+5*14+6,ly+1,"cheaper ← → dearer · numbers shown for ≥ 15% and ≤ −5%",{});
  }}
};

/* ================================================================
   85728ENG — wages vs materials
   ================================================================ */
V2.charts["85728ENG"] = async (D, host, ctx) => {
  const td=timeDim(D), dd="CostComponents", F=fieldLike(D,/^InputPriceIndices/), YY=fieldLike(D,/^ChangesComparedToOneYearEarlier/);
  const keys=Object.keys(D.dimLabels[dd]||{});
  const kW=keys.find(k=>/wage/i.test(label(D,dd,k))), kM=keys.find(k=>/material/i.test(label(D,dd,k))), kT=keys.find(k=>/total/i.test(label(D,dd,k)));
  if(!F||!kW||!kM) return;
  const sr=k=>(D.raw||[]).filter(r=>r[dd]===k&&per(r[td]).type==="M"&&r[F]!=null).sort((a,b)=>a[td]<b[td]?-1:1);
  const W_=sr(kW), M_=sr(kM), T_=kT?sr(kT):[];
  const MN=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"], mlab=k=>MN[+String(k).slice(6,8)-1]+" "+String(k).slice(0,4);

  /* 1. rebased to Jan 2021 */
  { const baseK=W_.find(r=>/^2021MM01/.test(r[td]))?.[td]||W_[0][td];
    const reb=s=>{ const b=s.find(r=>r[td]===baseK)?.[F]||s[0][F]; return s.map(r=>({k:r[td],x:per(r[td]).x,v:r[F]/b*100})); };
    const w=reb(W_), mt=reb(M_), lw=w[w.length-1], lm=mt[mt.length-1];
    const mPeak=mt.reduce((a,b)=>b.v>a.v?b:a), m2y=mt.find(d=>d.k===String(+baseK.slice(0,4)+2)+baseK.slice(4))||mPeak;
    let cross=null; for(let i=Math.max(1,w.findIndex(d=>d.k===m2y.k));i<w.length;i++){ const j=mt.findIndex(d=>d.k===w[i].k); if(j>0 && w[i].v>=mt[j].v && w[i-1].v<mt[j-1]?.v){ cross=w[i]; } }
    const c=ctx.card(host,{wide:true,
      headline:`Materials jumped ${n0(m2y.v-100)}% in two years; wages then rose ${n0((lw.v/ (w.find(d=>d.k===m2y.k)?.v||100)-1)*100)}% more${cross?` and overtook them in ${mlab(cross.k)}`:""}`,
      sub:`Input price index of new dwellings, rebased to ${mlab(baseK)} = 100, monthly to ${mlab(lw.k)}`,
      caption:"First the materials shock (energy, steel, timber, war in Ukraine), then the wage round as workers caught up with inflation. Builders were squeezed twice in a row."});
    const Wd=1000,H=290,m={l:46,r:120,t:14,b:28}, svg=c.svg(Wd,H);
    const x=d3.scaleLinear().domain([w[0].x,lw.x]).range([m.l,Wd-m.r]);
    const y=d3.scaleLinear().domain([d3.min([...w,...mt],d=>d.v)*0.97,d3.max([...w,...mt],d=>d.v)*1.03]).nice().range([H-m.b,m.t]);
    yAxis(svg,y,y.ticks(6),m.l,Wd-m.r,n0); xYears(svg,x,d3.range(Math.ceil(w[0].x),Math.floor(lw.x)+1),H-m.b);
    L(svg,x(per(baseK).x),m.t,x(per(baseK).x),H-m.b,AXIS,{"stroke-dasharray":"2 3"});
    [[mt,S2,"Materials"],[w,S1,"Wages"]].forEach(([s,col,nm])=>{ el("path",{d:d3.line().x(d=>x(d.x)).y(d=>y(d.v))(s),fill:"none",stroke:col,"stroke-width":2.4},svg);
      const l=s[s.length-1]; el("circle",{cx:x(l.x),cy:y(l.v),r:3.5,fill:col},svg); });
    const lo=lw.v<lm.v?[lw,lm]:[lm,lw]; const gapOK=Math.abs(y(lw.v)-y(lm.v))>=13;
    T(svg,x(lw.x)+8,y(lw.v)+(gapOK?4:(lw.v<lm.v?10:-2)),`Wages ${n0(lw.v)}`,{class:"lbl",fill:S1});
    T(svg,x(lm.x)+8,y(lm.v)+(gapOK?4:(lm.v<lw.v?10:-2)),`Materials ${n0(lm.v)}`,{class:"lbl",fill:S2});
    const apr=mt.find(d=>/2022MM04/.test(d.k)); if(apr) note(svg,x(apr.x),y(apr.v),x(apr.x)-10,y(apr.v)-22,["Apr 2022: materials","+18% in a year"],"end");
    if(cross) note(svg,x(cross.x),y(cross.v),x(cross.x)-6,y(cross.v)+36,["Wages overtake"],"end");
    hover(c,svg,Wd,{x:m.l,y:m.t,w:Wd-m.l-m.r,h:H-m.t-m.b},w.map(d=>x(d.x)),i=>{ const d=w[i], q=mt.find(z=>z.k===d.k);
      return `<b>${mlab(d.k)}</b><br>${dot(S2)}Materials: <b>${n1(q?.v)}</b><br>${dot(S1)}Wages: <b>${n1(d.v)}</b>`; });
  }

  /* 2. two-row heat strip of yearly change */
  if(YY){ const rows=[["Materials",M_],["Wages",W_]].concat(T_.length?[["Total",T_]]:[]).map(([nm,s])=>({nm,s:s.filter(r=>r[YY]!=null)}));
    const pk=rows.map(r=>({nm:r.nm,p:r.s.reduce((a,b)=>b[YY]>a[YY]?b:a)}));
    const c=ctx.card(host,{headline:`Materials inflation peaked at ${n0(pk[0].p[YY])}% (${mlab(pk[0].p[td])}); wage inflation at ${n0(pk[1].p[YY])}% (${mlab(pk[1].p[td])})`,
      sub:"Change vs. the same month a year earlier, %. Each cell is a month.",
      caption:"The two shocks barely overlapped. When materials stopped rising in 2023–2024, wages took over, so total building costs never really got a breather."});
    const months=rows[0].s.map(r=>r[td]); const cw=Math.max(3,Math.min(8,Math.floor(440/months.length))), rh=26, W=90+months.length*cw+10, H=rows.length*rh+34, svg=c.svg(W,H);
    const color=v=> v<0 ? d3.interpolateRgb("#e6f0fb","#257de0")(Math.min(1,-v/5)) : d3.interpolateRgb("#fff6ee","#c2410c")(Math.min(1,v/18));
    rows.forEach((r,ri)=>{ T(svg,84,10+ri*rh+rh/2+3,r.nm,{"text-anchor":"end",class:"lbl"});
      r.s.forEach(q=>{ const i=months.indexOf(q[td]); if(i<0) return; const rect=el("rect",{x:90+i*cw,y:10+ri*rh,width:cw,height:rh-4,fill:color(q[YY])},svg);
        tipEl(rect,c,`<b>${r.nm}, ${mlab(q[td])}</b><br>${q[YY]>0?"+":""}${n1(q[YY])}% vs. a year earlier`); }); });
    months.forEach((k,i)=>{ if(/MM01$/.test(k)) T(svg,90+i*cw,10+rows.length*rh+12,k.slice(0,4),{}); });
    pk.slice(0,2).forEach((p,ri)=>{ const i=months.indexOf(p.p[td]); if(i>=0) el("rect",{x:90+i*cw-0.5,y:10+ri*rh-0.5,width:cw+1,height:rh-3,fill:"none",stroke:TP,"stroke-width":1},svg); });
  }
};

/* ================================================================
   86084NED — what new homes look like
   ================================================================ */
V2.charts["86084NED"] = async (D, host, ctx) => {
  const td=timeDim(D), wk="Woningkenmerken", NB=fieldLike(D,/^Nieuwbouw/), TR=fieldLike(D,/^Woningtransformatie/);
  if(!NB||!D.dimLabels[wk]) return;
  const v=(k,y,f=NB)=>{ const r=(D.raw||[]).find(r=>r[wk]===k&&yr(r[td])===y); return r&&r[f]!=null?r[f]:null; };
  const years=[...new Set((D.raw||[]).map(r=>yr(r[td])))].filter(y=>v("T001258",y)!=null).sort();
  if(years.length<2) return;
  const y0=years[0], y1=years[years.length-1];

  /* 1. slopegraph of size shares */
  { const cls=[["Under 50 m²",["A050300"],S5],["50–75 m²",["A025408"],S2],["75–100 m²",["A025409"],S4],["100–150 m²",["A025410"],S1],["150 m² +",["A025411","A050301"],S3]];
    const sh=(keys,y)=>{ const t=v("T001258",y); return t? d3.sum(keys,k=>v(k,y)||0)/t*100 : null; };
    const S=cls.map(([nm,keys,col])=>({nm,col,a:sh(keys,y0),b:sh(keys,y1)}));
    const s50=S[1], s100=S[3];
    const c=ctx.card(host,{headline:`50–75 m² homes went from ${n0(s50.a)}% to ${n0(s50.b)}% of new builds; 100–150 m² fell from ${n0(s100.a)}% to ${n0(s100.b)}%`,
      sub:`Share of newly built homes by floor area, Netherlands, ${y0} vs. ${y1}`,
      caption:`New homes are getting smaller. In ${y1} the 50–75 m² flat${s50.b>s100.b?" overtook the 100–150 m² family home as the most common new build":" is catching up with the family home"}. That fits rising costs and the growth in one-person households.`});
    const W=520,H=300,m={l:150,r:150,t:24,b:16}, svg=c.svg(W,H);
    const y=d3.scaleLinear().domain([0,d3.max(S,s=>Math.max(s.a,s.b))*1.08]).range([H-m.b,m.t]);
    T(svg,m.l,14,String(y0),{"text-anchor":"middle",class:"lbl"}); T(svg,W-m.r,14,String(y1),{"text-anchor":"middle",class:"lbl"});
    L(svg,m.l,m.t,m.l,H-m.b,AXIS); L(svg,W-m.r,m.t,W-m.r,H-m.b,AXIS);
    const place=(arr,key)=>{ const o=arr.map(s=>({s,yy:y(s[key])})).sort((a,b)=>a.yy-b.yy); for(let i=1;i<o.length;i++) if(o[i].yy-o[i-1].yy<13) o[i].yy=o[i-1].yy+13; return new Map(o.map(d=>[d.s,d.yy])); };
    const pa=place(S,"a"), pb=place(S,"b");
    S.forEach(s=>{ const big=s===s50||s===s100;
      const g=el("g",{},svg);
      el("line",{x1:m.l,y1:y(s.a),x2:W-m.r,y2:y(s.b),stroke:s.col,"stroke-width":big?3:1.6,opacity:big?1:.6},g);
      el("circle",{cx:m.l,cy:y(s.a),r:4,fill:s.col},g); el("circle",{cx:W-m.r,cy:y(s.b),r:4,fill:s.col},g);
      T(g,m.l-8,pa.get(s)+4,`${s.nm} ${n0(s.a)}%`,{"text-anchor":"end",class:big?"lbl":""});
      T(g,W-m.r+8,pb.get(s)+4,`${n0(s.b)}% ${s.nm}`,{class:big?"lbl":""});
      tipEl(g,c,`<b>${s.nm}</b><br>${y0}: ${n1(s.a)}%<br>${y1}: ${n1(s.b)}%`); });
  }

  /* 2. dumbbell by tenure */
  { const ten=[["Housing corporation","A047038"],["Other landlords","A047039"],["Owner-occupied","A028868"],["Apartments (any tenure)","ZW10340"],["Single-family homes","ZW10290"]]
      .map(([nm,k])=>({nm,a:v(k,y0),b:v(k,y1)})).filter(d=>d.a!=null&&d.b!=null);
    const corp=ten[0], own=ten[2];
    const c=ctx.card(host,{headline:`Corporations built ${n0((corp.b/corp.a-1)*100)}% more homes in ${y1} than in ${y0}; new owner-occupied homes fell ${n0((1-own.b/own.a)*100)}%`,
      sub:`Newly built homes per year by owner and by type, Netherlands, ${y0} (grey) → ${y1} (colour)`,
      caption:`In ${y1} more new homes were built for rent than for sale. Apartments now outnumber single-family homes among new builds by ${n0(ten[3].b/ten[4].b*100-100)}%.`});
    const W=520,H=40+ten.length*42,m={l:160,r:40,t:20,b:24}, svg=c.svg(W,H);
    const x=d3.scaleLinear().domain([0,d3.max(ten,d=>Math.max(d.a,d.b))*1.05]).nice().range([m.l,W-m.r]);
    x.ticks(5).forEach(t=>{ L(svg,x(t),m.t,x(t),H-m.b,t===0?AXIS:GRID); T(svg,x(t),H-m.b+15,kk(t),{"text-anchor":"middle"}); });
    ten.forEach((d,i)=>{ const yy=m.t+18+i*42, up=d.b>=d.a, col=up?S1:S2;
      if(i===3) L(svg,8,yy-21,W-m.r,yy-21,AXIS,{"stroke-dasharray":"2 3"});
      const g=el("g",{},svg);
      el("line",{x1:x(d.a),y1:yy,x2:x(d.b),y2:yy,stroke:col,"stroke-width":3,opacity:.5},g);
      el("circle",{cx:x(d.a),cy:yy,r:5,fill:CTX},g); el("circle",{cx:x(d.b),cy:yy,r:6,fill:col},g);
      T(g,m.l-10,yy+4,d.nm,{"text-anchor":"end",class:"lbl"});
      T(g,x(d.b)+(up?10:-10),yy-9,`${up?"+":""}${n0((d.b/d.a-1)*100)}%`,{"text-anchor":up?"start":"end",fill:col,style:"font-size:10.5px;font-weight:600"});
      el("rect",{x:0,y:yy-18,width:W,height:36,fill:"transparent"},g);
      tipEl(g,c,`<b>${d.nm}</b><br>${y0}: ${n0(d.a)}<br>${y1}: ${n0(d.b)}`); });
  }

  /* 3. conversions by size */
  if(TR){ const sz=[["Under 50 m²",["A050300"],S5],["50–75 m²",["A025408"],S2],["75 m² +",["A025409","A025410","A025411","A050301"],S1]];
    const rows=years.map(y=>({y,tot:v("T001258",y,TR),parts:sz.map(([nm,ks,col])=>({nm,col,v:d3.sum(ks,k=>v(k,y,TR)||0)}))})).filter(r=>r.tot!=null);
    const a=rows[0], b=rows[rows.length-1], small=b.parts[0].v+b.parts[1].v, priv=v("A047039",y1,TR);
    const c=ctx.card(host,{headline:`Conversions fell from ${n0(a.tot)} to ${n0(b.tot)} homes a year (−${n0((1-b.tot/a.tot)*100)}%), and ${n0(small/b.tot*100)}% are under 75 m²`,
      sub:`Homes created by converting other buildings (offices, shops, barns), by floor area, Netherlands, ${y0}–${y1}`,
      caption:`Converting empty offices was the quick win of the late 2010s; the supply of suitable buildings is drying up.${priv?` In ${y1}, ${n0(priv/b.tot*100)}% of converted homes were owned by private landlords.`:""}`});
    const W=520,H=280,m={l:46,r:90,t:16,b:28}, svg=c.svg(W,H);
    const x=d3.scaleBand().domain(rows.map(r=>r.y)).range([m.l,W-m.r]).padding(0.28);
    const y=d3.scaleLinear().domain([0,d3.max(rows,r=>Math.max(r.tot,d3.sum(r.parts,p=>p.v)))*1.08]).nice().range([H-m.b,m.t]);
    yAxis(svg,y,y.ticks(5),m.l,W-m.r,kk); xYears(svg,v=>x(v)+x.bandwidth()/2,rows.map(r=>r.y),H-m.b);
    rows.forEach(r=>{ let acc=0; const g=el("g",{},svg);
      r.parts.forEach(p=>{ el("rect",{x:x(r.y),y:y(acc+p.v),width:x.bandwidth(),height:y(acc)-y(acc+p.v),fill:p.col},g); acc+=p.v; });
      T(g,x(r.y)+x.bandwidth()/2,y(acc)-5,kk(r.tot),{"text-anchor":"middle",style:"font-size:10.5px"});
      tipEl(g,c,`<b>${r.y}</b>: ${n0(r.tot)} converted homes`+r.parts.map(p=>`<br>${dot(p.col)}${p.nm}: <b>${n0(p.v)}</b>`).join("")); });
    let acc=0; b.parts.forEach(p=>{ T(svg,x(b.y)+x.bandwidth()+6,y(acc+p.v/2)+4,p.nm,{fill:p.col,class:"lbl"}); acc+=p.v; });
  }
};

/* ================================================================
   37105ENG — land use 1977–2017
   ================================================================ */
V2.charts["37105ENG"] = async (D, host, ctx) => {
  const gd=geoDim(D), td=timeDim(D);
  const f=re=>fieldLike(D,re);
  const TOT=f(/^TotalSurface/), WAT=f(/^WaterTotal/), BU=f(/^BuiltUpAreaTotal/), RES=f(/^Residential/), AGR=f(/^AgricultureTotal/);
  if(!TOT||!WAT||!BU||!RES) return;
  const nl=Object.keys(D.dimLabels[gd]||{}).find(k=>/^NL/.test(k));
  const full_=r=>r[AGR]!=null&&r[WAT]!=null&&r[BU]!=null&&yr(r[td])>=1977;
  const NL=(D.raw||[]).filter(r=>r[gd]===nl&&full_(r)&&per(r[td]).type==="Y").sort((a,b)=>a[td]<b[td]?-1:1);
  if(NL.length<2) return;
  const first=NL[0], last=NL[NL.length-1], y0=yr(first[td]), y1=yr(last[td]);
  const land=r=>r[TOT]-r[WAT];

  /* 1. homes vs land, indexed */
  try{
    const S=await ctx.need("82235NED"); const EI=fieldLike(S,/^EindstandVoorraad/);
    const stock=Object.fromEntries(yearRows(S,r=>r[EI]!=null).map(r=>[yr(r[timeDim(S)]),r[EI]*1000]));
    const pts=NL.map(r=>({y:yr(r[td]),res:r[RES],bu:r[BU],agr:r[AGR],h:stock[yr(r[td])]})).filter(d=>d.h);
    if(pts.length>=2){
      const b=pts[0], e=pts[pts.length-1];
      const ser=[["Homes","h",S1],["Built-up land","bu",S4],["Residential land","res",S2],["Farmland","agr",CTX]].map(([nm,k,col])=>({nm,col,p:pts.map(d=>[d.y,d[k]/b[k]*100])}));
      const dens=d=>d.h/(d.res*100);
      const c=ctx.card(host,{wide:true,
        headline:`Since ${b.y} the number of homes rose ${n0(e.h/b.h*100-100)}%, residential land only ${n0(e.res/b.res*100-100)}%: we build denser`,
        sub:`Index, ${b.y} = 100. Housing stock (82235NED) vs. land use, Netherlands, survey years ${b.y}–${e.y}`,
        caption:`Homes per hectare of residential land rose from ${n1(dens(b))} to ${n1(dens(e))}. Smaller households, apartments and infill mean each new home takes less land than the average old one.`});
      const W=1000,H=280,m={l:46,r:150,t:14,b:28}, svg=c.svg(W,H);
      const x=d3.scaleLinear().domain([b.y,e.y]).range([m.l,W-m.r]);
      const y=d3.scaleLinear().domain([d3.min(ser,s=>d3.min(s.p,p=>p[1]))*0.95,d3.max(ser,s=>d3.max(s.p,p=>p[1]))*1.04]).nice().range([H-m.b,m.t]);
      yAxis(svg,y,y.ticks(6),m.l,W-m.r,n0); xYears(svg,x,pts.map(d=>d.y),H-m.b);
      L(svg,m.l,y(100),W-m.r,y(100),AXIS);
      const ends=[]; ser.forEach(s=>{ el("path",{d:d3.line().x(p=>x(p[0])).y(p=>y(p[1]))(s.p),fill:"none",stroke:s.col,"stroke-width":s.col===CTX?1.8:2.4},svg);
        s.p.forEach(p=>el("circle",{cx:x(p[0]),cy:y(p[1]),r:2.5,fill:s.col},svg)); const lp=s.p[s.p.length-1]; ends.push({s,yy:y(lp[1]),v:lp[1]}); });
      ends.sort((a,b)=>a.yy-b.yy); let prev=-99; ends.forEach(e=>{ const yy=Math.max(e.yy,prev+13); T(svg,x(e.y||pts[pts.length-1].y)+8,yy+4,`${e.s.nm} ${e.v>=100?"+":""}${n0(e.v-100)}%`,{class:"lbl",fill:e.s.col===CTX?TS:e.s.col}); prev=yy; });
      hover(c,svg,W,{x:m.l,y:m.t,w:W-m.l-m.r,h:H-m.t-m.b},pts.map(d=>x(d.y)),i=>{ const d=pts[i];
        return `<b>${d.y}</b><br>${dot(S1)}Homes: <b>${n0(d.h)}</b><br>${dot(S2)}Residential land: <b>${n0(d.res)} km²</b><br>${dot(S4)}Built-up land: <b>${n0(d.bu)} km²</b><br>${dot(CTX)}Farmland: <b>${n0(d.agr)} km²</b><br>Homes per ha residential land: <b>${n1(dens(d))}</b>`; });
    }
  }catch(e){ console.warn("s1 37105 homes",e); }

  /* 2. where the land went: change in km² */
  { const cats=[["Farmland",/^AgricultureTotal/],["Woodland & nature",/^WoodlandAndNatureTotal/],["Recreation (parks, sport)",/^RecreationTotal/],["Business & public buildings",/^IndustryBusinessPublic/],["Residential",/^Residential_/],["Socio-cultural",/^SocioCultural/],["Transport",/^TransportTotal/],["Semi built-up (sites, quarries)",/^SemiBuiltUpAreaTotal/]]
      .map(([nm,re])=>{ const k=f(re); return k?{nm,d:last[k]-first[k],a:first[k],b:last[k]}:null; }).filter(Boolean).sort((a,b)=>a.d-b.d);
    const farm=cats.find(c=>c.nm==="Farmland"), res=cats.find(c=>c.nm==="Residential");
    const c=ctx.card(host,{headline:`In ${y1-y0} years farmland shrank by ${n0(-farm.d)} km²; new residential land took ${n0(res.d)} km² of it`,
      sub:`Change in land use, ${y0} → ${y1}, km², Netherlands (land only; water excluded because its definition changed)`,
      caption:`For every km² of farmland lost, only about ${n0(res.d/-farm.d*100)}% became housing. The rest went to business parks, parks and sports grounds, and new woodland.`});
    const W=520,H=40+cats.length*26,m={l:190,r:56,t:10,b:28}, svg=c.svg(W,H);
    const x=d3.scaleLinear().domain([d3.min(cats,c=>c.d)*1.08,d3.max(cats,c=>c.d)*1.15]).nice().range([m.l,W-m.r]);
    x.ticks(5).forEach(t=>{ L(svg,x(t),m.t,x(t),H-m.b,t===0?AXIS:GRID); T(svg,x(t),H-m.b+15,n0(t),{"text-anchor":"middle"}); });
    cats.forEach((d,i)=>{ const yy=m.t+i*26, col=d.nm==="Residential"?S2:d.d<0?CTX:S1;
      const r=el("rect",{x:x(Math.min(0,d.d)),y:yy+5,width:Math.abs(x(d.d)-x(0)),height:16,fill:col,rx:2},svg);
      T(svg,m.l-8,yy+17,d.nm,{"text-anchor":"end",class:d.nm==="Residential"?"lbl":""});
      T(svg,d.d<0?x(d.d)-5:x(d.d)+5,yy+17,(d.d>0?"+":"")+n0(d.d),{"text-anchor":d.d<0?"end":"start",class:"lbl",style:"font-size:10.5px"});
      tipEl(r,c,`<b>${esc(d.nm)}</b><br>${y0}: ${n0(d.a)} km²<br>${y1}: ${n0(d.b)} km²<br>change: ${d.d>0?"+":""}${n0(d.d)} km²`); });
  }

  /* 3. provinces dumbbell: built-up % of land */
  { const pv=Object.keys(D.dimLabels[gd]||{}).filter(k=>/^PV/.test(k));
    const at=(k,y)=>(D.raw||[]).find(r=>r[gd]===k&&yr(r[td])===y);
    const P=pv.map(k=>{ const a=at(k,y0), b=at(k,y1); if(!a||!b||a[BU]==null||b[BU]==null) return null;
      return {nm:cleanRegion(label(D,gd,k)),a:a[BU]/land(a)*100,b:b[BU]/land(b)*100, wrong:b[BU]/b[TOT]*100}; }).filter(Boolean).sort((p,q)=>q.b-p.b);
    if(P.length){ const top=P[0];
      const c=ctx.card(host,{headline:`${top.nm} is now ${n0(top.b)}% built up, up from ${n0(top.a)}% in ${y0}`,
        sub:`Built-up land as % of each province's land area (excl. water), ${y0} (grey) → ${y1} (colour). Hollow ring: the v1 figure, which divides by land + water.`,
        caption:"Every province got more built up, and the Randstad provinces fastest. Dividing by water as well (as v1 does) makes Fryslân, Noord-Holland, Flevoland and Zeeland look much emptier than they are."});
      const W=520,H=30+P.length*22+20,m={l:110,r:40,t:10,b:26}, svg=c.svg(W,H);
      const x=d3.scaleLinear().domain([0,d3.max(P,p=>p.b)*1.1]).nice().range([m.l,W-m.r]);
      x.ticks(5).forEach(t=>{ L(svg,x(t),m.t,x(t),H-m.b,t===0?AXIS:GRID); T(svg,x(t),H-m.b+15,t+"%",{"text-anchor":"middle"}); });
      P.forEach((p,i)=>{ const yy=m.t+10+i*22, g=el("g",{},svg);
        el("line",{x1:x(p.a),y1:yy,x2:x(p.b),y2:yy,stroke:S1,"stroke-width":2.5,opacity:.4},g);
        el("circle",{cx:x(p.wrong),cy:yy,r:4,fill:"none",stroke:S2,"stroke-width":1.2},g);
        el("circle",{cx:x(p.a),cy:yy,r:4,fill:CTX},g); el("circle",{cx:x(p.b),cy:yy,r:5,fill:S1},g);
        T(g,m.l-8,yy+4,p.nm,{"text-anchor":"end",class:"lbl"}); T(g,x(p.b)+8,yy+4,n1(p.b)+"%",{style:"font-size:10.5px"});
        el("rect",{x:0,y:yy-10,width:W,height:20,fill:"transparent"},g);
        tipEl(g,c,`<b>${esc(p.nm)}</b><br>${y0}: ${n1(p.a)}% of land<br>${y1}: ${n1(p.b)}% of land<br><span style="opacity:.75">v1 (incl. water): ${n1(p.wrong)}%</span>`); });
    }
  }
};

/* ================================================================
   86211NED — land use 2022
   ================================================================ */
V2.charts["86211NED"] = async (D, host, ctx) => {
  const gd=geoDim(D); const nl=(D.raw||[]).find(r=>/^NL/.test(r[gd]));
  if(!nl||!nl.TotaalLand_5) return;
  const LAND=nl.TotaalLand_5, g=k=>nl[k]||0;
  const bebOther=g("TotaalBebouwdTerrein_14")-g("Woonterrein_15");

  /* 1. waffle */
  { const cats=[["Farmland",g("TotaalAgrarischTerrein_33"),"#c9b27c"],["Nature & forest",g("TotaalNatuurlijkTerrein_38"),S3],["Homes (incl. gardens, streets)",g("Woonterrein_15"),S2],
      ["Business, shops, public",bebOther,S4],["Recreation (parks, sport)",g("TotaalRecreatiefTerrein_27"),S5],["Roads, rail, airports",g("TotaalVerkeersterrein_9"),"#8a8a8a"],["Building sites & other semi-built",g("TotaalSemiBebouwdTerrein_20"),CTX]];
    const sum=d3.sum(cats,c=>c[1]); /* inland water left out: shares are of land */
    const raw=cats.map(c=>c[1]/LAND*100), fl=raw.map(Math.floor); let rest=100-d3.sum(fl);
    raw.map((v,i)=>[v-fl[i],i]).sort((a,b)=>b[0]-a[0]).forEach(([,i])=>{ if(rest>0){ fl[i]++; rest--; } });
    const res=g("Woonterrein_15")/LAND*100, agr=g("TotaalAgrarischTerrein_33")/LAND*100;
    const c=ctx.card(host,{headline:`Homes stand on ${n1(res)}% of Dutch land; farms use ${n0(agr)}%`,
      sub:`What the ${n0(LAND/100)} km² of Dutch land is used for, 2022. Each square = 1% of the land (≈${n0(LAND/100/100)} km²).`,
      caption:`'Homes' here includes gardens and residential streets. Farmland covers ${n0(agr/res)} times as much ground. The country feels full because the Randstad is full, not because the land is.`});
    const W=520,H=250,sz=21,gap=3, svg=c.svg(W,H);
    let idx=0; cats.forEach((cat,ci)=>{ for(let k=0;k<fl[ci];k++,idx++){ const col=idx%10,row=Math.floor(idx/10);
      const r=el("rect",{x:10+col*(sz+gap),y:8+row*(sz+gap),width:sz,height:sz,rx:2,fill:cat[2]},svg);
      tipEl(r,c,`<b>${esc(cat[0])}</b><br>${n0(cat[1])} ha · ${n1(cat[1]/LAND*100)}% of land`); } });
    cats.forEach((cat,ci)=>{ const yy=20+ci*30; el("rect",{x:270,y:yy-10,width:12,height:12,rx:2,fill:cat[2]},svg);
      T(svg,290,yy,cat[0],{class:ci===2?"lbl":""}); T(svg,W-6,yy,n1(cat[1]/LAND*100)+"%",{"text-anchor":"end",class:"lbl"}); });
  }

  /* 2. how much land the shortage needs */
  { let short=384000; try{ const m=ctx.manual("Statistical housing shortage (Primos)"); const r=m&&m.rows&&m.rows[m.rows.length-1]; const n=r&&+String(r[1]).replace(/[^\d]/g,""); if(n>10000) short=n; }catch(e){}
    let stock=8125353; try{ const S=await ctx.need("86098ENG"); const k=(S.raw||[]).find(r=>/2022JJ00/.test(r[timeDim(S)])); if(k&&k.FinalStock_22) stock=k.FinalStock_22; }catch(e){}
    const dens=stock/g("Woonterrein_15"), need=short/dens;
    const items=[["Land the whole shortage needs",need,S2],["Building sites (now)",g("Bouwterrein_24"),S1],["Holiday parks & campsites",g("VerblijfsrecreatiefTerrein_32"),CTX],["Sports grounds",g("Sportterrein_29"),CTX],["Greenhouses",g("Glastuinbouw_34"),CTX],["Solar parks",g("Zonnepark_26"),CTX],["Airports",g("Vliegveld_12"),CTX]].filter(d=>d[1]>0);
    const c=ctx.card(host,{headline:`All ${n0(short)} missing homes would fit on ${n0(need)} ha, ${need<g("Bouwterrein_24")?"less than today's building sites":"about the size of today's building sites"}`,
      sub:`Hectares, 2022. Land need = shortage ÷ ${n1(dens)} homes per ha of residential land (national average, stock end 2022).`,
      caption:`That is ${n1(need/LAND*100)}% of Dutch land, or ${n1(need/g("TotaalAgrarischTerrein_33")*100)}% of farmland. The constraint is permits, money, nitrogen rules and grid capacity, not space.`});
    const W=520,H=30+items.length*28,m={l:200,r:60,t:8,b:24}, svg=c.svg(W,H);
    const x=d3.scaleLinear().domain([0,d3.max(items,d=>d[1])*1.05]).nice().range([m.l,W-m.r]);
    x.ticks(4).forEach(t=>{ L(svg,x(t),m.t,x(t),H-m.b,t===0?AXIS:GRID); T(svg,x(t),H-m.b+14,kk(t),{"text-anchor":"middle"}); });
    items.forEach(([nm,val,col],i)=>{ const yy=m.t+i*28;
      const r=el("rect",{x:x(0),y:yy+5,width:x(val)-x(0),height:17,fill:col,rx:2},svg);
      T(svg,m.l-8,yy+18,nm,{"text-anchor":"end",class:i<2?"lbl":""}); T(svg,x(val)+5,yy+18,n0(val)+" ha",{style:"font-size:10.5px"});
      tipEl(r,c,`<b>${esc(nm)}</b><br>${n0(val)} ha (${n1(val/LAND*100)}% of land)`); });
  }

  /* 3. municipalities dot strip per province */
  { const gm=(D.raw||[]).filter(r=>/^GM/.test(r[gd])&&r.TotaalLand_5>0&&r.Woonterrein_15!=null);
    if(gm.length>20){
      /* province of each municipality is not in the table: assign by nearest-name is impossible, so plot one strip with labels */
      const pts=gm.map(r=>({nm:(r.Gemeentenaam_1||cleanRegion(label(D,gd,r[gd]))||"").trim(),p:r.Woonterrein_15/r.TotaalLand_5*100,ha:r.Woonterrein_15,L:r.TotaalLand_5})).sort((a,b)=>a.p-b.p);
      const top=pts[pts.length-1], bot=pts[0], med=d3.median(pts,d=>d.p);
      const big4=["Amsterdam","Rotterdam","'s-Gravenhage","s-Gravenhage","Utrecht"];
      const c=ctx.card(host,{wide:true,
        headline:`In ${top.nm} ${n0(top.p)}% of the land is housing; on ${bot.nm} ${n1(bot.p)}%`,
        sub:`Residential land as % of land area, all ${pts.length} municipalities, 2022. Each dot is a municipality; the median is ${n1(med)}%.`,
        caption:"Most municipalities are mainly green: half have less than "+n0(med)+"% of their land under homes. The dense end is a ring of suburbs around Rotterdam, Haarlem and Leiden, where there is little room left to build out."});
      const W=1000,H=200,m={l:20,r:20,t:56,b:30}, svg=c.svg(W,H);
      const x=d3.scaleLinear().domain([0,Math.ceil(top.p/10)*10]).range([m.l,W-m.r]);
      x.ticks(10).forEach(t=>{ L(svg,x(t),m.t-6,x(t),H-m.b,GRID); T(svg,x(t),H-m.b+15,t+"%",{"text-anchor":"middle"}); });
      /* simple beeswarm by stacking in bins */
      const bins=new Map(), bw=4; const cy=(H-m.b+m.t)/2;
      pts.forEach(d=>{ const b=Math.round(x(d.p)/bw); const n=bins.get(b)||0; bins.set(b,n+1); d.cx=x(d.p); d.cy=cy+((n%2?1:-1)*Math.ceil(n/2))*5.2; });
      L(svg,x(med),m.t-8,x(med),H-m.b,AXIS,{"stroke-dasharray":"2 3"}); T(svg,x(med)+4,m.t-10,"median "+n1(med)+"%",{});
      pts.forEach(d=>{ const hi=d===top||d===bot||big4.includes(d.nm);
        const ci=el("circle",{cx:d.cx,cy:Math.max(m.t,Math.min(H-m.b-4,d.cy)),r:hi?4:2.6,fill:hi?S2:S1,opacity:hi?1:.55},svg);
        tipEl(ci,c,`<b>${esc(d.nm)}</b><br>${n1(d.p)}% of land is residential<br>${n0(d.ha)} of ${n0(d.L)} ha`); });
      const lab=[top,...pts.slice(-4,-1).reverse(),bot,...pts.filter(d=>big4.includes(d.nm))];
      const used=[]; lab.forEach((d,i)=>{ let ty=m.t-34+ (i%3)*12; const tx=d.cx; if(used.some(u=>Math.abs(u[0]-tx)<70&&u[1]===ty)) ty+=12; used.push([tx,ty]);
        L(svg,d.cx,Math.max(m.t,d.cy)-4,d.cx,ty+3,AXIS); T(svg,tx,ty,d.nm.replace(/^'?s-Gravenhage$/,"The Hague"),{"text-anchor":d===top?"end":d===bot?"start":"middle",style:"font-size:10.5px",class:"lbl"}); });
    }
  }
};

})();
