import fs from "node:fs";
const year=process.argv[2];
const f=encodeURIComponent(`Perioden eq '${year}JJ00' and startswith(RegioVanVestiging,'GM') and startswith(RegioVanVertrek,'GM') and TussenGemeentenVerhuisdePersonen_1 gt 0`);
let rows=[],skip=0;
while(true){ const u=`https://opendata.cbs.nl/ODataFeed/odata/81734NED/TypedDataSet?$format=json&$top=10000&$skip=${skip}&$filter=${f}`;
  const r=await fetch(u); if(!r.ok){console.log(r.status, (await r.text()).slice(0,300)); break;}
  const v=(await r.json()).value; rows=rows.concat(v); skip+=v.length; process.stderr.write(rows.length+" "); if(v.length<10000) break; }
fs.writeFileSync(`moves${year}.json`,JSON.stringify(rows.map(r=>[r.RegioVanVertrek.trim(),r.RegioVanVestiging.trim(),r.TussenGemeentenVerhuisdePersonen_1])));
const tot=rows.reduce((a,r)=>a+r.TussenGemeentenVerhuisdePersonen_1,0); const nodes=new Set(rows.flatMap(r=>[r.RegioVanVertrek,r.RegioVanVestiging]));
console.log("\n",year,"edges",rows.length,"people",tot,"nodes",nodes.size);
