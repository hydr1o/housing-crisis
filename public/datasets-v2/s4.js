/* Chapter 04 — v2 story charts. Registers into window.V2 (see datasets.html). */
(function(){
  const MAN_ALLOC = "Social housing allocation: waiting times and competition";
  const MAN_DIARY = "Field diary: responses on new listings (your own data)";

  /* ---------- small local helpers (kept inside this IIFE to avoid clashing with other chapters) ---------- */
  const txt = (svg, x, y, s, a={}) => { const t = el("text", Object.assign({x, y}, a), svg); t.textContent = s; return t; };
  const pct = (a,b) => (a!=null && b) ? a/b*100 : null;
  const fmtN = v => v==null||isNaN(v) ? "–" : Math.round(v).toLocaleString("en-US");
  const signed = v => (v>0?"+":v<0?"−":"") + Math.abs(Math.round(v)).toLocaleString("en-US");
  // "≈ 2,750" -> 2750, "12.1" -> 12.1, "3% (2023: 4%)" -> null
  const num = s => { if(typeof s==="number") return s; const c=String(s??"").replace(/[≈~,\s]/g,""); return /^-?\d+(\.\d+)?$/.test(c) ? +c : null; };
  const colIdx = (D, re) => (D.cols||[]).findIndex(c => re.test(typeof c==="string" ? c : (c.label||"")));
  const hover = (C, node, html) => { node.style.cursor="default";
    node.addEventListener("mousemove", ev => C.showTip(ev, html)); node.addEventListener("mouseleave", () => C.hideTip()); };
  // largest-remainder rounding to a fixed total
  function apportion(vals, total){
    const s = vals.reduce((a,b)=>a+b,0); if(!s) return vals.map(()=>0);
    const raw = vals.map(v=>v/s*total), fl = raw.map(Math.floor);
    let left = total - fl.reduce((a,b)=>a+b,0);
    raw.map((v,i)=>[v-fl[i],i]).sort((a,b)=>b[0]-a[0]).forEach(([,i])=>{ if(left>0){ fl[i]++; left--; } });
    return fl;
  }

  /* ---------- field names for 82900NED (resolved defensively) ---------- */
  function f829(D){
    return {
      tot:  fieldLike(D,/^TotaleWoningvoorraad/)   || "TotaleWoningvoorraad_1",
      own:  fieldLike(D,/^Koopwoningen/)           || "Koopwoningen_2",
      rent: fieldLike(D,/^TotaalHuurwoningen/)     || "TotaalHuurwoningen_3",
      corp: fieldLike(D,/^EigendomWoningcorporatie/)|| "EigendomWoningcorporatie_4",
      oth:  fieldLike(D,/^EigendomOverigeVerhuurders/)|| "EigendomOverigeVerhuurders_5",
      unk:  fieldLike(D,/^EigendomOnbekend/)       || "EigendomOnbekend_6"
    };
  }
  const yr = k => +String(k).slice(0,4);

  /* ============================================================
     STORY
     ============================================================ */
  V2.stories.s4 = "About <b>28 of every 100</b> Dutch homes belong to a housing corporation, down from 31 in 2012. "
    + "The country added almost <b>890,000 homes</b> since then, but corporations own only <b>62,000 more</b> (+2.7%). Just 6 of every 100 extra homes went to them. "
    + "Few social homes come free each year (about <b>4 or 5 in 100</b>), so the queue is long: <b>10 to 12 years</b> in the Amsterdam region, and in Utrecht <b>671 people</b> respond to every home. "
    + "The newest CBS figures (2026) add a twist: private individual landlords are now <b>selling up</b>, so the rental sector outside corporations is shrinking as well.";

  /* ============================================================
     82900NED — Housing stock by ownership and type of landlord
     ============================================================ */
  V2.notes["82900NED"] = "<b>What we found.</b> The table adds up exactly: in all 6,000+ filled rows, owner-occupied + rental + unknown = total, and corporation + other landlords = rental. "
    + "The share owned by corporations fell in every province and every big city between 2012 and 2025 (Netherlands 30.7% → 28.2%; Amsterdam 45.8% → 39.2%). "
    + "In absolute numbers the corporation stock hardly moved (2.27 → 2.33 million), while homes owned by other landlords grew by 39% (0.85 → 1.18 million) until they dipped for the first time on 1 January 2025. That dip came half a year after the rent rules for mid-priced homes (<i>Wet betaalbare huur</i>, July 2024) took effect. "
    + "The successor table 86286NED, which runs to 2026, shows private individuals behind most of that decline.";
  V2.warnings["82900NED"] = [
    {level:"warn", text:"Series break in 2019: the 'ownership unknown' group fell from 78,250 to 27,379 homes in one year, and owner-occupied homes jumped by +101,000 (about +60,000 in a normal year). That is a reclassification in the sources, not a real shift. Compare shares across 2018/2019 with care."},
    {level:"warn", text:"Possibly stale: this table ends at 1 January 2025 ('2012–2025') and appears to be continued by 86286NED (2021–2026), which splits 'other landlords' into individuals, companies (BV/NV) and other legal entities. The two tables disagree slightly in the overlapping years (corporations 2021: 2,301,737 here vs. 2,304,160 there; 86286NED is rounded to 5)."},
    {level:"warn", text:"Figures are the stock on 1 January. '2025' therefore means the start of 2025 and describes the situation at the end of 2024."},
    {level:"warn", text:"Corporation-owned is not the same as social housing. Corporations also let some mid-rent homes, and 'other landlords' include some regulated (social-rent) homes. Ameland and Renswoude show 0 corporation homes in every year but 450–600 homes owned by 'other landlords', so local social landlords there are probably counted as 'other'."},
    {level:"warn", text:"Local oddities: Sluis loses 2,144 homes between 2012 and 2013 (15,755 → 13,611), and coastal Zeeland municipalities have large 'unknown' groups (Sluis 4.6%, Noord-Beveland 2.8% in 2025), probably holiday homes owned from abroad. 964 rows are empty because they belong to municipalities that no longer exist after mergers."}
  ];

  V2.charts["82900NED"] = async (D, host, ctx) => {
    const F = f829(D), gd = geoDim(D) || "RegioS", td = timeDim(D) || "Perioden";
    const rows = (D.raw||[]).filter(r => r[F.tot]!=null && per(String(r[td])).type==="Y");
    const nl = rows.filter(r => /^NL/.test(r[gd])).sort((a,b)=> a[td]<b[td]?-1:1);
    if(nl.length < 2) throw new Error("No national rows for 82900NED");
    const first = nl[0], last = nl[nl.length-1], y0 = yr(first[td]), y1 = yr(last[td]);

    /* ---- Chart 1: two waffles — the stock vs. the growth ---- */
    {
      const dOwn = last[F.own]-first[F.own], dCorp = last[F.corp]-first[F.corp], dOth = last[F.oth]-first[F.oth], dUnk = last[F.unk]-first[F.unk];
      const dTot = last[F.tot]-first[F.tot];
      const cats = [
        {k:"corp", name:"Housing corporation", c:"var(--rent)"},
        {k:"oth",  name:"Other landlords",     c:"var(--series-1)"},
        {k:"own",  name:"Owner-occupied",      c:"var(--context)"}
      ];
      const stockVals = [last[F.corp], last[F.oth], last[F.own]];
      const growVals  = [Math.max(0,dCorp), Math.max(0,dOth), Math.max(0,dOwn)];
      const sW = apportion(stockVals,100), gW = apportion(growVals,100);
      const C = ctx.card(host, {
        headline: `Corporations own ${sW[0]} of every 100 homes, but got only ${gW[0]} of every 100 homes added since ${y0}`,
        sub: `Netherlands. Left: the whole housing stock on 1 Jan ${y1}. Right: the ${fmtN(dTot)} homes added between 1 Jan ${y0} and 1 Jan ${y1}. One square = 1 in 100.`,
        caption: `The social stock is not keeping pace. Corporations own ${fmtN(dCorp)} more homes than in ${y0} (+${(dCorp/first[F.corp]*100).toFixed(1)}%), while the whole stock grew by ${(dTot/first[F.tot]*100).toFixed(0)}%. Most growth went to owner-occupiers and to other landlords. (The 'unknown' group shrank by ${fmtN(-dUnk)} and is left out of the right-hand waffle.)`,
        wide: true });
      const W = 760, H = 270, svg = C.svg(W,H);
      const cell = 19, gap = 3;
      const drawWaffle = (x0, title, counts, abs) => {
        txt(svg, x0, 16, title, {class:"lbl","font-weight":600});
        let i = 0;
        counts.forEach((n, ci) => { for(let j=0;j<n;j++,i++){
          const col = i%10, row = Math.floor(i/10);
          const r = el("rect",{x:x0+col*(cell+gap), y:28+row*(cell+gap), width:cell, height:cell, rx:3, fill:cats[ci].c}, svg);
          hover(C, r, `<b>${cats[ci].name}</b><br>${n} of 100 · ${fmtN(abs[ci])} homes`);
        }});
      };
      drawWaffle(0, `The stock, 1 Jan ${y1}`, sW, stockVals);
      drawWaffle(400, `Homes added ${y0}–${y1}`, gW, [dCorp,dOth,dOwn]);
      // direct labels to the right of each waffle
      const lab = (x0, counts, abs) => { let y = 40;
        counts.forEach((n,ci)=>{ el("rect",{x:x0, y:y-9, width:10, height:10, rx:2, fill:cats[ci].c}, svg);
          txt(svg, x0+15, y, `${n} ${cats[ci].name.toLowerCase()}`, {class:"lbl"});
          txt(svg, x0+15, y+14, `${abs[ci]>=0?"":"−"}${fmtN(Math.abs(abs[ci]))} homes`);
          y += 40; }); };
      lab(225, sW, stockVals);
      lab(625, gW, [dCorp,dOth,dOwn]);
      el("line",{x1:380,x2:380,y1:24,y2:H-10,stroke:"var(--grid)"},svg);
    }

    /* ---- Chart 2: dumbbell — corporation share 2012 → latest, provinces and big cities ---- */
    {
      const share = r => pct(r[F.corp], r[F.tot]);
      const at = (code, y) => rows.find(r => r[gd]===code && yr(r[td])===y);
      const cityCodes = {"GM0363":"Amsterdam","GM0599":"Rotterdam","GM0518":"The Hague","GM0344":"Utrecht","GM0014":"Groningen (city)"};
      const items = [];
      const nlA = at(first[gd], y0), nlB = at(first[gd], y1);
      if(nlA && nlB) items.push({g:"nl", name:"Netherlands", a:share(nlA), b:share(nlB), A:nlA, B:nlB});
      Object.entries(cityCodes).forEach(([c,n])=>{ const a=at(c,y0), b=at(c,y1); if(a&&b) items.push({g:"city", name:n, a:share(a), b:share(b), A:a, B:b}); });
      [...new Set(rows.filter(r=>/^PV/.test(r[gd])).map(r=>r[gd]))].forEach(c=>{ const a=at(c,y0), b=at(c,y1);
        if(a&&b) items.push({g:"pv", name:cleanRegion(label(D,gd,c)), a:share(a), b:share(b), A:a, B:b}); });
      const ord = {nl:0, city:1, pv:2};
      items.sort((p,q)=> ord[p.g]-ord[q.g] || q.b-p.b);
      const nFall = items.filter(d=>d.b<d.a).length;
      const ams = items.find(d=>d.name==="Amsterdam");
      const C = ctx.card(host, {
        headline: `The corporation share fell in ${nFall} of these ${items.length} places${ams?`, steepest in Amsterdam (${ams.a.toFixed(0)}% → ${ams.b.toFixed(0)}%)`:""}`,
        sub: `Share of all homes owned by a housing corporation, 1 Jan ${y0} (open dot) → 1 Jan ${y1} (filled dot)`,
        caption: "In the cities where the queue is longest, social housing is losing ground fastest. Corporations sold or demolished homes while private landlords bought and built. Even where the number of corporation homes rose, the stock around it rose faster." });
      const rowH = 20, gapG = 10, m = {l:120, r:70, t:22, b:26};
      const nGaps = new Set(items.map(d=>d.g)).size - 1;
      const W = 520, H = m.t + m.b + items.length*rowH + nGaps*gapG, svg = C.svg(W,H);
      const lo = Math.floor(d3.min(items, d=>Math.min(d.a,d.b))/5)*5, hi = Math.ceil(d3.max(items, d=>Math.max(d.a,d.b))/5)*5;
      const X = d3.scaleLinear().domain([lo,hi]).range([m.l, W-m.r]);
      X.ticks(5).forEach(v=>{ el("line",{x1:X(v),x2:X(v),y1:m.t-6,y2:H-m.b,stroke:"var(--grid)"},svg); txt(svg, X(v), H-m.b+14, v+"%", {"text-anchor":"middle"}); });
      let y = m.t, prevG = null;
      items.forEach(d=>{
        if(prevG && prevG!==d.g) y += gapG; prevG = d.g;
        const cy = y + rowH/2, col = d.g==="nl" ? "var(--text-primary)" : "var(--rent)";
        const g = el("g",{},svg);
        el("rect",{x:0,y,width:W,height:rowH,fill:"transparent"},g);
        txt(g, m.l-8, cy+4, d.name, {"text-anchor":"end", class:"lbl", "font-weight": d.g==="nl"?600:400});
        el("line",{x1:X(d.a),x2:X(d.b),y1:cy,y2:cy,stroke:col,"stroke-width":2,opacity:.45},g);
        el("circle",{cx:X(d.a),cy,r:4,fill:"var(--surface-1)",stroke:"var(--axis)","stroke-width":1.5},g);
        el("circle",{cx:X(d.b),cy,r:4.5,fill:col},g);
        const dd = d.b-d.a;
        txt(g, W-m.r+8, cy+4, (dd>0?"+":"−")+Math.abs(dd).toFixed(1)+" pt", {fill: dd<0?"var(--rent)":"var(--text-secondary)"});
        hover(C, g, `<b>${esc(d.name)}</b><br>${y0}: ${d.a.toFixed(1)}% (${fmtN(d.A[F.corp])} homes)<br>${y1}: ${d.b.toFixed(1)}% (${fmtN(d.B[F.corp])} homes)<br>Corporation homes ${signed(d.B[F.corp]-d.A[F.corp])} · all homes ${signed(d.B[F.tot]-d.A[F.tot])}`);
        y += rowH;
      });
      txt(svg, W-m.r+8, m.t-8, "change", {"font-size":10});
    }

    /* ---- Chart 3: successor table 86286NED — who owns the rental homes, 2021–2024 vs 2024–2026 ---- */
    try{
      const V = await ctx.need("86286NED");
      const vg = geoDim(V) || "RegioS", vt = timeDim(V) || "Perioden";
      const sd = Object.keys(V.dimLabels||{}).find(k=>/Bewoning/i.test(k));
      const totKey = sd ? (Object.keys(V.dimLabels[sd]).find(k=>/^T0/.test(k)) || Object.keys(V.dimLabels[sd])[0]) : null;
      const types = [
        {f: fieldLike(V,/^EigendomNatuurlijkePersonen/), name:"Private individuals"},
        {f: fieldLike(V,/^EigendomWoningcorporaties/),   name:"Housing corporations"},
        {f: fieldLike(V,/^EigendomBVSEnNVS/),            name:"Companies (BV/NV)"},
        {f: fieldLike(V,/^EigendomOverigeRechtspersonen/),name:"Other legal entities"}
      ].filter(t=>t.f);
      const vr = (V.raw||[]).filter(r => /^NL/.test(r[vg]) && (!sd || r[sd]===totKey) && per(String(r[vt])).type==="Y").sort((a,b)=>a[vt]<b[vt]?-1:1);
      if(vr.length >= 4 && types.length){
        const ra = vr[0], rLast = vr[vr.length-1];
        const mid = vr.find(r=>yr(r[vt])===2024) || vr[Math.floor(vr.length/2)];
        const ya = yr(ra[vt]), ym = yr(mid[vt]), yb = yr(rLast[vt]);
        const items = types.map(t=>({name:t.name, before:(mid[t.f]-ra[t.f])/(ym-ya), after:(rLast[t.f]-mid[t.f])/(yb-ym),
          series: vr.map(r=>[yr(r[vt]), r[t.f]])}));
        const ind = items[0];
        const C = ctx.card(host, {
          headline: ind && ind.after<0 ? `Private individuals are selling: ${fmtN(-(rLast[types[0].f]-mid[types[0].f]))} fewer rental homes in ${yb-ym} years` : "Who owns the rental homes",
          sub: `Netherlands, average change per year in rental homes by type of owner: 1 Jan ${ya}–${ym} (grey) vs. 1 Jan ${ym}–${yb} (colour). Source: CBS 86286NED, the newer table.`,
          caption: `Until 2024 every type of landlord was adding homes. Since the mid-rent rules of July 2024, private individual landlords have been selling (many of these homes likely went to owner-occupiers, whose number kept rising), while corporations add a modest ${fmtN(items[1]?items[1].after:0)} a year. The rental market outside social housing is shrinking, which pushes more people towards the social queue.` });
        const W = 520, rowH = 46, m = {l:140, r:20, t:10, b:28}, H = m.t+m.b+items.length*rowH, svg = C.svg(W,H);
        const ext = d3.max(items, d=>Math.max(Math.abs(d.before),Math.abs(d.after)))*1.15;
        const X = d3.scaleLinear().domain([-ext, ext]).range([m.l, W-m.r]).nice();
        X.ticks(6).forEach(v=>{ el("line",{x1:X(v),x2:X(v),y1:m.t,y2:H-m.b,stroke:v===0?"var(--axis)":"var(--grid)"},svg);
          txt(svg, X(v), H-m.b+14, compact(v), {"text-anchor":"middle"}); });
        txt(svg, (m.l+W-m.r)/2, H-2, "homes per year", {"text-anchor":"middle", class:"axt"});
        items.forEach((d,i)=>{
          const y = m.t + i*rowH, g = el("g",{},svg);
          el("rect",{x:0,y,width:W,height:rowH,fill:"transparent"},g);
          txt(g, m.l-8, y+rowH/2+4, d.name, {"text-anchor":"end", class:"lbl"});
          [["before","var(--context)",8],["after", d.after<0?"var(--rent)":"var(--series-1)", 24]].forEach(([k,c,off])=>{
            const v = d[k], x0 = X(Math.min(0,v)), x1 = X(Math.max(0,v));
            el("rect",{x:x0, y:y+off-2, width:Math.max(1,x1-x0), height:13, rx:2, fill:c}, g);
            txt(g, v<0 ? x0-4 : x1+4, y+off+9, signed(v), {"text-anchor": v<0?"end":"start", "font-size":10.5});
          });
          hover(C, g, `<b>${esc(d.name)}</b><br>${d.series.map(([yy,v])=>`${yy}: ${fmtN(v)}`).join("<br>")}`);
        });
      }
    }catch(e){ console.warn("s4: 86286NED not available", e); }
  };

  /* ============================================================
     MANUAL — Social housing allocation: waiting times and competition
     ============================================================ */
  V2.notes[MAN_ALLOC] = "<b>What we found.</b> The six rows are not one table but four reports glued together. Waiting time exists only for Amsterdam (region and city), responses per listing only for Utrecht, and IJmond reports total responses instead. "
    + "Read side by side, they still tell one story. Every year only about 4 or 5 of every 100 corporation homes come free (lettings divided by the CBS corporation stock in 82900NED), so a seeker waits a decade, and each free home draws hundreds of responses. "
    + "In IJmond & Zuid-Kennemerland the total number of responses more than doubled in four years (0.5 → 1.1 million).";
  V2.warnings[MAN_ALLOC] = [
    {level:"bad", text:"Mixed units in one column: 'Responses per listing' holds 671 per listing for Utrecht but <i>total</i> responses for the year (0.5 and 1.1 million) for IJmond & Zuid-Kennemerland. They cannot be compared or plotted together."},
    {level:"warn", text:"Region and city are mixed: 'Amsterdam region' (14 municipalities) and 'Amsterdam (city)' are both listed, and the city's wait (9.8 years) is shorter than the region's (10.7), which is unusual. Probably a different definition (registration time vs. search time) or a different group (e.g. only regular, non-priority lettings). We could not check this: the source PDF is image-based and its text could not be extracted."},
    {level:"warn", text:"The drop from 12.1 to 10.7 years in a single year (2023→2024) coincides with about 9% more lettings (11,764 → 12,851). One year is not a trend, and allocation rules changed in several regions around 2024."},
    {level:"warn", text:"Numbers are stored as text ('11,764', '≈ 2,750'), so the table and CSV treat them as words, not numbers. 'Success rate 3%' has no stated definition (share of active seekers housed in a year?)."},
    {level:"warn", text:"'Social homes let' may include homes from landlords other than corporations, while our turnover rate divides by corporation homes only, so turnover may be slightly overstated."}
  ];

  V2.charts[MAN_ALLOC] = async (D, host, ctx) => {
    const iReg = colIdx(D,/^Region/i), iYear = colIdx(D,/^Year/i), iLet = colIdx(D,/let/i), iWait = colIdx(D,/waiting/i), iResp = colIdx(D,/Responses/i);
    const rows = (D.rows||[]).map(r=>({region:r[iReg], year:String(r[iYear]), let:num(r[iLet]), wait:num(r[iWait]), resp:num(r[iResp]), raw:r}));

    /* ---- Chart 1: the queue as long as a childhood ---- */
    const waits = rows.filter(r=>r.wait!=null);
    if(waits.length){
      const main = waits.find(r=>/region/i.test(r.region) && r.year==="2024") || waits[waits.length-1];
      const C = ctx.card(host, {
        headline: `A social-housing queue lasts as long as a childhood: ${main.wait} years in the ${main.region} (${main.year})`,
        sub: "Average waiting time of people who were offered a social home. One block = one year of waiting.",
        caption: "Register a newborn and the keys would arrive when the child starts secondary school. Most people only start counting at 18, so a first social home often comes around age 30.",
        wide: true });
      const W = 760, m = {l:170, r:60, t:34, b:12}, rowH = 34, H = m.t + waits.length*rowH + 70 + m.b, svg = C.svg(W,H);
      const maxY = Math.max(18, Math.ceil(d3.max(waits, d=>d.wait)));
      const X = d3.scaleLinear().domain([0,maxY]).range([m.l, W-m.r]), bw = X(1)-X(0);
      // childhood milestones
      const ms = [[0,"born"],[4,"starts primary school"],[12,"starts secondary school"],[18,"turns 18"]];
      ms.forEach(([v,s])=>{ el("line",{x1:X(v),x2:X(v),y1:m.t-8,y2:m.t+waits.length*rowH+8,stroke:"var(--grid)","stroke-dasharray":"3 3"},svg);
        txt(svg, X(v)+3, m.t-12, `${v} · ${s}`, {"font-size":10}); });
      waits.forEach((d,i)=>{
        const y = m.t + i*rowH + 6, g = el("g",{},svg);
        txt(g, m.l-10, y+15, `${d.region}, ${d.year}`, {"text-anchor":"end", class:"lbl", "font-weight": d===main?600:400});
        const full_ = Math.floor(d.wait), frac = d.wait - full_;
        for(let k=0;k<full_;k++) el("rect",{x:X(k)+1, y, width:bw-2, height:20, rx:2, fill: d===main?"var(--rent)":"var(--series-1)", opacity: d===main?1:.75},g);
        if(frac>0) el("rect",{x:X(full_)+1, y, width:Math.max(1,bw*frac-2), height:20, rx:2, fill: d===main?"var(--rent)":"var(--series-1)", opacity:.5},g);
        txt(g, X(d.wait)+6, y+15, `${d.wait} yrs`, {class:"lbl","font-weight":600});
        hover(C, g, `<b>${esc(d.region)}, ${d.year}</b><br>Average waiting time: ${d.wait} years${d.let?`<br>Social homes let: ${fmtN(d.let)}`:""}`);
      });
      // trend annotation 2023 -> 2024 for the region
      const r23 = waits.find(r=>/region/i.test(r.region)&&r.year==="2023"), r24 = waits.find(r=>/region/i.test(r.region)&&r.year==="2024");
      const yA = m.t + waits.length*rowH + 30;
      if(r23 && r24){
        const lt = r23.let && r24.let ? ` while lettings rose ${((r24.let/r23.let-1)*100).toFixed(0)}% (${fmtN(r23.let)} → ${fmtN(r24.let)})` : "";
        txt(svg, m.l, yA, `Amsterdam region: ${r23.wait} → ${r24.wait} years from 2023 to 2024${lt}.`, {class:"lbl"});
        txt(svg, m.l, yA+16, "More homes coming free shortens the wait, but one good year does not empty a decade-long queue.", {});
      }
    }

    /* ---- Chart 2: 671 responses, one key ---- */
    const ut = rows.find(r=>r.resp!=null && r.resp>1 && r.resp<100000);
    if(ut){
      const n = Math.round(ut.resp), cols = 40, s = 11, gp = 2.2;
      const nRows = Math.ceil(n/cols);
      const C = ctx.card(host, {
        headline: `${fmtN(n)} people respond to every social home in ${ut.region.replace(/\s*\(city\)/i,"")}, and one gets the key`,
        sub: `${ut.region}, ${ut.year}. Average responses per listing. One dot = one household.`,
        caption: `Your chance on a single listing is about 1 in ${fmtN(n)}${ut.let?`. Across the ${fmtN(ut.let)} homes let that year this adds up to roughly ${compact(n*ut.let)} responses`:""}. Most seekers respond every week for years, which is why waiting time, not luck, usually decides.` });
      const W = 520, m = {l:8, t:8}, H = m.t + nRows*(s+gp) + 28, svg = C.svg(W,H);
      const off = (W - cols*(s+gp))/2;
      for(let i=0;i<n;i++){
        const cx = off + (i%cols)*(s+gp) + s/2, cy = m.t + Math.floor(i/cols)*(s+gp) + s/2;
        const win = i===0;
        const c = el("circle",{cx, cy, r: win? s/2 : s/2-1.2, fill: win?"var(--rent)":"var(--context)", opacity: win?1:.85}, svg);
        if(win) hover(C, c, `<b>The one who gets the key</b><br>1 of ${fmtN(n)}`);
      }
      txt(svg, off, H-8, `● 1 gets the home`, {fill:"var(--rent)", "font-weight":600});
      txt(svg, off+120, H-8, `● ${fmtN(n-1)} keep waiting`, {});
    }

    /* ---- Chart 3: turnover — homes that come free per 100 corporation homes ---- */
    try{
      const S = await ctx.need("82900NED"); const F = f829(S), gd = geoDim(S)||"RegioS", td = timeDim(S)||"Perioden";
      const nameOf = c => label(S, gd, c);
      const AMS = ["Aalsmeer","Amstelveen","Amsterdam","Diemen","Edam-Volendam","Haarlemmermeer","Landsmeer","Oostzaan","Ouder-Amstel","Purmerend","Uithoorn","Waterland","Wormerland","Zaanstad"];
      // stock on 1 Jan of the letting year (best available); fall back to latest year present
      const stockFor = (names, y) => {
        const ys = [...new Set(S.raw.map(r=>yr(r[td])))].sort();
        const yy = ys.includes(+y) ? +y : ys[ys.length-1];
        let s = 0, found = 0;
        names.forEach(n=>{ const r = S.raw.find(r=>/^GM/.test(r[gd]) && cleanRegion(nameOf(r[gd])).replace(/\s*\(gemeente\)/i,"")===n && yr(r[td])===yy && r[F.corp]!=null);
          if(r){ s += r[F.corp]; found++; } });
        return found===names.length ? {s, y:yy} : null;
      };
      const items = [];
      rows.filter(r=>r.let!=null).forEach(r=>{
        let st = null;
        if(/Amsterdam region/i.test(r.region)) st = stockFor(AMS, r.year);
        else if(/Utrecht/i.test(r.region)) st = stockFor(["Utrecht"], r.year);
        else if(/Amsterdam \(city\)/i.test(r.region)) st = stockFor(["Amsterdam"], r.year);
        if(st) items.push({name:`${r.region}, ${r.year}`, let:r.let, stock:st.s, sy:st.y, rate:r.let/st.s*100});
      });
      if(items.length){
        const best = items[items.length-1];
        const avg = d3.mean(items, d=>d.rate);
        const C = ctx.card(host, {
          headline: `Only about ${Math.round(avg)} of every 100 corporation homes come free each year`,
          sub: "Social homes let in a year, per 100 homes owned by housing corporations (CBS 82900NED, stock on 1 January of that year). One square = one home.",
          caption: `At ${best.rate.toFixed(1)} per 100 it takes over ${Math.round(100/best.rate)} years before every home has changed tenants once. Turnover, not just building, sets the length of the queue: people who live in a cheap social home rarely move out.` });
        const cols = 50, s = 7, gp = 1.6, m = {l:150, t:6}, rowH = 2*(s+gp)+16;
        const W = 520, H = m.t + items.length*rowH + 4, svg = C.svg(W,H);
        items.forEach((d,i)=>{
          const y0 = m.t + i*rowH, g = el("g",{},svg);
          el("rect",{x:0,y:y0,width:W,height:rowH,fill:"transparent"},g);
          txt(g, m.l-10, y0+s+4, d.name, {"text-anchor":"end", class:"lbl"});
          txt(g, m.l-10, y0+s+17, `${d.rate.toFixed(1)} per 100`, {"text-anchor":"end", fill:"var(--rent)", "font-weight":600});
          const k = Math.round(d.rate);
          for(let j=0;j<100;j++) el("rect",{x:m.l+(j%cols)*(s+gp), y:y0+Math.floor(j/cols)*(s+gp), width:s, height:s, rx:1.5, fill: j<k?"var(--rent)":"var(--context)", opacity: j<k?1:.55}, g);
          hover(C, g, `<b>${esc(d.name)}</b><br>Homes let: ${fmtN(d.let)}<br>Corporation homes (1 Jan ${d.sy}): ${fmtN(d.stock)}<br>= ${d.rate.toFixed(1)} per 100`);
        });
      }
    }catch(e){ console.warn("s4: turnover chart skipped", e); }
  };

  /* ============================================================
     MANUAL — Field diary (blank template)
     ============================================================ */
  V2.warnings[MAN_DIARY] = [
    {level:"warn", text:"This table is still an empty template (one blank row). The chart below draws itself once you fill in at least a few listings with a number of responses and the hours since posting."}
  ];
  V2.charts[MAN_DIARY] = async (D, host, ctx) => {
    const iSeg = colIdx(D,/Segment/i), iResp = colIdx(D,/Responses/i), iH = colIdx(D,/Hours/i), iReg = colIdx(D,/^Region/i), iRent = colIdx(D,/Rent/i);
    const pts = (D.rows||[]).map(r=>({seg:String(r[iSeg]||"").toLowerCase(), resp:num(r[iResp]), h:num(r[iH]), reg:r[iReg], rent:num(r[iRent])})).filter(p=>p.resp!=null && p.h!=null);
    if(pts.length < 3){
      const C = ctx.card(host, {headline:"No observations yet: follow 20–30 listings for a week to fill this chart",
        sub:"Planned chart: responses (or queue position shown) against hours after posting, social vs. private.",
        caption:"Official reports give yearly averages. A diary shows how fast a listing fills up in its first hours, which no source publishes."});
      const W = 520, H = 160, svg = C.svg(W,H);
      el("rect",{x:40,y:10,width:460,height:110,fill:"none",stroke:"var(--grid)","stroke-dasharray":"4 4",rx:4},svg);
      txt(svg, 270, 70, "Your observations will appear here", {"text-anchor":"middle"});
      txt(svg, 270, 140, "hours after posting →", {"text-anchor":"middle", class:"axt"});
      return;
    }
    const C = ctx.card(host, {headline:`Responses pile up fast: median ${d3.median(pts,p=>p.resp)} responses on ${pts.length} listings you followed`,
      sub:"Each dot is one listing you observed. Orange = social, blue = private.",
      caption:"How quickly listings fill up shows why seekers have to react within minutes."});
    const W = 520, H = 300, m = {l:50,r:16,t:12,b:36}, svg = C.svg(W,H);
    const X = d3.scaleLinear().domain([0, d3.max(pts,p=>p.h)||1]).nice().range([m.l, W-m.r]);
    const Y = d3.scaleLinear().domain([0, d3.max(pts,p=>p.resp)||1]).nice().range([H-m.b, m.t]);
    Y.ticks(5).forEach(v=>{ el("line",{x1:m.l,x2:W-m.r,y1:Y(v),y2:Y(v),stroke:v===0?"var(--axis)":"var(--grid)"},svg); txt(svg, m.l-6, Y(v)+4, compact(v), {"text-anchor":"end"}); });
    X.ticks(6).forEach(v=> txt(svg, X(v), H-m.b+14, v, {"text-anchor":"middle"}));
    txt(svg, (m.l+W-m.r)/2, H-4, "hours after posting", {"text-anchor":"middle", class:"axt"});
    pts.forEach(p=>{ const c = el("circle",{cx:X(p.h), cy:Y(p.resp), r:4.5, fill: /soc/.test(p.seg)?"var(--rent)":"var(--series-1)", opacity:.85}, svg);
      hover(C, c, `<b>${esc(p.reg||"")}</b> ${esc(p.seg)}<br>${p.resp} responses after ${p.h} h${p.rent?`<br>€${fmtN(p.rent)}/month`:""}`); });
  };
})();
