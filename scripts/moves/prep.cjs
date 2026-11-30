const fs=require("fs"); const d3=require("d3-force");
const Graph=require("graphology"); const louvain=require("graphology-communities-louvain");
const R=Object.fromEntries(require("./regions.json").value.map(x=>[x.Key.trim(),x.Title]));
const pop=Object.fromEntries(require("./pop.json").value.map(r=>[r.WijkenEnBuurten.trim(),r]));
const price=Object.fromEntries(require("./price.json").value.filter(r=>r.GemiddeldeVerkoopprijs_1).map(r=>[r.RegioS.trim(),r.GemiddeldeVerkoopprijs_1]));
const geo=require("./geo2025.json");
// centroid (area-weighted, of largest polygon ring set) in lon/lat → simple equirect projection scaled for NL
function centroid(g){ let A=0,X=0,Y=0; const polys=g.type==="Polygon"?[g.coordinates]:g.coordinates;
  for(const p of polys){ const r=p[0]; for(let i=0,j=r.length-1;i<r.length;j=i++){ const f=r[j][0]*r[i][1]-r[i][0]*r[j][1]; A+=f; X+=(r[j][0]+r[i][0])*f; Y+=(r[j][1]+r[i][1])*f; } }
  return [X/(3*A), Y/(3*A)]; }
const cos=Math.cos(52.2*Math.PI/180);
const nodes=geo.features.map(f=>{ const c=f.properties.statcode; const [lon,lat]=centroid(f.geometry);
  return {c, n:R[c]? R[c].replace(/ \(gemeente\)$/,"").replace(/ \([A-Z][A-Za-z]*\.?\)$/,"") : f.properties.statnaam, pop:pop[c].AantalInwoners_5, homes:pop[c].Woningvoorraad_35, price:price[c]||null, mx:lon*cos, my:-lat}; });
const idx=Object.fromEntries(nodes.map((n,i)=>[n.c,i]));
const E=require("./moves2025.json").filter(e=>e[2]>0&&idx[e[0]]!=null&&idx[e[1]]!=null).map(([a,b,n])=>[idx[a],idx[b],n]);
nodes.forEach(n=>{n.out=0;n.in=0;}); E.forEach(([a,b,n])=>{nodes[a].out+=n;nodes[b].in+=n;});
nodes.forEach(n=>{ n.net=n.in-n.out; n.flag = n.net/n.pop < -0.2 ? "reception" : null; });
// normalise map coords to [-1,1] box
const fit=(kx,ky)=>{ const xs=nodes.map(n=>n[kx]), ys=nodes.map(n=>n[ky]); const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys); const s=2/Math.max(x1-x0,y1-y0);
  nodes.forEach(n=>{ n[kx]=+((n[kx]-(x0+x1)/2)*s).toFixed(4); n[ky]=+((n[ky]-(y0+y1)/2)*s).toFixed(4); }); return {mx:(x0+x1)/2,my:(y0+y1)/2,s,cos}; };
const mapFit=fit("mx","my");
// undirected weights excluding reception centres for communities + layout
const W={}; E.forEach(([a,b,n])=>{ if(nodes[a].flag||nodes[b].flag) return; const k=a<b?a+"-"+b:b+"-"+a; W[k]=(W[k]||0)+n; });
const G=new Graph({type:"undirected"}); nodes.forEach((n,i)=>G.addNode(i)); for(const k in W){ const [a,b]=k.split("-"); G.addEdge(a,b,{weight:W[k]}); }
const com=louvain(G,{getEdgeWeight:"weight",resolution:1.0,rng:(()=>{let s=7;return()=>(s=(s*16807)%2147483647)/2147483647;})()});
nodes.forEach((n,i)=>n.com=n.flag?-1:com[i]);
// renumber communities by size
const cs={}; nodes.forEach(n=>cs[n.com]=(cs[n.com]||0)+n.pop); delete cs[-1]; const order=Object.keys(cs).sort((a,b)=>cs[b]-cs[a]); nodes.forEach(n=>n.com=order.indexOf(String(n.com)));
// force layout: link each municipality to its strongest partners by relative tie strength
// intensity = flow / sqrt(outA*outB) (removes the "big cities talk to everyone" size effect)
const wt={}; for(const k in W){ const [a,b]=k.split("-").map(Number); wt[a]=(wt[a]||0)+W[k]; wt[b]=(wt[b]||0)+W[k]; }
const nb={}; for(const k in W){ const [a,b]=k.split("-").map(Number); const I=W[k]/Math.sqrt(wt[a]*wt[b]); (nb[a]??=[]).push([b,I,k]); (nb[b]??=[]).push([a,I,k]); }
const keep=new Map(); for(const a in nb){ nb[a].sort((x,y)=>y[1]-x[1]).slice(0,6).forEach(([b,I,k])=>keep.set(k,I)); }
const Is=[...keep.values()], Imax=Math.max(...Is);
const links=[...keep].map(([k,I])=>{const [a,b]=k.split("-").map(Number); return {source:a,target:b,I:I/Imax};});
const sim=d3.forceSimulation(nodes.map((n,i)=>({i,x:n.mx*300,y:n.my*300,r:1.5+Math.sqrt(n.pop)/60})))
  .force("link",d3.forceLink(links).id(d=>d.i).distance(l=>14+40*(1-Math.sqrt(l.I))).strength(l=>0.25+0.75*Math.sqrt(l.I)))
  .force("charge",d3.forceManyBody().strength(-22).distanceMax(220))
  .force("collide",d3.forceCollide(d=>d.r+1.5))
  .force("x",d3.forceX(0).strength(0.02)).force("y",d3.forceY(0).strength(0.02)).stop();
for(let i=0;i<1500;i++) sim.tick();
sim.nodes().forEach(s=>{nodes[s.i].fx=s.x; nodes[s.i].fy=s.y;});
{ // fit force layout on regular municipalities only; park reception centres just outside the cloud
  const reg=nodes.filter(n=>!n.flag); const xs=reg.map(n=>n.fx), ys=reg.map(n=>n.fy);
  const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys), s=2/Math.max(x1-x0,y1-y0);
  nodes.forEach(n=>{ n.fx=(n.fx-(x0+x1)/2)*s; n.fy=(n.fy-(y0+y1)/2)*s; });
  nodes.filter(n=>n.flag).forEach((n,k)=>{ const a=Math.atan2(n.fy,n.fx); n.fx=Math.cos(a)*1.08; n.fy=Math.sin(a)*1.08; });
  nodes.forEach(n=>{ n.fx=+n.fx.toFixed(4); n.fy=+n.fy.toFixed(4); });
}
// findings
const ok=e=>!nodes[e[0]].flag&&!nodes[e[1]].flag;
const tot=E.reduce((a,e)=>a+e[2],0), totOk=E.filter(ok).reduce((a,e)=>a+e[2],0);
let cheaper=0,pricier=0; E.filter(ok).forEach(([a,b,n])=>{ const r=nodes[b].price/nodes[a].price; if(r<0.95) cheaper+=n; else if(r>1.05) pricier+=n; });
const ams=idx.GM0363; let aOut=0,aCheap=0,aW=0; E.filter(e=>e[0]===ams&&ok(e)).forEach(([a,b,n])=>{aOut+=n; if(nodes[b].price<nodes[a].price){aCheap+=n;} aW+=n*nodes[b].price;});
const recep=nodes.filter(n=>n.flag); const recOut=E.filter(e=>nodes[e[0]].flag).reduce((a,e)=>a+e[2],0);
const comms=order.map((_,ci)=>{ const m=nodes.filter(n=>n.com===ci).sort((a,b)=>b.pop-a.pop); return {i:ci, size:m.length, pop:m.reduce((a,n)=>a+n.pop,0), top:m.slice(0,3).map(n=>n.n)}; });
const internal=E.filter(ok).filter(([a,b])=>nodes[a].com===nodes[b].com).reduce((a,e)=>a+e[2],0);
const facts={mapFit,year:2025,total:tot,totalOk:totOk,edges:E.length,cheaper,pricier,similar:totOk-cheaper-pricier,
  ams:{name:"Amsterdam",out:aOut,in:nodes[ams].in,net:nodes[ams].net,cheapShare:aCheap/aOut,avgDestPrice:aW/aOut,price:nodes[ams].price},
  reception:{names:recep.map(n=>n.n),out:recOut},communities:comms,internalShare:internal/totOk};
console.log(JSON.stringify(facts,null,1));
const outN=nodes.map(n=>({c:n.c,n:n.n,pop:n.pop,price:n.price,in:n.in,out:n.out,com:n.com,flag:n.flag,mx:n.mx,my:n.my,fx:n.fx,fy:n.fy}));
fs.mkdirSync("/Volumes/A055/magazine-visuals/public/moves",{recursive:true});
fs.writeFileSync("/Volumes/A055/magazine-visuals/public/moves/moves-2025.json",JSON.stringify({facts,nodes:outN,edges:E.flat()}));
{ const g=require("./geo2025.json"); const r=v=>Math.round(v*1e4)/1e4;
  const feats=g.features.map(f=>({c:f.properties.statcode, t:f.geometry.type, k:(f.geometry.type==="Polygon"?[f.geometry.coordinates]:f.geometry.coordinates).map(p=>p.map(ring=>ring.filter((_,i)=>i%2===0||i===ring.length-1).map(([x,y])=>[r(x),r(y)])))}));
  fs.writeFileSync("/Volumes/A055/magazine-visuals/public/moves/gemeenten-2025.json",JSON.stringify(feats)); }
console.log("bytes",fs.statSync("/Volumes/A055/magazine-visuals/public/moves/moves-2025.json").size);
