# Demand push on the Dutch electricity grid (electrification), 2010–2026

Notes compiled 12 December 2026. **VERIFIED** means I called the source API myself (CBS OData, Energy-Charts) on 2026-12-12 and the number is copied from the response. **UNVERIFIED** means the number comes from a search snippet or a secondary article that I could not check against the primary document. The CBS website (cbs.nl news and maatwerk pages) returned HTTP 500 during this session. The CBS OData API (opendata.cbs.nl) worked.

How to download any CBS table:
- Metadata: `https://opendata.cbs.nl/ODataApi/odata/<ID>/TableInfos?$format=json`
- Column definitions: `.../<ID>/DataProperties?$format=json`
- Data: `.../<ID>/TypedDataSet?$format=json&$filter=...`
- StatLine viewer: `https://opendata.cbs.nl/#/CBS/nl/dataset/<ID>/table`

## Solar PV: installed capacity per year (total, by size class, latest value)

### Takeaway
Dutch solar panel capacity grew from 0.29 GWp in 2012 and 1.53 GWp in 2015 to 29.19 GWp at the end of 2025 (19× since 2015, about 100× since 2012). It reached 29.53 GWp by 30 June 2026. Of the 2025 total, 12.7 GWp sits in small systems (≤15 kWp, mostly homes), 10.2 GWp in large rooftop systems and 6.2 GWp in field (utility) parks. Solar shows the steepest growth of any series here.

### Cited Findings
**Table 85005NED, "Zonnestroom; vermogen en vermogensklasse, bedrijven en woningen, regio", 2019 – 2026 H1.** VERIFIED. Unit is kWp of panel capacity, shown here in MWp. Region NL01. Status: 2019–2024 final, 2025 "nader voorlopig" (revised provisional), 2026 = position on 30 June 2026 (provisional). Data URL: `https://opendata.cbs.nl/ODataApi/odata/85005NED/TypedDataSet?$format=json&$filter=RegioS eq 'NL01  '` — [CBS 85005NED](https://opendata.cbs.nl/ODataApi/odata/85005NED/TableInfos?$format=json)

| Year-end | Total panel MWp | Installations | Homes MWp | All businesses MWp | Small ≤15 kWp MWp | Large >15 kWp MWp | of which large rooftop | of which field | Inverter MW | Solar output GWh |
|---|---|---|---|---|---|---|---|---|---|---|
| 2019 | 7,226 | 1,062,265 | 3,236 | 3,989 | 3,473 | 3,753 | 2,714 | 1,039 | – | 5,399 |
| 2020 | 11,108 | 1,383,888 | 4,489 | 6,620 | 4,677 | 6,431 | 4,330 | 2,101 | – | 8,567 |
| 2021 | 14,823 | 1,730,285 | 5,843 | 8,980 | 6,069 | 8,754 | 5,749 | 3,005 | – | 11,304 |
| 2022 | 19,536 | 2,298,859 | 8,015 | 11,521 | 8,336 | 11,200 | 7,269 | 3,931 | 17,451 | 16,659 |
| 2023 | 24,712 | 2,818,720 | 10,342 | 14,370 | 10,808 | 13,904 | 8,976 | 4,929 | 22,084 | 19,607 |
| 2024 | 27,838 | 3,173,991 | 11,700 | 16,138 | 12,218 | 15,620 | 9,744 | 5,876 | 24,877 | 21,942 |
| 2025 | 29,185 | 3,323,113 | 12,159 | 17,027 | 12,742 | 16,444 | 10,197 | 6,247 | 25,966 | 25,813 |
| 30 Jun 2026 | 29,534 | 3,368,694 | 12,314 | 17,220 | 12,907 | 16,627 | 10,311 | 6,316 | 26,255 | (H1 only) 14,624 |

Other rows in the table: sector "D Energievoorziening" (energy companies, mostly solar parks) went from 848 MWp (2019) to 6,880 MWp (2025). Agriculture went from 1,053 to 2,575 MWp. The 2026 H1 figure (+0.35 GWp in half a year) points to a sharp slowdown after the 2023 peak. That is my reading of the deltas.

**Table 84783NED, "Zonnestroom; vermogen bedrijven en woningen, regio (indeling 2019)", 2012–2019.** VERIFIED. The pre-2019 panel-capacity series, in kWp. — [CBS 84783NED](https://opendata.cbs.nl/ODataApi/odata/84783NED/TableInfos?$format=json)

| Year-end | Total MWp | Installations | Homes MWp | Businesses MWp |
|---|---|---|---|---|
| 2012 | 287 | 80,648 | 182 | 105 |
| 2013 | 650 | 164,442 | 431 | 219 |
| 2014 | 1,008 | 242,364 | 671 | 336 |
| 2015 | 1,526 | 342,016 | 972 | 554 |
| 2016 | 2,135 | 440,036 | 1,261 | 874 |
| 2017 | 2,911 | 582,051 | 1,682 | 1,229 |
| 2018 | 4,609 | 787,835 | 2,329 | 2,281 |
| 2019 | 7,226 | 1,062,265 | 3,236 | 3,989 |

**Table 82610NED, "Hernieuwbare elektriciteit; productie en vermogen", 1990–2025.** VERIFIED. Row "Zonnestroom", column `OpgesteldElektrischVermogenEindeJaar_8`, labelled MW. Values: 2008 59, 2010 90, 2011 149, 2012 287, 2013 650, 2014 1,007, 2015 1,526, 2016 2,135, 2017 2,911, 2018 4,608, 2019 7,226, 2020 11,108, 2021 14,823, 2022 17,356, 2023 21,896, 2024 24,773, 2025 25,856. — [CBS 82610NED](https://opendata.cbs.nl/ODataApi/odata/82610NED/TableInfos?$format=json)
- **Series break (my reading):** up to 2021 these values equal panel kWp in 85005NED. From 2022 they track inverter (AC) capacity instead: 2022 17,356 vs inverter 17,451; 2025 25,856 vs inverter 25,966. For one consistent line, use the panel MWp from 84783NED (2012–2018) plus 85005NED (2019–2026).

**Batteries, table 85929NED ("Grote batterijen voor opslag van elektriciteit").** VERIFIED. Large battery systems: 2022 23 systems / 132 MW / 157 MWh; 2023 40 / 229 MW / 343 MWh; 2024 84 / 350 MW / 620 MWh; 2025 286 / 753 MW / 1,575 MWh. — [CBS 85929NED](https://opendata.cbs.nl/ODataApi/odata/85929NED/TableInfos?$format=json)

### Inferences
- From 2015 to 2025, panel capacity grew 1.53 → 29.19 GWp, a factor of 19.1. That is about 1.5× the national peak load of about 19.6 GW (see the peak-load section). On sunny days solar alone can exceed national demand. This is a feed-in (supply-side) load on the grid, not a demand load. It is still the biggest driver of distribution-grid congestion.
- Since 2019, large systems (>15 kWp, 16.4 GWp) have made up more than half of capacity. Rooftop (homes plus large rooftop) is about 22.9 GWp, field about 6.2 GWp (2025).

### Gaps
- Holland Solar / Dutch New Energy Research "Nationaal Solar Trendrapport 2026" figures were not fetched. They are usually somewhat higher than CBS.
- 2010–2011 panel capacity by sector: only the 82610NED totals exist (90 and 149 MW).

## Heat pumps: number installed and stock per year

### Takeaway
CBS counts 3.05 million heat pumps in Dutch buildings at the end of 2025, up from 295,000 in 2015 and 75,000 in 2010. That stock includes 2.18 million air-to-air units, which are largely air-conditioning-type split units. The heat pumps that replace gas heating (air-to-water including hybrids, plus ground-source) went from 93,000 (2015) to 870,000 (2025).

### Cited Findings
**Table 85523NED, "Warmtepompen; aantallen, thermisch vermogen en energiestromen", 1994–2025.** VERIFIED. Modified 2026-11-13. Successor to 82380NED (1994–2021, discontinued). Data URL: `https://opendata.cbs.nl/ODataApi/odata/85523NED/TypedDataSet?$format=json`. Dimension keys: Warmtepompen T001364 = total, A043945 = ground/water, A043948 = outdoor air total, A043949 = air-air, A043950 = air-water (incl. hybrid), A052046 = of which air-water hybrid. Sector keys: E007041 = all buildings, E007037 = homes, E007040 = utility/greenhouses/stables. — [CBS 85523NED](https://opendata.cbs.nl/ODataApi/odata/85523NED/TableInfos?$format=json)

All buildings (E007041):

| Year | Stock end of year, total | Put into use in year | Homes stock | Ground-source stock | Air-water (incl. hybrid) stock | Air-air stock | Thermal capacity MW | Elec.+gas use of HPs, TJ |
|---|---|---|---|---|---|---|---|---|
| 2010 | 75,044 | 17,953 | 51,058 | 30,293 | 27,104 | 17,647 | 1,248 | 1,150 |
| 2011 | 119,270 | 44,372 | 69,598 | | | | 1,673 | 1,429 |
| 2012 | 160,608 | 42,745 | 87,464 | | | | 2,052 | 1,696 |
| 2013 | 199,477 | 40,538 | 102,656 | | | | 2,422 | 1,979 |
| 2014 | 245,134 | 46,538 | 121,226 | | | | 2,841 | 2,302 |
| 2015 | 295,459 | 51,262 | 143,425 | 47,407 | 45,707 | 202,344 | 3,272 | 2,660 |
| 2016 | 367,843 | 73,862 | 179,887 | | | | 3,819 | 3,142 |
| 2017 | 461,237 | 97,300 | 232,082 | | | | 4,502 | 3,785 |
| 2018 | 570,041 | 112,777 | 295,031 | 60,379 | 100,885 | 408,776 | 5,299 | 4,608 |
| 2019 | 732,202 | 166,010 | 412,113 | 70,708 | 131,957 | 529,537 | 6,393 | 5,659 |
| 2020 | 1,049,856 | 321,647 | 688,402 | 87,918 | 173,421 | 788,516 | 8,190 | 7,068 |
| 2021 | 1,412,196 | 367,834 | 1,006,092 | 106,264 | 220,831 | 1,085,100 | 10,202 | 8,615 |
| 2022 | 1,809,952 | 403,035 | 1,379,887 | 125,374 | 322,999 | 1,361,579 | 12,597 | 11,071 |
| 2023 | 2,257,798 | 455,201 | 1,805,977 | 148,529 | 470,747 | 1,638,522 | 15,362 | 14,209 |
| 2024 | 2,637,843 | 396,768 | 2,172,685 | 161,020 | 574,172 | 1,902,650 | 17,578 | 16,632 |
| 2025 | 3,047,973 | 428,083 | 2,568,038 | 177,797 | 692,174 | 2,178,001 | 19,983 | 19,327 |

Air-water units put into use per year: 2020 43,312; 2021 49,458; 2022 103,863; 2023 151,003; 2024 106,866; 2025 120,606. This shows the 2023 peak and the 2024 dip. VERIFIED.

### Inferences
- Ground-source plus air-water: 2015 93,114 → 2025 869,971, a factor of 9.3. Air-water alone: 45,707 → 692,174, a factor of 15.1. Total stock: factor 10.3.
- The energy use of heat pumps (column 8, which includes gas for hybrids and gas-engine heat pumps) was 19,327 TJ in 2025, about 5.4 TWh, roughly 4.7% of national net consumption. This is a rough upper bound for heat-pump electricity. Heat pumps matter for the grid because their load lands on cold winter evenings, the same time as the national peak.

### Gaps
- Dutch Heat Pump Association (DHPA) annual sales figures were not fetched.
- CBS lumps electricity and gas use together in one energy column. There is no pure heat-pump electricity series.

## EVs and charge points

### Takeaway
Fully electric passenger cars (active fleet, 1 January) rose from 43,366 in 2019 to 690,922 in 2026 (CBS). RVO counted 807,647 "electric passenger cars" in October 2026 (8.6% of the fleet). RVO's year-end registrations were about 9,400 at end-2015. Public plus semi-public charge points grew from about 17,800 (2015) to almost 210,000 (2025). There are roughly 1.2 million charge points including private ones.

### Cited Findings
**Table 86402NED, "Personenauto's actief; type eigenaar, brandstof, leeftijd, 1 januari", 2019–2026.** VERIFIED. Dimension KenmerkenPersonenauto A041293 = "volledig elektrisch (FEV)". The 2024 reclassification added a cleaner HEV/PHEV split. — [CBS 86402NED](https://opendata.cbs.nl/ODataApi/odata/86402NED/TableInfos?$format=json)

| 1 January | Total active cars | BEV (FEV) | PHEV-petrol | HEV-petrol (no plug) |
|---|---|---|---|---|
| 2019 | 8,209,576 | 43,366 | 79,002 | 168,283 |
| 2020 | 8,340,230 | 104,869 | 78,165 | 200,029 |
| 2021 | 8,424,268 | 172,188 | 86,324 | 250,282 |
| 2022 | 8,560,506 | 243,545 | 125,866 | 337,466 |
| 2023 | 8,629,624 | 328,257 | 175,564 | 431,204 |
| 2024 | 8,761,998 | 442,438 | 253,717 | 534,955 |
| 2025 | 8,921,689 | 566,036 | 364,091 | 666,793 |
| 2026 | 9,069,286 | 690,922 | 513,341 | 794,851 |

- **Do not use** the column `Elektriciteit_18` in 85237NED or 71405ned for BEVs. It gives 2,023,337 for 2026, so it clearly includes hybrids. VERIFIED that the value is in the table; my reading is that it is not BEV-only.
- RVO "Stand van zaken", peildatum October 2026: electric passenger cars 807,647 (8.6%); electric light commercial 70,933 (6.7%); electric heavy 3,405 (2.1%); new electric car sales in 2026 125,458 (43% share). The page does not say whether PHEVs are included. Dashboard: duurzamemobiliteit.databank.nl. — [RVO stand van zaken](https://www.rvo.nl/onderwerpen/elektrisch-vervoer/stand-van-zaken) (fetched, so the page was seen; scope is ambiguous)
- RVO year-end BEV registrations: end-2014 6,825; end-2015 9,368; end-2016 13,105; end-2017 21,115; end-2018 44,984. UNVERIFIED (search snippet). — [RVO analyse 2017](https://Nederlandelektrisch.nl/u/images/2018-01-analyse-rvo-2017.pdf); [RVO analyse 2018](https://Nederlandelektrisch.nl/u/files/2019-01-analyse-2018.pdf). A CBS stekkerauto table gives lower 1-January values: 2015 7.4k, 2016 10k, 2017 13.7k, 2018 21.8k FEV. — [CBS jaarmonitor wegvoertuigen 2018](https://cbs.nl/-/media/_pdf/2018/27/cbs%20jaarmonitor%20wegvoertuigen%20aantallen%202018%20definitief.pdf) (UNVERIFIED)
- (Semi-)public charge points: 2015 17,786; 2016 26,088; 2017 32,875. Fast chargers: 2015 465; 2016 612; 2017 755. UNVERIFIED (RVO analysis snippets). — [RVO analyse 2017](https://Nederlandelektrisch.nl/u/images/2018-01-analyse-rvo-2017.pdf)
- Charge points: about 63,000 public in 2020; about 181,000 in 2024; almost 210,000 in 2025 (public + semi-public + fast, ANP analysis of RVO data, approximate). UNVERIFIED. — [Binnenlands Bestuur, 25 Jan 2026](https://www.binnenlandsbestuur.nl/ruimte-en-milieu/laadpunten-elektrische-autos-verdrievoudigd-in-vijf-jaar)
- About 1,600 new public charge points per month in 2025 for passenger transport, slightly fewer than in 2024. National coverage was 83% (Aug 2025). — [Rijksoverheid 26 Aug 2025](https://www.rijksoverheid.nl/actueel/nieuws/2025/08/26/nederland-breidt-laadinfrastructuur-snel-uit-met-1.600-nieuwe-laadpunten-per-maand); NAL Voortgangsrapportage 2025 (dated 22 Apr 2026) — [blg-1256411](https://zoek.officielebekendmakingen.nl/blg-1256411.pdf). I extracted the text of this PDF myself. It states the ~1,600/month rate and that "per 31 december 2024" about 3,000 public charge points were reclassified as semi-public. It also states that in Zuid, regular semi-public charge points more than tripled since Dec 2019 to 16,500. Its totals appear only in charts. Partially VERIFIED.
- A total of about 1.2 million charge points (including private), +20%, is in an RVO trend report. The reference year is probably 2024. UNVERIFIED (search snippet only).
- Fast chargers rose from 4,300 to 5,741 (as of Aug 2025). UNVERIFIED (search summary).

### Inferences
- BEV active fleet, 1 Jan 2019 → 1 Jan 2026: factor 15.9. From end-2015 (RVO ~9,400) to Oct 2026 (~808k), roughly 85× (mixed sources).
- Charge points grew about 12× from 2015 to 2025 (public plus semi-public). This is slower than BEV growth (about 60–70× on comparable year-end bases), because home charging carries most of the load.

### Gaps
- No verified exact annual series for public / semi-public / fast charge points for 2018–2025. The best sources are the RVO databank (duurzamemobiliteit.databank.nl) and the EAFO country page; [EAFO NL](https://alternative-fuels-observatory.ec.europa.eu/transport-mode/road/netherlands) did not expose the values as text.
- RDW open data (opendata.rdw.nl, datasets m9d7-ebf2 "Gekentekende voertuigen" + 8ys7-d773 "brandstof") could give exact BEV counts by first-registration date. Not queried.

## Wind: onshore and offshore capacity per year

### Takeaway
Total wind capacity went from 2.24 GW (2010) and 3.39 GW (2015) to 11.76 GW (2025), a factor of 3.5 since 2015. Offshore went from 0.36 GW (2015) to 4.75 GW (×13). Onshore went from 3.03 to 7.02 GW (×2.3). No offshore capacity was added in 2025.

### Cited Findings
Table 82610NED, column `OpgesteldElektrischVermogenEindeJaar_8` (MW) and `BrutoElektriciteitsproductie_2` (GWh). VERIFIED. Rows E006588 total, E006637 onshore, E006638 offshore. Status: final to 2024, 2025 revised provisional. — [CBS 82610NED](https://opendata.cbs.nl/ODataApi/odata/82610NED/TableInfos?$format=json)

| Year | Onshore MW | Offshore MW | Total MW | Total gross output GWh |
|---|---|---|---|---|
| 2010 | 2,009 | 228 | 2,237 | 3,993 |
| 2011 | 2,088 | 228 | 2,316 | 5,100 |
| 2012 | 2,205 | 228 | 2,433 | 4,982 |
| 2013 | 2,485 | 228 | 2,713 | 5,627 |
| 2014 | 2,637 | 228 | 2,865 | 5,797 |
| 2015 | 3,034 | 357 | 3,391 | 7,550 |
| 2016 | 3,300 | 957 | 4,257 | 8,170 |
| 2017 | 3,245 | 957 | 4,202 | 10,569 |
| 2018 | 3,436 | 957 | 4,393 | 10,549 |
| 2019 | 3,527 | 957 | 4,484 | 11,508 |
| 2020 | 4,188 | 2,460 | 6,648 | 15,278 |
| 2021 | 5,186 | 2,460 | 7,646 | 18,123 |
| 2022 | 6,131 | 2,570 | 8,700 | 21,566 |
| 2023 | 6,692 | 4,110 | 10,802 | 29,634 |
| 2024 | 6,955 | 4,748 | 11,702 | 33,519 |
| 2025 | 7,017 | 4,748 | 11,764 | 32,885 |

Provincial onshore detail: table 70960NED "Windenergie op land; productie en capaciteit per provincie" (1990–2025); by hub height: 71227ned. VERIFIED (titles seen in the CBS catalog).

### Inferences
- Wind connects mostly at transmission level: offshore lands on TenneT's grid, onshore partly at distribution level. It is a supply-side load like solar, but grew far more slowly than solar.

### Gaps
- Offshore additions in 2026 (e.g. IJmuiden Ver, Hollandse Kust West) are not in CBS yet.

## Total electricity consumption and national peak load; forecasts to 2030/2035

### Takeaway
This is the twist for the chart. National electricity **consumption has been flat** for 15 years: 112.7 TWh in 2010, 109.2 TWh in 2015, 113.1 TWh in 2025. The **national peak load has also been flat** at about 19–20 GW (19.2 GW in 2016, 19.6 GW in 2025). It rose only in 2026, to about 21.0 GW (ENTSO-E data via Energy-Charts). Electrification pressure therefore shows up mainly in local connection requests, simultaneous peaks and feed-in. A national total does not capture it. TenneT expects shortfalls from 2028–2030.

### Cited Findings
**Table 84575NED, "Elektriciteitsbalans; aanbod en verbruik", 1929 – September 2026.** VERIFIED. Annual keys `YYYYJJ00`, monthly `YYYYMMnn`. Columns: `NettoVerbruikBerekend_30` (net consumption, calculated), `BrutoProductie_1`, `InvoerTotaal_17`, `UitvoerTotaal_23`, `Zonnestroom_15`, `WindenergieTotaal_12`, `Distributieverliezen_29`. All in mln kWh = GWh. Data URL: `https://opendata.cbs.nl/ODataApi/odata/84575NED/TypedDataSet?$format=json&$filter=substringof('JJ',Perioden)` — [CBS 84575NED](https://opendata.cbs.nl/ODataApi/odata/84575NED/TableInfos?$format=json)

| Year | Net consumption GWh | Gross production GWh | Imports GWh | Exports GWh | Wind GWh | Solar GWh |
|---|---|---|---|---|---|---|
| 2005 | 110,301 | 100,424 | 23,693 | 5,398 | 2,067 | 35 |
| 2008 | 115,266 | 108,201 | 24,966 | 9,116 | 4,260 | 40 |
| 2010 | 112,681 | 118,150 | 15,584 | 12,808 | 3,993 | 56 |
| 2011 | 113,555 | 112,966 | 20,621 | 11,530 | 5,100 | 104 |
| 2012 | 111,381 | 102,505 | 32,155 | 15,046 | 4,982 | 191 |
| 2013 | 111,099 | 100,875 | 33,252 | 15,015 | 5,627 | 410 |
| 2014 | 109,103 | 103,365 | 32,854 | 18,128 | 5,797 | 725 |
| 2015 | 109,236 | 110,213 | 30,760 | 22,012 | 7,550 | 1,109 |
| 2016 | 110,538 | 115,158 | 24,258 | 19,343 | 8,170 | 1,602 |
| 2017 | 111,548 | 117,168 | 22,458 | 18,952 | 10,569 | 2,204 |
| 2018 | 113,477 | 114,380 | 26,755 | 18,785 | 10,549 | 3,708 |
| 2019 | 113,658 | 121,408 | 20,403 | 19,548 | 11,508 | 5,399 |
| 2020 | 112,434 | 123,278 | 19,773 | 22,433 | 15,278 | 8,567 |
| 2021 | 113,374 | 122,169 | 20,885 | 20,632 | 17,679 | 11,304 |
| 2022 | 108,053 | 121,585 | 18,544 | 22,811 | 21,071 | 16,659 |
| 2023 | 106,983 | 121,639 | 19,547 | 25,206 | 29,035 | 19,607 |
| 2024 | 111,326 | 124,158 | 20,028 | 24,249 | 32,838 | 21,942 |
| 2025 | 113,103 | 136,198 | 16,307 | 30,355 | 32,286 | 25,813 |

- Monthly net consumption 2026 (GWh): Jan 11,273; Feb 9,819; Mar 9,597; Apr 8,891; May 8,975; Jun 9,470; Jul 9,618; Aug 9,353; Sep 9,017. Jan–Sep 2026 = 86,013 vs Jan–Sep 2025 = 81,083, i.e. +6.1%. VERIFIED values; the sum and percentage are my own calculation.
- 2025 also set records for production (136.2 TWh) and exports (30.4 TWh), per CBS. — [CBS news 2026/11](https://www.cbs.nl/en-gb/news/2026/11/production-and-export-of-electricity-at-record-levels) (title from search; values VERIFIED in 84575NED)

**National peak load (annual maximum of 15-minute "Load", ENTSO-E Transparency Platform data served by Fraunhofer ISE Energy-Charts API).** Endpoint: `https://api.energy-charts.info/public_power?country=nl&start=YYYY-01-01&end=YYYY+1-01-01`, series "Load". I downloaded every year and computed the maxima myself (VERIFIED as a computation on that data). Timestamps are UTC; 16:30 UTC = 17:30 local winter time. 2015 is hourly data, other years 15-minute. — [Energy-Charts API](https://api.energy-charts.info/)

| Year | Peak load MW | When (UTC) | 99.9th percentile MW | Sum of load TWh |
|---|---|---|---|---|
| 2015 | 21,110 | 5 Jan 16:00 | 20,482 | 114.5 |
| 2016 | 19,208 | 20 Dec 16:30 | 18,798 | 115.8 |
| 2017 | 19,714 | 13 Dec 16:15 | 19,110 | 116.9 |
| 2018 | 19,645 | 12 Dec 16:15 | 19,022 | 118.9 |
| 2019 | 18,892 | 9 Dec 16:15 | 18,637 | 119.1 |
| 2020 | 19,076 | 9 Dec 09:45 | 18,472 | 117.8 |
| 2021 | 19,872 | 9 Feb 09:15 | 18,816 | 118.8 |
| 2022 | 19,108* | 19 May 12:00 | 17,838 | 113.2 |
| 2023 | 19,022 | 4 Dec 16:15 | 18,358 | 112.1 |
| 2024 | 19,577 | 8 Jan 16:30 | 19,087 | 116.3 |
| 2025 | 19,632 | 19 Nov 16:30 | 19,175 | 118.3 |
| 2026 (to 11 Dec) | 20,971 | 26 Nov 14:45 | 20,148 | 116.4 (partial) |

\*The 2022 maximum fell on a May midday. That is likely a data artefact. The next-highest 2022 day was 18,456 MW (14 Dec 16:30).
- Caveat: the ENTSO-E "total load" for NL is grid-measured load. It excludes electricity that rooftop solar produces and uses behind the meter, and its methodology has changed over time. The 2015 hourly value is not strictly comparable with the later 15-minute values. These figures are fit for a "flat line" message, not for exact records.
- In H1 2025, after time-of-use grid tariffs were introduced, TenneT measured a 7.1% drop in consumers' average monthly peak load at peak moments. UNVERIFIED (search summary of Netbeheer Nederland material). — [Netbeheer Nederland halfjaarpublicatie 2025](https://www.netbeheernederland.nl/sites/default/files/2025-10/stand_van_de_uitvoering_halfjaarpublicatie_2025.pdf)

**Forecasts (UNVERIFIED, from news coverage of primary reports):**
- TenneT Monitor Voorzieningszekerheid 2026 (June 2026; formerly "Monitor Leveringszekerheid"): the supply-security norm (max. 4 hours/year of shortfall) may be exceeded from 2028. In all scenarios it is exceeded in 2030. Expected shortfall hours in 2035 are 37–46 per year (9–11× the norm). Peak-moment imports must rise from 1 GW (2028) to almost 9 GW (2035). Extra capacity need in 2030 is about 0.4 GW, up to 3.7 GW if neighbours do not act. Assumed batteries: 8.6 GW (2030), 15.8 GW (2035). Assumed solar: 42.4 GWp (2030). TenneT calls for a capacity mechanism by winter 2029–30. — [Solar Magazine](https://solarmagazine.nl/nieuws-zonne-energie/i43986/tennet-eerder-risico-op-stroomtekort-capaciteitsmechanisme-al-in-2029-nodig); [Dutch IT Channel, 12 Jun 2026](https://www.dutchitchannel.nl/news/753316/tennet-waarschuwt-voor-structureel-stroomtekort-vanaf-2030); [NL Times](https://nltimes.nl/node/89432)
- Netbeheer Nederland, IP2024 scenarios / II3050: in 2030, demand exceeds renewable output at peak moments by about 25 GW (1.5× today), rising to 35–50 GW by 2050. Surpluses at peak moments go from 45 GW (2030) to 65–95 GW (2050). — [Netbeheer Nederland II3050 conclusions](https://www.netbeheernederland.nl/sites/default/files/2023-12/conclusies_20231109_0.pdf); scenario tables: [Netbeheer Nederland Scenario's editie 2025](https://www.netbeheernederland.nl/sites/default/files/2025-05/netbeheer_nederland_scenarios_editie_2025_-_def_12-05.pdf); [II3050 annexes](https://www.netbeheernederland.nl/sites/default/files/Bijlagen_II3050_eindrapport__285.pdf)

**Grid lagging behind (context, UNVERIFIED):**
- The queue of large-consumer connection requests stood at just over 15,000 on 31 Dec 2025, about +1,000 in half a year. — government letter on netcongestie, [kst-29023-640](https://zoek.officielebekendmakingen.nl/kst-29023-640.html)
- TenneT's waiting list in Sept 2025 held 212 offtake requests (38 GW) and 161 feed-in requests (34 GW). 60% of Dutch grid projects are on average 2.5 years late. — [Solar Magazine on TenneT investment](https://solarmagazine.nl/nieuws-zonne-energie/i43139/tennet-investeert-14-8-miljard-euro-maar-uitbreiding-stroomnet-loopt-nog-altijd-achter)

### Inferences
- Rising demand from heat pumps, EVs and data centres (about +5.4 + ~2 + ~3 TWh, rough) has so far been offset by industrial demand falling after 2022 (energy crisis) and by self-consumed rooftop solar. That keeps the CBS net total near 110–113 TWh. The 2026 Jan–Sep figure (+6.1%) and the 2026 peak (~21.0 GW) are the first signs that the national curve is starting to rise.
- A strong magazine framing: the national peak was flat at about 19.5 GW while about 30 GWp of solar, 0.7 million BEVs and 0.87 million heating heat pumps were connected. The squeeze is local and in connection capacity, not in national energy volume.

### Gaps
- The TenneT Monitor Voorzieningszekerheid 2026 PDF itself, with its explicit peak-demand projection in GW for 2030/2035, was not retrieved.
- PBL Klimaat- en Energieverkenning (KEV) 2025/2026 electricity demand projections were not fetched.
- There is no official TenneT annual peak-load series. The ENTSO-E series was computed from the Energy-Charts mirror.

## Data centres: electricity use

### Takeaway
CBS reports 5,664 GWh supplied to data centres in 2025 (provisional), 5.0% of national electricity use. That is up from 1.5% in 2017. The share has roughly tripled in 8 years, but growth slowed to +12% in 2025.

### Cited Findings
- 2025: 5,664 GWh (provisional), 5.0% of national consumption, +12% vs 2024. Share 2024 4.6%, 2023 4.2%, 2020 2.8%, 2017 1.5%. About 50 large data centres (≥10 GWh/year) used 5,289 GWh in 2025 (4,662 GWh in 2024), more than 90% of the total. About 200 data centres exist in total. In-house facilities of universities and hospitals are excluded; CBS estimates them at 142 GWh in 2025. UNVERIFIED (secondary article quoting CBS; the CBS page returned HTTP 500). — [Dutch IT Channel, 18 Nov 2026](https://www.dutchitchannel.nl/news/765334/cbs-datacenters-goed-voor-vijf-procent-het-nederlandse-stroomverbruik); primary: [CBS news 2026/47](https://www.cbs.nl/nl-nl/nieuws/2026/47/datacenters-verbruiken-5-0-procent-van-de-elektriciteit) / [CBS EN](https://www.cbs.nl/en-gb/news/2026/47/data-centres-consume-5-percent-of-the-netherlands-electricity)
- 2024: about 5,100 GWh, 4.6% of consumption; +37% vs 2021. Netherlands ranked 3rd in the EU by volume (after Germany 20 TWh and Ireland 7.0 TWh) and 2nd by share (Ireland >21%). UNVERIFIED (search summary of CBS). — [CBS news 2025/51](https://www.cbs.nl/nl-nl/nieuws/2025/51/datacenters-verbruiken-4-6-procent-van-de-elektriciteit)
- Annual 2017–2024 values are in the CBS custom table (maatwerk) "Elektriciteit geleverd aan datacenters, 2017-2024", with an xlsx download on that page. Earlier editions cover 2017–2019, 2017–2020 and 2017–2021. — [CBS maatwerk 2025/51](https://www.cbs.nl/nl-nl/maatwerk/2025/51/elektriciteit-geleverd-aan-datacenters-2017-2024); [2017–2021 edition](https://www.cbs.nl/nl-nl/maatwerk/2022/49/elektriciteit-geleverd-aan-datacenters-2017-2021)

### Inferences
- Implied GWh from the shares times CBS net consumption (my rough calculation, not CBS figures): 2017 ≈ 1.7 TWh, 2020 ≈ 3.1 TWh, 2023 ≈ 4.5 TWh. That is about 3.3× from 2017 to 2025.

### Gaps
- The exact annual GWh for 2017–2023 could not be retrieved because cbs.nl returned HTTP 500. Download the maatwerk xlsx when the site is back.
- No source found for contracted or connected data-centre capacity (MW).

## Which series grew fastest relative to the grid?

### Takeaway
Solar wins clearly: 1.53 GWp (2015) → 29.19 GWp (2025), ×19. The next fastest are BEVs (×16 from 2019 to 2026 on CBS active-fleet data), air-water heat pumps (×15 from 2015 to 2025) and offshore wind (×13). Against all of this, national consumption (+3.5%) and national peak load (about 19.2 → 19.6 GW, about +2%) barely moved from 2015 to 2025.

### Cited Findings
All of the following are computed from the VERIFIED CBS and Energy-Charts values above (CBS tables 85005NED, 84783NED, 85523NED, 86402NED, 82610NED, 84575NED):
- Solar panel capacity 2015→2025: 1,526 → 29,185 MWp = ×19.1 (2012→2025: ×101).
- Heat pumps, total stock 2015→2025: 295,459 → 3,047,973 = ×10.3. Air-water: ×15.1. Ground-source: ×3.75.
- BEV active cars, 1 Jan 2019 → 1 Jan 2026: 43,366 → 690,922 = ×15.9.
- Wind total 2015→2025: ×3.5. Offshore: ×13.3. Onshore: ×2.3.
- Large batteries 2022→2025: 132 → 753 MW = ×5.7.
- Data centre share of consumption 2017→2025: 1.5% → 5.0% (UNVERIFIED shares).
- Net consumption 2015→2025: 109,236 → 113,103 GWh = +3.5%.
- Peak load 2016→2025: 19,208 → 19,632 MW = +2.2%. 2026 to date: 20,971 MW.

### Inferences
- For a "faster than the grid was built" chart, an indexed line chart (2015 = 100) works well: solar ~1,900, BEV ~1,600 (2019 base) or ~8,000 (2015 base, mixed sources), heat pumps ~1,000, wind ~350, consumption ~104, peak ~102. A proxy for grid build-out (e.g. km of cable or TenneT capacity) would need to come from the supply-side researcher's notes.
- Solar capacity (29 GWp) now exceeds the national peak load (about 20 GW) by roughly 1.5×. That ratio is a striking single number.

### Gaps
- No grid-build index (km of line, transformer capacity, transport capacity) was covered in this scope.
- Charge-point growth lacks a verified annual series.
