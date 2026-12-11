# Grid congestion (netcongestie) as a barrier to Dutch housing construction: source catalogue and key facts

Research date: 6 December 2026. "Verified" means the page or PDF text was opened and read. "Unverified" means the claim was only seen in a search snippet or secondary write-up.

## Q1. What is the Netbeheer Nederland capaciteitskaart, and can its data be downloaded or tracked over time?

### Takeaway
The national capaciteitskaart is an interactive map that shows, for each station area, transport capacity for afname (offtake) and invoeding/teruglevering (feed-in), with a queue (wachtrij) status. It has views for all operators combined ("Totaal"), the regional operators and TenneT. There is a published open data model (JSON Schema/LinkML on GitHub) behind it. I did not confirm a public bulk CSV/GeoJSON download or any history in the map itself. The usable time series of queue sizes is in Netbeheer Nederland's half-yearly "Stand van de Uitvoering" reports, which are PDF only.

### Cited Findings
- **The map (verified).** It has "Afname" and "Teruglevering/invoeding" tabs and three views: Totaal, Regionale Netbeheerder and TenneT (paths /totaal/afname, /totaal/invoeding, /rnb/afname, /tennet/afname, /info/algemene-info). The legend has four classes:
  1. capacity available, no queue;
  2. limited capacity available, no queue;
  3. area under investigation, with a queue;
  4. shortage of transport capacity, with a queue.

  It also shows "a colour to be added later". The map did not render for an automated fetch, and the page shows no download link or update date. — [capaciteitskaart.netbeheernederland.nl](https://capaciteitskaart.netbeheernederland.nl/)
- **Data model (verified).** Netbeheer Nederland publishes an information model "Capaciteitskaart" v2.1 for capacity heatmap data that all system operators must conform to. Its classes include HeatmapDataSet, EnergyArea, AreaCapacity, CongestionInfo, PostcodeArea, Work and TimeSchedule, and its enumerations include RAGKind (red/amber/green) and WorkStatusKind. It ships with a LinkML model, a JSON Schema and DSO/TSO example JSON. The source is on GitHub (github.com/Netbeheer-Nederland/capaciteitskaart), and a data-products page exists. No public API endpoint is named. — [modellen.netbeheernederland.nl/capaciteitskaart/2.1](https://modellen.netbeheernederland.nl/capaciteitskaart/2.1/index.html)
- **Export and update cadence (unverified).** A 2023 trade article reportedly says an export of the underlying map data was added at users' request. Snippets also say capacity data is refreshed at least quarterly and queue information monthly. I could not open a primary page confirming either. — [Solar Magazine (2023)](https://solarmagazine.nl/nieuws-zonne-energie/netbeheerders-breiden-landelijke-capaciteitskaart-stroomnet-uit-met-nieuwe-functies); see also [NBNL roadmap dataproducten (Jul 2025)](https://www.netbeheernederland.nl/sites/default/files/2025-07/250711_roadmap-dataproducten.pdf) and [NBNL Energy Data Intelligence Roadmap Q1 2026](https://www.netbeheernederland.nl/sites/default/files/2026-01/2026_q1_v5_nbnl_energy_data_intelligence_roadmap.pdf). The roadmaps reportedly list a "Wachtrij verdieping" (queue detail) data product and say open products are released under CC0/CC 1.0 (unverified).
- **Queue time series in the LAN report (verified).** The LAN progress update of October 2026 points readers to the capaciteitskaart for queue details. Its own national queue time series come from Netbeheer Nederland's "Stand van de Uitvoering (oktober 2026)". — [LAN, Actualisatie van de voortgang, najaar 2026 (Eerste Kamer)](https://www.eerstekamer.nl/overig/20261005/actualisatie_van_de_voortgang_lan/document)
- **Stand van de Uitvoering (series source).** Netbeheer Nederland's half-yearly publication is the source behind those figures; the 2025 edition is a PDF. — [Stand van de uitvoering halfjaarpublicatie 2025 (PDF)](https://www.netbeheernederland.nl/sites/default/files/2025-10/stand_van_de_uitvoering_halfjaarpublicatie_2025.pdf)

### Inferences
- For a "map of locks", the capaciteitskaart's four-class legend is the natural basis for a choropleth of station areas. Getting geometry needs either the map export, if it still exists, or the per-operator open data below. Check by hand in a browser: open the map and look for an export or download button, and inspect its network requests for a JSON/GeoJSON endpoint.
- Historical snapshots of the map are not published. Building a "before and after" view would mean using the Wayback Machine or the half-yearly national counts.

### Gaps
- I could not confirm whether a public bulk download or API exists today, or its licence and format.
- I found no official history or time series of the map's colour classes per area.

## Q2. What open data do Liander, Stedin, Enexis and TenneT publish on congestion areas, queues and capacity?

### Takeaway
National queue counts by half-year from 2022 to H1 2026 are available, but only as charts and text in PDFs: the LAN report and Stand van de Uitvoering. Per-operator open data covers mostly grid assets and location data (Shape/CSV/PDOK). Capacity and congestion layers exist for Liander on data.overheid.nl/PDOK but may be outdated. Housing-specific queue figures per operator come from press releases reported in the trade press (September–October 2026).

### Cited Findings
**Regional operators' queue, offtake (afname), large consumers (grootverbruik)** — verified, LAN Oct 2026 citing Stand van de Uitvoering Oct 2026 ([source](https://www.eerstekamer.nl/overig/20261005/actualisatie_van_de_voortgang_lan/document))

| Date | Unique transport requests | MW requested |
|---|---|---|
| 2022 | 668 | 811 |
| 2023 | 6,065 | 3,472 |
| 2024 | 11,922 | 6,739 |
| End 2025 | 15,154 | 9,305 |
| 30 Jun 2026 | 15,498 | 9,986 |

- In H1 2026 there were 2,656 new requests, 1,699 were honoured and 613 left the queue by other routes. The year labels for the chart values are read from the chart's axis order and are clear for 2025 and 2026 H1.

**Regional operators' queue, feed-in (invoeding)** — same source

| Date | Unique transport requests | MW requested |
|---|---|---|
| 2022 | 1,991 | 1,278 |
| 2023 | 6,423 | 3,108 |
| 2024 | 8,440 | 4,123 |
| End 2025 | 8,612 | 5,027 |
| 30 Jun 2026 | 8,558 | 5,693 |

- 364 new requests arrived in H1 2026.

**TenneT queue (high voltage)** — same source

| Date | Afname requests | Afname GW | Invoeding requests | Invoeding GW |
|---|---|---|---|---|
| 2022 | 107 | 26.4 | 104 | 52 |
| 2023 | 237 | 57.8 | 227 | 76.8 |
| 2024 | 279 | 65.8 | 256 | 55.4 |
| 2025 | 210 | 35 | 168 | 27.6 |
| H1 2026 | 205 | 34.2 | 156 | 26.1 |

- About half of the requests on the end-2024 list were honoured or cancelled in 2025, after TenneT cleaned up the list and introduced alternative transport rights.

**Other findings**
- **Small consumers join the queue.** Since 1 July 2026, large and small consumers sit on one integral waiting list handled under the ACM prioritisation framework. The H1 2026 figures above do not yet include small consumers, so offtake requests are expected to rise sharply in H2 2026. — [LAN Oct 2026](https://www.eerstekamer.nl/overig/20261005/actualisatie_van_de_voortgang_lan/document)
- **Priority requests on the queue (H1 2026).**
  - On the chart the values are 316/290/133, 448/454/327 and 730/685/491 for 2024, 2025 and 2026 H1. I read them as categories 1 (congestion relievers), 2 (safety) and 3 (basic needs, incl. future housing projects) for each year, but the series-to-category mapping in the PDF text extract is ambiguous: check against the chart.
  - Operators expect priority requests to rise strongly in H2 2026 as small consumers are added. — same source
- **Small-consumer (KV) connections.**
  - New KV connections (up to 3x80A) realised: 108,699 (2022), 110,112 (2023), 106,452 (2024), 104,450 (2025) and 53,245 (H1 2026).
  - Requests for new homes "do not increase because construction of new homes has stagnated".
  - Modified KV connections in H1 2026: 36,479.
  - Requests to modify connections spiked ahead of 1 July 2026.
  - Source: same LAN report.
- **Physical grid expansion (H1 2026).**
  - 1,041 km of medium-voltage cable was laid, against 2,424 km in all of 2025, "less than expected".
  - On the low-voltage side, 1,061 km of cable and 1,176 transformer kiosks were added.
  - Operators were working in 1,199 neighbourhoods on 30 June 2026, down from 1,298 at end 2025, partly because of staff shortages; the target is about 1,000 neighbourhoods per year.
  - Source: same LAN report.
- **Enexis open data (unverified, snippet only).** Grid location datasets are offered as SHAPE/CSV and refreshed yearly by 15 January; open asset data is offered as Shape/CSV. — [Enexis datapaspoort liggingsgegevens](https://www.enexis.nl/-/media/enexis-nl/pdf-documents/open-data/datapaspoort_liggingsgegevens_elektriciteitsnet_enexis.pdf); [Enexis toelichting open asset data](https://www.enexis.nl/-/media/enexis-nl/pdf-documents/open-data/toelichting-open-asset-data-v1022.pdf); [data.overheid.nl Enexis verbruiksdata](https://data.overheid.nl/dataset/enexis-verbruiksdata)
- **Liander dataset (unverified, snippet only).** The dataset "Transportschaarste – beschikbare capaciteit elektriciteitsnet" on data.overheid.nl (CC-BY 4.0) was reportedly last updated December 2022, and Liander also serves grid data via PDOK (WMS/WFS). — [data.overheid.nl](https://data.overheid.nl/dataset/transportschaarste-beschikbare-capaciteit-elektriciteitsnet)
- **Liander household queue (unverified, snippet only).** Around 7,300 consumers/SMEs were on Liander's waiting list for a connection in June 2026. I did not open a primary source. — search snippet via [NOS](https://nos.nl/l/2615927)
- **FGU region status (verified, 2 Nov 2026).**
  - Since June 2026, 224 organisations on the waiting list in Flevopolder-Gelderland-Utrecht have been connected.
  - In congestion area Doetinchem nearly all social-priority requests were served.
  - In Breukelen-Kortrijk (around Utrecht) new or heavier connections are still not possible.
  - Housing projects starting construction within 3 years have sufficient capacity, and "housing construction can continue in all regions".
  - A waiting list for new or heavier connections exists in almost all of the Netherlands.
  - Source: [Rijksoverheid news, 2 Nov 2026](https://www.rijksoverheid.nl/actueel/nieuws/2026/11/02/update-stroomnet-flevopolder-gelderland-utrecht-in-aantal-regios-nieuwe-aansluitingen-mogelijk-in-utrecht-nog)
- **Enexis capacity release (unverified, headline only).** On 21 October 2026 Enexis released up to 195 MW for the waiting list, expected to help nearly 2,500 priority requests. — [Solar Magazine](https://solarmagazine.nl/nieuws-zonne-energie/i45142/enexis-opent-deur-voor-2-500-geprioriteerde-aanvragen-netbeheerder-geeft-195-megawatt-ruimte-op-stroomnet-vrij)

### Inferences
- The best chartable time series is the regional offtake queue: 668 → 6,065 → 11,922 → 15,154 → 15,498 requests, with MW rising from 811 to 9,986, for 2022 to H1 2026. Next to it, flat-to-falling new KV connections make a good "the queue grows while homes connected stagnate" pairing. Values must be transcribed from the PDF; no CSV was found.
- The H2 2026 Stand van de Uitvoering, expected around April 2027, will be the first to show small consumers and housing in the queue.

### Gaps
- I found no machine-readable (CSV/API) national queue series.
- I found no per-province or per-operator queue counts for small consumers after 1 July 2026, except the housing figures under Q3.
- I did not verify current Stedin or TenneT open-data capacity layers.

## Q3. How many homes or housing projects are delayed or blocked by grid congestion?

### Takeaway
The firmest numbers come from the 1 July 2026 transition window, when developers and municipalities registered housing projects with the grid operators.
- About 600,000 homes were applied for nationally for the next 3 years, roughly double the normal 3-year output of about 285,000.
- More than half can be connected.
- Enexis has no immediate capacity for about 86,000 homes out of 140,000 registered.
- Stedin can connect 90%; about 24,400 out of roughly 270,000 homes are waiting.

The widely quoted ">30% of housing construction affected" comes from the provinces' Nationale rapportage randvoorwaarden woningbouw (October 2025). The 25%/40% production-loss figures are industry estimates.

### Cited Findings
- **">30%" (verified primary).**
  - The "Nationaal rapport randvoorwaarden woningbouw 2025" (October 2025), from the provinces on the woondeals, says grid congestion "affects more than 30% of housing construction up to 2030, as far as we can estimate now", with "great concern it may be much more". The impact varies by province, and the biggest bottlenecks are Utrecht, Flevoland and Gelderland.
  - It also says that if from 2027 no new connections could be made in Flevoland, Gelderland and Utrecht, "at least 120,000 homes" in those provinces would be affected.
  - Gelderland had a waiting list of about 2,000 businesses for large connections.
  - Example projects hit by congestion include Cartesiusweg Utrecht (2,530 homes), BSK Apeldoorn (5,000), Rivium Capelle a/d IJssel (5,476), Campus Windesheim Almere (500) and Amstelkwartier 10B Amsterdam (123).
  - A housing-capacity dashboard agreed between the Ministry of VRO and the grid operators in March 2024 had "not yet been realised".
  - Source: [Nationaal rapport randvoorwaarden woningbouw 2025 (PDF, via Gelderland)](https://media.gelderland.nl/231328_nationaal_document_woningbouw_2025pdf_fc9a29592a.pdf)
- **Same 30% figure elsewhere (unverified, snippets only).** IPO and VNG repeat ">30%" ("bijna een derde" in one IPO text). — [VNG news](https://vng.nl/nieuws/netcongestie-de-volgende-rem-op-woningbouw-en-economie); [Noord-Holland provincial input](https://www.noord-holland.nl/bestanden/pdf/Bouwen_Wonen/Input%20Noord-Holland%20Nationale%20rapportage%20randvoorwaarden%20woningbouw%202025.pdf)
- **National applications before 1 July 2026 (verified, secondary, 18 Sep 2026).**
  - Between 1 Jan and 1 Jul 2026, municipalities and developers applied to all grid operators for about 600,000 homes for the next 3 years, versus a normal 3-year output of about 285,000. More than half can be connected.
  - Enexis: over 200,000 requests in total, of which 140,000 planned homes via the transitional scheme plus about 60,000 regular household requests. About 54,000 homes have capacity and about 86,000 are on the waiting list. Enexis normally connects about 25,000 new homes a year.
  - Liander: most projects fit; a figure of 168,000 homes starting within 3 years is cited, but it is ambiguous whether that is all registered or all connectable.
  - The article cites first analyses by Netbeheer Nederland and the operators; I did not find the primary press release.
  - Source: [Solar Magazine, 18 Sep 2026](https://solarmagazine.nl/nieuws-zonne-energie/i44817/meer-dan-helft-600-000-woningbouwaanvragen-past-op-stroomnet-wachtlijst-enexis-telt-86-000-projecten); see also [Binnenlands Bestuur](https://www.binnenlandsbestuur.nl/ruimte-en-milieu/enexis-heeft-voor-86000-nieuwe-woningen-niet-direct-ruimte)
- **Stedin (verified, secondary, 15 Oct 2026).** Just over 270,000 homes were registered before 1 July for construction starting within 3 years. About 253,000 (about 90%) can be connected and about 24,400 (about 10%) are on the waiting list, spread over about 18 electricity stations. Stedin normally connects about 25,000 new homes a year. — [Solar Magazine, 15 Oct 2026](https://solarmagazine.nl/nieuws-zonne-energie/i45088/stedin-heeft-ruimte-beschikbaar-voor-90-procent-van-aangemelde-woningbouwprojecten-24-400-nieuwbouwwoningen-moeten-wachten-op-netaansluiting)
- **Industry production-loss estimate (verified, secondary, 24 Nov 2026).** Bouwend Nederland, NEPROM, Aedes and Techniek Nederland issued a position paper for the Tweede Kamer committee debate of 25 Nov 2026. The expected production loss of housing projects is "on average 25%" for 2027 and "rising towards 40%" for 2028 according to first estimates. These are estimates, not measured figures, and I did not find the primary position paper. — [Solar Magazine, 24 Nov 2026](https://solarmagazine.nl/nieuws-zonne-energie/i45416/woningbouwproductie-dreigt-in-2028-met-40-procent-te-kelderen-door-vol-stroomnet)
- **Netbeheer Nederland position papers (verified, primary).**
  - April 2026 roundtable: in the FGU region a connection stop might be needed from summer 2026 without extra measures, putting housing projects and other small consumers on waiting lists. An average TenneT project takes 12 years, of which 2–3 years is construction. About 1 in 3 streets must be opened up for cable work. 560 grid-aware homes are being built in IJsselstein. — [NBNL roundtable paper, 2 Apr 2026](https://www.netbeheernederland.nl/sites/default/files/2026-04/rondetafelgesprek_netcongestie_en_woningbouw.pdf)
  - May 2026 paper: a neighbourhood grid-capacity ceiling "can reduce power demand by up to 2/3". In Utrecht and Brabant "expensive measures" are needed to avoid a building stop. — [NBNL position paper woningbouwopgave, 20 May 2026](https://www.netbeheernederland.nl/sites/default/files/2026-05/260520_position_paper_woningbouwopgave.pdf)
- **Aedes (verified, 2 Apr 2026).** Qualitative only: new homes stand empty for months without a connection, some are temporarily powered by diesel generators, and heat-pump connections in existing homes are increasingly refused. — [Aedes](https://aedes.nl/verduurzaming/woningbouw-de-knel-door-netcongestie)
- **TenneT FGU delay.** TenneT said in July 2025 that high-voltage expansion in Flevoland, Gelderland and Utrecht will not be ready before 2033, possibly 2035. This is cited in the national report above. — [TenneT news](https://www.tennet.eu/nl/nieuws/grote-uitbreidingsprojecten-hoogspanningsnet-utrecht-gelderland-en-de-flevopolder-duren-langer-dan-gepland)

### Inferences
- Adding the operator figures for a rough "homes waiting" total gives about 86,000 (Enexis) + 24,400 (Stedin) ≈ 110,000 homes. Liander's waiting figure and the smaller operators' figures are unknown, so treat it as a lower bound and label it "at least" and "per operator press statements, autumn 2026".
- The 600,000 versus 285,000 comparison shows the applications were inflated by a pre-deadline rush. Don't present the 600,000 as real demand that was refused.
- Possible visual: per-operator stacked bars of connectable versus waiting homes (Enexis 54k/86k; Stedin 253k/24.4k), with Liander as "majority fits".

### Gaps
- I found no official national monitor of homes affected over time. The VRO–grid operator housing dashboard agreed in March 2024 was not realised as of October 2025, and I found no evidence that it launched later.
- I did not find the primary Netbeheer Nederland or Enexis press releases for the 600,000 and 86,000 figures, or the primary industry position paper for 25%/40%.
- Liander's waiting count for homes and province-level splits are unknown.
- Snippets mention about 10,000 completed homes that cannot be occupied for lack of a connection, but that comes from a parliamentary question's premise and is unverified.

## Q4. What is the policy context and timeline (LAN, ACM prioritisation, small-consumer queues, early applications)?

### Takeaway
The timeline runs from the LAN (end 2022), through the ACM prioritisation framework (re-adopted December 2025 after a court ruling) and the end of reserved small-consumer capacity on 1 July 2026, to municipal "eerder aanvragen" from 1 October 2026 and grid-aware building rules planned for 1 January 2028.

### Cited Findings
- **End 2022.** The Landelijk Actieprogramma Netcongestie (LAN) was set up. In September 2024 the cabinet announced more central direction via the LAN. — [Nationaal rapport randvoorwaarden woningbouw 2025](https://media.gelderland.nl/231328_nationaal_document_woningbouw_2025pdf_fc9a29592a.pdf); progress updates are at [actieprogrammanetcongestie.nl](https://www.actieprogrammanetcongestie.nl)
- **11 March 2025.** The CBb ordered ACM to take a new decision on the prioritisation framework. ACM's new framework has 3 categories:
  1. congestion relievers;
  2. safety;
  3. basic needs, including education and housing.

  — [ACM publication](https://www.acm.nl/nl/publicaties/acm-voorrang-maatschappelijke-projecten-blijft-mogelijk-met-nieuw-prioriteringskader)
- **Start date of the framework.** Snippets give 1 January 2026, with the old method (reserved space for small consumers) allowed until 1 July 2026. ACM's announcement is dated 12 December 2025 per VolkshuisvestingNederland. — [VolkshuisvestingNederland](https://www.volkshuisvestingnederland.nl/onderwerpen/aanpak-woningnood/netcongestie); [ACM (EN)](https://www.acm.nl/en/publications/acm-giving-priority-projects-contribute-major-social-objectives-remains-possible-new-prioritization-framework)
- **April 2026.** The government and operators announced that the FGU grid had reached its limit. A connection stop was "largely prevented" by measures (21 April 2026), and capacity is to be reviewed every 6 months. — [Rijksoverheid, 2 Nov 2026](https://www.rijksoverheid.nl/actueel/nieuws/2026/11/02/update-stroomnet-flevopolder-gelderland-utrecht-in-aantal-regios-nieuwe-aansluitingen-mogelijk-in-utrecht-nog)
- **1 July 2026.** New rules took effect in congestion areas:
  - small consumers, including housing projects, can end up on a waiting list;
  - there is no more reserved capacity for households;
  - one integral queue under the ACM framework;
  - housing has priority (category 3) but may still wait.

  — [VolkshuisvestingNederland](https://www.volkshuisvestingnederland.nl/onderwerpen/aanpak-woningnood/netcongestie); [LAN Oct 2026](https://www.eerstekamer.nl/overig/20261005/actualisatie_van_de_voortgang_lan/document)
- **7 July 2026.** VNG wrote to State Secretary De Bat that "eerder aanvragen" makes municipalities responsible, with extra work, liability risk and down-payments demanded by operators. VNG called the result "gebrekkig" (deficient) and expects less housing construction. The letter is addressed to the Ministerie van Economische Zaken en Klimaat; ministry naming has changed since the KGG era, so check the current name. — [VNG letter, 7 Jul 2026](https://vng.nl/sites/default/files/2026-07/07072026-brief-staatssecretaris-de-bat-netcongestie-definitief.pdf)
- **20 July 2026.** A guidance document ("handreiking") on applying early for capacity for housing projects was published. — [VolkshuisvestingNederland news](https://www.volkshuisvestingnederland.nl/actueel/nieuws/2026/07/20/handreiking-eerder-netcapaciteit-aanvragen-voor-woningbouwprojecten)
- **1 October 2026.** Applying for capacity becomes possible for projects delivered within 10 years ("eerder aanvragen"). — [VolkshuisvestingNederland](https://www.volkshuisvestingnederland.nl/onderwerpen/aanpak-woningnood/netcongestie)
- **25 November 2026.** Tweede Kamer committee debate "Netcongestie en elektriciteitsnet". — [Solar Magazine](https://solarmagazine.nl/nieuws-zonne-energie/i45416/woningbouwproductie-dreigt-in-2028-met-40-procent-te-kelderen-door-vol-stroomnet)
- **1 January 2028.** Intended start of national rules for grid-aware new construction, including a maximum peak electricity demand in the Besluit bouwwerken leefomgeving. These build on provincial capacity-ceiling plans in Flevoland, Gelderland and Utrecht. — [VolkshuisvestingNederland](https://www.volkshuisvestingnederland.nl/onderwerpen/aanpak-woningnood/netcongestie)
- **End 2026.** ACM is to take its final decision on time-dependent network tariffs by end 2026. — [LAN Oct 2026](https://www.eerstekamer.nl/overig/20261005/actualisatie_van_de_voortgang_lan/document)

### Inferences
- The "lock" for housing moved during 2026. Until 1 July, homes had reserved space. Since then they compete in one queue with category-3 priority. From 1 October, municipalities must apply years ahead, with down-payments.
- Possible timeline visual: LAN 2022 → CBb ruling Mar 2025 → ACM framework Dec 2025 → FGU limit Apr 2026 → 1 Jul 2026 → 1 Oct 2026 → grid-aware building rules 2028 → TenneT FGU expansion 2033–35.

### Gaps
- I did not open the ACM decision text itself to confirm the exact effective dates (1 Jan 2026 versus 1 Jul 2026 for small consumers).
- I did not open the Tweede Kamer document 2026D48719; the downloaded file was in fact the LAN October 2026 report.
- I did not locate the Kamerbrief accompanying the 2 Nov 2026 FGU update.

## Q5. Is there a monitor tracking homes affected over time?

### Takeaway
No dedicated official monitor of homes affected by grid congestion was found. The closest proxies are:
- the half-yearly Stand van de Uitvoering / LAN progress reports (queue counts and KV connections, 2022–H1 2026, PDF only);
- the provinces' annual "Nationaal rapport randvoorwaarden woningbouw" (October 2025: ">30%");
- the six-monthly FGU capacity reviews.

### Cited Findings
- The VRO–grid operator agreement (March 2024) on a dashboard showing how many homes can still be connected per region was "not yet realised" as of October 2025. — [Nationaal rapport randvoorwaarden woningbouw 2025](https://media.gelderland.nl/231328_nationaal_document_woningbouw_2025pdf_fc9a29592a.pdf)
- LAN progress updates appear twice a year (spring and autumn), each with a half-year data cut. — [LAN Oct 2026](https://www.eerstekamer.nl/overig/20261005/actualisatie_van_de_voortgang_lan/document); [Eerste Kamer, LAN March 2025](https://www.eerstekamer.nl/overig/20250324/landelijk_actieprogramma/document)
- The FGU region has six-monthly capacity reviews. — [Rijksoverheid, 2 Nov 2026](https://www.rijksoverheid.nl/actueel/nieuws/2026/11/02/update-stroomnet-flevopolder-gelderland-utrecht-in-aantal-regios-nieuwe-aansluitingen-mogelijk-in-utrecht-nog)

### Inferences
- A magazine "monitor" chart would have to combine the national queue series (PDF) with the one-off autumn 2026 housing snapshot, clearly labelled as different measures.

### Gaps
- I found no time series of homes on waiting lists. That data only starts to exist after 1 July 2026, and no operator has published a series yet.
- I did not check CBS for any related statistic; none is known.
