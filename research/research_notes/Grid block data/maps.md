# Maps and geographic data of Dutch grid congestion (netcongestie), as of 12 December 2026

Status key: **[V]** means I opened or fetched it myself (curl or WebFetch) on 12 Dec 2026. **[U]** means it comes only from a search snippet or a third party and was not checked against the primary source.

## 1. Netbeheer Nederland capaciteitskaart: endpoints, downloads, data shape, current numbers

### Takeaway
The capaciteitskaart has a public, unauthenticated CSV export, linked from its own Info page. It has six CSVs plus a TXT codebook. The main file is `congestie_pc6.csv`: 466,222 six-digit postcodes (PC6), each with an offtake (afname) and feed-in (opwek) colour class (-1/0/1/2/3), its RNB supply area, TenneT station, grid operator, municipality and province. There are no polygons in the export. The map draws PC6 and supply-area polygons from a MapTiler vector tileset, so for a map you join the CSV to CBS/PDOK postcode polygons. In the 4 Dec 2026 export, 58.2% of PC6s are red (class 3, "tekort met wachtrij") for afname. Weighted by land area through PC4, about 57% of the country is red for afname and about 22% red for feed-in.

### Cited Findings

**How the web app is built and which endpoints it calls [V]**
- The site is a React Router SSR app. Its embedded `publicEnv` holds `VITE_BACKEND_URL = https://data.partnersinenergie.nl` and `CAPACITEITSKAART_TILES_URL = https://api.maptiler.com/tiles/105ba28a-afb8-4232-ac3d-0b40bf3fc76c/tiles.json?key=…`. The base map is a MapTiler style (`api.maptiler.com/maps/26af4bd0-…/style.json`). — [capaciteitskaart HTML](https://capaciteitskaart.netbeheernederland.nl/) [V]
- The vector source is named `martinpc6`. Its source layers are named `${map}_${afname|opwek}fgb`, which gives the PC6 fill layers (e.g. `totaal_afnamefgb`, `rnb_opwekfgb`, `tennet_afnamefgb`), and `${map}_gebied_${afname|opwek}fgb`, which gives the supply-area polygons (outline and hover, minzoom 6). The suffixes suggest FlatGeobuf sources served through a Martin tile server. The fill colour is interpolated on the feature property `color_code`: -1 = rgba(103,117,144) grey, 0 = transparent, 1 = rgb(255,216,11) yellow, 2 = rgb(252,149,0) orange, 3 = rgb(233,7,15) red. The filters use the feature properties `RNB` and `provincie`. — page bundle `/assets/page-BEISLuIo.js` on [capaciteitskaart.netbeheernederland.nl](https://capaciteitskaart.netbeheernederland.nl/) [V]
- I did not fetch the MapTiler tiles. The tileset needs the app's MapTiler key and site headers, and that request was blocked. The tile geometry is therefore unverified, and the CSV route below is the clean way in.
- First-party JSON API (POST, JSON body, no key) [V]:
  - `POST https://capaciteitskaart.netbeheernederland.nl/api/servicearea/find` with body `{"postalCode6":"3511AA","gridOperatorType":"RNB"|"TENNET"|"TOTAAL","energyFlowDirection":"WITHDRAWAL"|"INJECTION"}` returns `{"serviceArea":{"id":"CM60"}}`. With `TOTAAL` it returned `null`.
  - `POST …/api/servicearea/get` with body `{"id":"CM60"}` returns one area record. Fields: `id, name, rnb, existingTransportCapacityWithdrawal/Injection` (e.g. "360 MW"), `requiredTransportCapacity…` ("503.4 MW"), `uniqueRequestsWithdrawal/Injection` ("193"/"27"), `queueWithdrawal/Injection` ("28.9 MW"/"20.4 MW"), `bboxLeft/Right/Top/Bottom`, `tennetWithdrawalMax/InjectionMax` (TenneT colour 0–3), `yearSolvedWithdrawal/Injection`, `tennetYearSolved…`, `projects[]` (planned expansions with phase and year), `information`, `congestionUrl`, `history`. The example is Utrecht Lage Weide (Stedin): queue 193 requests / 28.9 MW for afname, solved 2034. Its `history` was `null`. — [capaciteitskaart API](https://capaciteitskaart.netbeheernederland.nl/api/servicearea/get) [V]
- The legend has 5 states: "Transportcapaciteit beschikbaar zonder wachtrij" (0, transparent), "…beperkt beschikbaar zonder wachtrij" (1, yellow), "Gebied is in onderzoek met wachtrij" (2, orange), "Tekort aan transportcapaciteit met wachtrij" (3, red), "Kleur wordt later toegevoegd" (-1, grey). It has three map layers: Totaal, Regionale Netbeheerder (MV), TenneT (HV), each in afname and teruglevering versions. — [Algemene info](https://capaciteitskaart.netbeheernederland.nl/info/algemene-info) [V]

**The export / download (this is the dataset to use) [V]**
- The Info page section "Export van de brondata van de kaart" links these files (the Info page links to them directly; they are not behind a login):
  - `https://capaciteitskaart.netbeheernederland.nl/api/download/congestie_pc6.csv`: 47.3 MB, 466,222 rows
  - `…/api/download/voedingsgebieden.csv`: 606 RNB supply areas
  - `…/api/download/tennetgebieden.csv`: 23 TenneT congestion areas
  - `…/api/download/tennetcongestie.csv`: 272 TenneT stations with afname/opwek colour
  - `…/api/download/voedingsgebieden_year_granularity.csv`: 860 rows; forecast capacity per area per year 2026–2036
  - `…/api/download/projecten.csv`: 934 planned grid expansions
  - `…/api/download/brondata_documentatie.txt`: codebook, "versie 2.0, 2024-11-20"
  - — [Algemene info](https://capaciteitskaart.netbeheernederland.nl/info/algemene-info) [V]
- Each download 302-redirects to a pre-signed S3 URL (`capaciteitskaart-prd-sf12-data-portal-prd-euc1-905418303621.s3.eu-central-1.amazonaws.com/public/<file>`, 3 h expiry). Always fetch through the `/api/download/` URL. All files had `Last-Modified: Fri, 04 Dec 2026 15:16 GMT`. — HTTP headers [V]
- Format: semicolon-separated, comma as decimal separator (from the codebook). `congestie_pc6.csv` columns: `postcode;afname;opwek;voedingsgebied_id;voedingsgebied_naam;tennet_id;RNB_postcode;Gemeentecode;Gemeentenaam;provincie`. `voedingsgebieden.csv` columns: `voedingsgebied_id;jaar;aanwezige_transportcapaciteit_invoeding/afname (MW);benodigde_… (MW);unieke_verzoeken_…;wachtrij_… (MW);voorspelde_capaciteit_…;info;congestie_url;jaartal_opgelost_invoeding/afname;…;RNB;provincie`. — [brondata_documentatie.txt](https://capaciteitskaart.netbeheernederland.nl/api/download/brondata_documentatie.txt) [V]
- Licence: no licence is stated on the map, its Info page or the codebook. There is only a disclaimer: indicative data, a momentopname, no rights can be derived from it. — [Algemene info](https://capaciteitskaart.netbeheernederland.nl/info/algemene-info) [V]
- The Feb 2023 relaunch added the "export van de onderliggende data" ([Solar Magazine, 2 Feb 2023](https://solarmagazine.nl/nieuws-zonne-energie/i28914/netbeheerders-breiden-landelijke-capaciteitskaart-stroomnet-uit-met-nieuwe-functies)) [V]. A Nov 2024 version introduced the three layers, including TenneT HV ([Solar Magazine i39001](https://solarmagazine.nl/nieuws-zonne-energie/i39001/landelijke-capaciteitskaart-stroomnet-uit-met-situatie-hoogspanningsnet)) [U].

**When the data was last refreshed, per operator (page "Laatst vernieuwd") [V]**
- Enexis: all data points 01-12-2026. Liander: all 27-11-2026. Stedin: colours and year solved 24-11-2026; queue, capacity and expansions 30-10-2026. TenneT: all 04-12-2026. Coteq, Rendo and Westland are not listed separately. — [Laatst vernieuwd](https://capaciteitskaart.netbeheernederland.nl/info/laatst-vernieuwd) [V]

**My own tallies of the 4 Dec 2026 export [V, computed from congestie_pc6.csv]**
- National PC6 counts, afname: 0 transparent 83,200 (17.8%), 1 yellow 73,754 (15.8%), 2 orange 37,698 (8.1%), 3 red 271,534 (58.2%), -1 grey 36.
- National PC6 counts, opwek: 0 223,149 (47.9%), 1 87,494 (18.8%), 2 95,628 (20.5%), 3 59,915 (12.9%), -1 36.
- PC6 rows by operator: Liander 179,710; Enexis 160,836; Stedin 117,134; Westland 3,351; Coteq 3,270; Rendo 1,921.
- 606 RNB supply areas, 240 TenneT stations referenced, 343 municipality names.
- Area-weighted share. I joined PC6 to PC4 and used CBS 2024 PC4 polygons from PDOK WFS: 4,071 polygons, 35,071 km², planar area in RD New. With each PC4 weighted by its share of PC6 in each class:
  - afname: transparent 20.4%, yellow 13.3%, orange 9.3%, **red 56.9%**
  - opwek: transparent 34.7%, yellow 13.3%, orange 30.2%, **red 21.8%**
  - The majority-class method gives almost the same result (afname red 57.0%).
- Supply areas by modal PC6 class, afname: red 270, yellow 170, transparent 95, orange 35 (plus 36 one-postcode pseudo-areas coded -1). Opwek: transparent 246, yellow 158, orange 116, red 50.
- Queue totals summed over `voedingsgebieden.csv`: afname 22,305 unique requests / 8,046 MW; invoeding 8,552 requests / 6,253 MW. This is close to the official H1-2026 figures in section 3, which are 15,498 and 8,558 requests. The afname request count in the CSV is higher, probably because requests are double-counted across areas or there are timing differences. Treat this as an inference.
- `jaartal_opgelost_afname`: 314 areas blank; the rest are spread from 2026 (59) through 2038 (2). Peaks are 2029 (38), 2030 (35), 2031 (33) and 2032 (32).
- `tennetcongestie.csv` (272 stations): afname red 189, yellow 71, transparent 12. Opwek red 198, transparent 68, yellow 6.
- `tennetgebieden.csv` (23 TenneT congestion areas). Selected afname queues: Flevopolder-Utrecht-Gelderland 3,932 MW (18 requests); Limburg 3,479 MW; Noord-Holland 3,442 MW (30); Noord-Brabant 2,035 MW (19); Noordelijk Zuid-Holland 1,396 MW; Haven van Rotterdam 792 MW; Zeeland 580 MW; Enschede 449 MW. Most "opgelost" years are 2032–2036.

### Inferences
- Which layer the PC6 colour belongs to is not certain. In 169,409 PC6s the PC6 afname code is **lower** than the code of its TenneT station, so it cannot be max(RNB, TenneT). It is therefore most likely the **RNB (MV) layer**, not the "Totaal" layer. The "Totaal" map on the website may look redder than these tallies, and the caption should say "regional grid (MV) congestion".
- PC6 share is effectively a share of addresses (PC6 are tiny in cities, large in rural areas). Use the PC4-area figure (~57% red) for "share of the country" and the PC6 figure (~58%) for "share of postcodes". The two happen to be close.
- For a magazine map: join `congestie_pc6.csv` on `postcode` to CBS PC6 polygons (PDOK WFS `https://service.pdok.nl/cbs/postcode6/2024/wfs/v1_0`, typeName `postcode6:postcode6`) [V capabilities]. For a lighter map, aggregate to PC4 (`https://service.pdok.nl/cbs/postcode4/2024/wfs/v1_0`, typeName `postcode4:postcode4`, ~41 MB GeoJSON in 5 pages of 1,000) [V downloaded]. Supply-area polygons can be made by dissolving PC6 on `voedingsgebied_id`.

### Gaps
- github.com/Netbeheer-Nederland/capaciteitskaart: `gh` reports the owner "Netbeheer-Nederland" does not exist as a user or org (12 Dec 2026), so I could not check it. The data-model v2.1 found earlier may live under another org name.
- I found no licence statement for the export. Ask Netbeheer Nederland before republishing the raw data. A visual derived from it, credited to the source, is ordinary practice.
- The export has no geometry. MapTiler vector tiles were not fetched (they need the app's key).
- The `history` field in `/api/servicearea/get` was null for the tested area. I did not test whether other areas carry history.

## 2. Operator open data (Liander, Stedin, Enexis, Westland, Coteq, Rendo, TenneT; PDOK, data.overheid.nl, ArcGIS)

### Takeaway
No operator publishes a current, machine-readable congestion-area layer as open data. The national capaciteitskaart CSV export is the only one, and it already covers all six RNBs plus TenneT. The operators' open-data pages list consumption, generation and asset data, but nothing on congestion polygons.

### Cited Findings
- Liander "Transportschaarste (Beschikbare capaciteit elektriciteitsnet)" on data.overheid.nl: status Beschikbaar, **Bijgewerkt 12-12-2022**, licence CC-BY 4.0. It is just a link to an HTML page (`liander.nl/grootzakelijk/transportschaarste/beschikbaarheid-capaciteit`), which now redirects to `https://www.liander.nl/grootzakelijk/capaciteit-op-het-net/capaciteit-per-regio`. It is stale and not a data file. — [data.overheid.nl](https://data.overheid.nl/dataset/transportschaarste-beschikbare-capaciteit-elektriciteitsnet) [V]
- Liander publishes per-area congestion pre-announcements and congestion-management study PDFs (e.g. Ruigoord v13, 27 Feb 2025; Leeuwarden v19, Nov 2024). These are documents, not GIS. — [Liander PDF example](https://liander.nl/-/media/files/vooraankondigingen-transportschaarstepublicaties/publicaties-27-02-2025/20250227-vooraankondigingsdocument-congestiegebied-ruigoord-v13.pdf) [U]
- Stedin's open data page lists only gasvervangingsdata, liggingsdata kabels en leidingen, opgesteld vermogen and verbruiksgegevens. There is no congestion layer. Congestion information is on HTML pages (`/zakelijk/energietransitie/beschikbare-netcapaciteit/congestie`, `/wachtlijst`) and a Nov 2025 "congestiechecker" tool. — [Stedin open data](https://www.stedin.net/zakelijk/open-data) [V]; [Solar Magazine on congestiechecker](https://solarmagazine.nl/nieuws-zonne-energie/i42068/stedin-lanceert-nieuwe-congestiechecker-voor-inzicht-in-capaciteit-stroomnet) [U]
- Enexis's open data page lists consumption data (small users), generation data (small and large users), and a "Profiel station congestiemanagement" example profile. These are sent by email on request. "De kengetallen zijn niet meer als download beschikbaar." There is no congestion map download. — [Enexis open data](https://www.enexis.nl/over-ons/open-data) [V]
- Enexis Open Asset Data (CC0 zip, shapefiles, >200 MB) and POI data (MV stations) on data.overheid.nl: useful for station locations, not congestion status. — [data.overheid.nl Enexis assetdata](https://data.overheid.nl/en/dataset/enexis-assetdata) [U]
- Energie Dataportaal (data.partnersinenergie.nl): the joint RNB data shop with a theme "Netcapaciteit & Flexibiliteit". It is also the backend of the capaciteitskaart (`VITE_BACKEND_URL`). Its catalogue is JS-rendered, so I could not enumerate products. — [Energie Dataportaal](https://data.partnersinenergie.nl/) [V home page only]
- TenneT: HV assets are published on ArcGIS Online ("TenneT Assets (hoogspanning)", which TenneT says is public domain per the OSM wiki). That is network geometry, not congestion. TenneT congestion status is in the capaciteitskaart `tennetcongestie.csv` / `tennetgebieden.csv`. — [OSM wiki](https://wiki.openstreetmap.org/wiki/Power_networks/Netherlands/TenneT_Hoogspanning_Dataset) [U]
- Westland Infra, Coteq, Rendo: no separate open congestion data found. They are covered by the capaciteitskaart export (RNB_postcode = Westland 3,351 PC6; Coteq 3,270; Rendo 1,921). [V via CSV]
- PDOK: no congestion or capacity service found. The PDOK index search endpoint returned 404, and the Liander electricity-network WMS path I tried returned nothing. The only relevant PDOK layers are the CBS PC4/PC6 polygons used for the join. [V]

### Inferences
- A 2022 Vivet/data.overheid presentation said Liander offered "via PDOK een WMS, WFS en download met 6 kaartlagen", which may have included capacity layers ([data.overheid.nl PDF](https://data.overheid.nl/sites/default/files/uploaded_files/221108%20Sessie2%20Vivet%20Energie%20infrastructuur.pdf), [U]). Whatever it was, it is not current.

### Gaps
- I did not check the Energie Dataportaal product list (JS-only) or Liander's "capaciteit per regio" page for embedded feeds.
- I did not find any ArcGIS FeatureServer with congestion polygons. Geteld.nl claims its numbers come from "open ArcGIS-lagen achter de capaciteitskaart", but the current app uses MapTiler/Martin, not ArcGIS. This is unverified and possibly outdated.

## 3. History: how congestion spread over time (2020–2026)

### Takeaway
I found **no official time series of the congested area or share of the country**. The capaciteitskaart publishes only the current snapshot, and Wayback captured only the 302 redirects to the CSVs, which point to expired S3 links. The best official series is the **waiting list** (requests and MW) in Netbeheer Nederland's "Stand van de Uitvoering" / LAN progress reports, 2022 to H1 2026. One third party (Geteld.nl) started a per-province archive of red-area counts on 24 Aug 2026.

### Cited Findings

**Waiting lists at the regional operators (RNB), large consumers** [V, from PDF text]
- Afname, unique requests: 2022 **668**; 2023 **6,065**; 2024 **11,922**; 1 Sep 2025 **14,044**; end 2025 **15,154**; 30 Jun 2026 **15,498**.
- Afname, MW: 2022 **811**; 2023 **3,472**; 2024 **6,739**; 1 Sep 2025 **9,131**; end 2025 **9,305**; 30 Jun 2026 **9,986**.
- Sources: [Stand van de Uitvoering, Sept 2025](https://www.netbeheernederland.nl/sites/default/files/2025-10/stand_van_de_uitvoering_halfjaarpublicatie_2025.pdf) (p.3 and p.10, reference date 1 Sep 2025) and [LAN Actualisatie voortgang najaar 2026, Oct 2026](https://www.tweedekamer.nl/downloads/document?id=2026D48719) (pp.21–22).
- The year-by-year values come from chart labels extracted from the PDFs. The 2022 value of 668 (with 811 MW) is an extracted chart label. Check it against the chart image before printing.
- H1 2026 flows: afname had 2,656 new requests, 1,699 honoured and 613 other outflow. Invoeding had 364 new, 182 honoured and 236 other. — [LAN Oct 2026](https://www.tweedekamer.nl/downloads/document?id=2026D48719) [V]
- Since 1 Jul 2026, small users (kleinverbruik) in congestion areas are on the same waiting list. This is not yet in the H1 2026 figures, and the report expects afname requests to rise sharply. — [LAN Oct 2026](https://www.tweedekamer.nl/downloads/document?id=2026D48719) [V]
- Invoeding (feed-in), unique requests: 2022 **1,991**; 2023 **6,423**; 2024 **8,440**; 2025 **8,612**; H1 2026 **8,558**. MW: **1,278 / 3,108 / 4,123 / 5,027 / 5,693**. — [LAN Oct 2026](https://www.tweedekamer.nl/downloads/document?id=2026D48719) [V]

**TenneT waiting list (HV)** [V]
- Invoeding requests: **104 / 227 / 256 / 168 / 156** (2022 / 2023 / 2024 / 2025 / H1 2026). GW: **52.0 / 76.8 / 55.4 / 27.6 / 26.1**. — [LAN Oct 2026](https://www.tweedekamer.nl/downloads/document?id=2026D48719)
- Afname requests: **107 / 237 / 279 / 212** (2022–Sep 2025). GW: **26.4 / 57.8 / 65.8 / 38.0**. On 30 Jun 2026: **205** afname and **156** invoeding. The fall since 2024 is from list clean-up and alternative transport rights; about half of the end-2024 requests were honoured or cancelled in 2025. — [SvdU Sept 2025](https://www.netbeheernederland.nl/sites/default/files/2025-10/stand_van_de_uitvoering_halfjaarpublicatie_2025.pdf); [LAN Oct 2026](https://www.tweedekamer.nl/downloads/document?id=2026D48719)

**Map snapshots and the evolution of the map**
- Wayback has the old (2021–2024) capaciteitskaart, a Mapbox GL app using styles `mapbox://styles/clearright/ckkws58cn5al617n4uy9htg58` (2021) and `…/ckv10nnm52blc14qkzlqbbgws` (2022). Captures: 16 Apr 2021; 13 Aug 2022 (page says "Bijgewerkt: 04-08-2022 09:11"); 29 Feb 2024 ("Bijgewerkt: 29-02-2024 09:21"). The data was baked into Mapbox tiles, so the archived HTML has no data, and it is unclear whether any tiles were archived. — [Wayback 2022](https://web.archive.org/web/20220813030055/https://capaciteitskaart.netbeheernederland.nl/?layer=afname) [V]
- Wayback captured `/api/download/*.csv` on 20 Sep, 25 Oct and 27 Nov 2026, but only as 302s to expiring S3 URLs. No archived CSV body was found, and the CDX query for the S3 host timed out. — [Wayback CDX](https://web.archive.org/cdx/search/cdx?url=capaciteitskaart.netbeheernederland.nl/api/download/*) [V]
- Version history of the map:
  - Jan 2024: new station-level version.
  - Jun 2024: colour classes added.
  - Nov 2024: three layers (Totaal/RNB/TenneT), codebook v2.0 dated 2024-11-20.
  - Sources: [Solar Magazine i39001](https://solarmagazine.nl/nieuws-zonne-energie/i39001/landelijke-capaciteitskaart-stroomnet-uitgebreid-met-situatie-hoogspanningsnet) [U, via search summary]; codebook date [V]
  - Because the class definitions changed in 2024, maps before mid-2024 are not directly comparable to the current four-class scheme.

**Third-party snapshot counts (not official; definitions differ)**
- Geteld.nl, reference date 24 Aug 2026: **432 of 952** "voedingsgebieden" red for afname (45.4%) and **82** red for teruglevering (8.6%). This counts areas regardless of size and includes TenneT stations as areas, so some are double-counted. The CSV is CC BY 4.0: `https://geteld.nl/data/netcongestie-archief/netcongestie-archief.csv` (24 rows = 12 provinces × 2 directions, one date only). — [Geteld capaciteitskaart](https://geteld.nl/netcongestie/capaciteitskaart/) [V]; [Geteld archief](https://geteld.nl/data/netcongestie-archief/) [V]
- netcongestiekaartnederland.nl ("stand september 2026"): 328 areas red for afname, 60 for teruglevering, out of 586. — [search snippet](https://netcongestiekaartnederland.nl/) [U]
- netcapaciteitcheck.nl (data as of 30 Oct 2026): 194 of 342 municipalities "dominant vol met wachtrij" for afname. — [search snippet](https://netcapaciteitcheck.nl/netcongestie-kaart) [U]

### Inferences
- The export is refreshed in place and not versioned. A historical map series from now on means archiving `congestie_pc6.csv` yourself, monthly or quarterly. The 4 Dec 2026 copy downloaded for this research is in `/private/tmp/claude-501/s/533995291111/scratchpad/ckdl/`. The scratchpad can be cleared, so copy it somewhere durable to keep it.
- For a "spread over time" graphic, the defensible series is the RNB afname waiting list: 668 → 6,065 → 11,922 → 15,154 → 15,498 requests (2022–mid-2026) and 811 → 9,986 MW. Pair it with today's map. Present area-share numbers only as a 2026 snapshot.

### Gaps
- No official yearly count of congested areas or share of the country exists for 2020–2025. Before 2023 I found no waiting-list numbers either.
- I did not retrieve consecutive official congestion maps (e.g. press-release images from 2021–2024). They likely exist as images in Netbeheer Nederland or Solar Magazine news posts, but I did not verify any.
- I did not check NOS or FD map articles; search surfaced only intros.

## 4. Province- and municipality-level counts

### Takeaway
Both can be computed directly from `congestie_pc6.csv`, which carries a province and municipality on every postcode. Red afname share is highest in Friesland and Noord-Holland (87% of PC6), and lowest in Limburg (18%) and Zeeland (24%).

### Cited Findings
- Percent of PC6 per class, afname 0/1/2/3, by province (4 Dec 2026 export) [V, computed]. The last column is the share of PC6 red for feed-in.

| Province | PC6 | afname 0/1/2/3 (%) | opwek red (%) |
|---|---|---|---|
| Drenthe | 15,640 | 16/0/17/67 | 43 |
| Flevoland | 11,742 | 1/16/5/78 | 2 |
| Friesland | 21,547 | 6/4/3/87 | 0 |
| Gelderland | 59,688 | 6/11/13/70 | 0 (56% orange) |
| Groningen | 18,502 | 25/7/24/43 | 37 |
| Limburg | 31,325 | 71/2/9/18 | 20 |
| Noord-Brabant | 66,901 | 44/3/14/39 | 31 |
| Noord-Holland | 70,284 | 4/9/1/87 | 0 |
| Overijssel | 33,512 | 11/13/20/55 | 19 |
| Utrecht | 33,714 | 5/37/0/58 | 11 |
| Zeeland | 14,413 | 2/70/5/24 | 26 |
| Zuid-Holland | 87,364 | 12/31/2/55 | 6 |

  1,590 PC6 have a blank province.
- Municipalities, afname [V, computed]:
  - 98 of 343 municipalities have more than 99% of their PC6 red.
  - 300 have at least some red.
  - 32 have no red or orange at all, mostly in South Limburg, Zeeland, the Brabant border and the Rotterdam-west/Delft area. They include Heerlen, Kerkrade, Landgraaf, Vaals, Goes, Vlissingen, Sluis, Hulst, Borsele, Delft, Schiedam, Vlaardingen, Maassluis, Midden-Delfland, IJsselstein, Baarle-Nassau, Bladel, Gemert-Bakel and Goeree-Overflakkee.
- Geteld per province, 24 Aug 2026, red / total supply areas, afname: Noord-Holland 124/165 (75.2%); Friesland 37/67 (55.2%); Gelderland 101/191 (52.9%); Utrecht 25/56; Flevoland 19/45; Overijssel 18/46; Zuid-Holland 70/199; Noord-Brabant 17/54; Drenthe 6/27; Groningen 8/40; Limburg 6/37; Zeeland 1/25. Teruglevering red is highest in Drenthe (8/27) and Noord-Brabant (15/54). — [Geteld archief CSV](https://geteld.nl/data/netcongestie-archief/netcongestie-archief.csv) [V]

### Inferences
- The province ranking by area count (Geteld) and by postcode share (my tally) broadly agree: Noord-Holland, Friesland, Gelderland and Flevoland are worst for afname, Limburg and Zeeland are least affected. The exact percentages differ because one counts areas and the other counts addresses.
- Feed-in congestion has a different geography from offtake: red in Drenthe, Groningen and Brabant; orange in Friesland and Gelderland. That suits a two-panel afname/invoeding map.

### Gaps
- No official province or municipality tables are published by Netbeheer Nederland. All of the above is derived.
- 1,590 PC6 lack a province. Assign them from the PC6 polygons if needed.
