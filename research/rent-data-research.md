# Rent spread: data research

Checked 13 December 2026. "Verified" = I opened the primary source (CBS OData, Kadaster page or ODS file, Rijksoverheid / Volkshuisvesting Nederland (VHN) page, Kamerstuk, Eurostat API) and read the number. Anything seen only in a search snippet, a news article, or a lossy PDF text extraction is in the UNVERIFIED list of its topic.

Method notes: CBS and Eurostat were read directly through their APIs. Kadaster ODS files were downloaded and parsed. Pararius pages return HTTP 403 to automated fetches, so no Pararius figure below was newly verified (the Pararius reactions series is in `reactions-per-listing.md`). Pages that were PDFs without text layer (OECD PH4.2, some Kamerstukken) could not be read.

---

## 1. Who owns the Dutch housing stock

**What it shows / use:** About 42% of homes are rented. Housing associations own two thirds of those (28% of all homes); private landlords own about 12-14% of all homes, and most of that is small-scale (individuals) or companies (BV/NV). The 2026 table is the first to split individuals from companies. Use for a "who is your landlord" bar.

Newest table is CBS **86286NED** (stock on 1 Jan, 2021-2026, definitive; successor to stopped 82900NED). Totals: 2026 = 8,344,955 homes.

| Item | Value | Unit | Period | Definition | Source / measure |
|---|---|---|---|---|---|
| Total stock | 8,344,955 | homes | 1 Jan 2026 | all homes | CBS 86286NED `TotaleWoningvoorraad_1`, status T001742 (Totaal), NL01 |
| Owner-occupied ("koopwoningen") | 4,828,740 = 57.9% | homes | 1 Jan 2026 | owned by (future) resident(s) or used as second home | 86286NED `Koopwoningen_2` |
| Rented, total | 3,506,935 = 42.0% | homes | 1 Jan 2026 | not occupied by the owner, not a second home | `TotaalHuurwoningen_3` |
| Housing associations | 2,346,545 = 28.1% of stock (66.9% of rented) | homes | 1 Jan 2026 | woningcorporaties | `EigendomWoningcorporaties_5` |
| Private individuals (natuurlijke personen) | 492,140 = 5.9% of stock | homes | 1 Jan 2026 | rented homes owned by individuals | `EigendomNatuurlijkePersonen_4` |
| BV's and NV's | 404,740 = 4.8% | homes | 1 Jan 2026 | companies (incl. institutional investors) | `EigendomBVSEnNVS_6` |
| Other legal entities | 263,510 = 3.2% | homes | 1 Jan 2026 | other non-natural owners (funds, partnerships, foundations) | `EigendomOverigeRechtspersonen_7` |
| Owner unknown | 9,275 | homes | 1 Jan 2026 | ownership not derivable; included in the rented total (components 4+5+6+7 already sum to the total) | `EigendomOnbekend_8` |

Trend, 86286NED (same measures, 1 Jan):

| Year | Stock | Koop % | Corporation % | Individuals % | BV/NV % | Other legal % |
|---|---|---|---|---|---|---|
| 2021 | 7,966,330 | 57.1 | 28.9 | 6.7 | 4.4 | 2.6 |
| 2022 | 8,045,580 | 57.1 | 28.7 | 6.7 | 4.5 | 2.7 |
| 2023 | 8,125,230 | 57.0 | 28.5 | 6.8 | 4.7 | 2.7 |
| 2024 | 8,204,050 | 57.1 | 28.3 | 6.7 | 5.0 | 2.8 |
| 2025 | 8,274,480 | 57.4 | 28.2 | 6.4 | 5.1 | 2.8 |
| 2026 | 8,344,955 | 57.9 | 28.1 | 5.9 | 4.9 | 3.2 |

Counts: individuals 533,915 (2021) -> 529,095 (2025) -> 492,140 (2026), i.e. -36,955 in the last year. BV/NV 354,045 (2021) -> 418,855 (2025) -> 404,740 (2026). Associations 2,304,160 (2021) -> 2,346,545 (2026). Table rounds to 5, so 2021-2026 counts end in 0 or 5.

Longer trend, CBS **82900NED** (stopped after 2025; 2012-2018 and 2019+ use different derivations, 2018 has a method adjustment for deceased owners, 2019-22 corrected Nov 2023), measure `EigendomOverigeVerhuurders_5` = all non-association landlords:

| Year | Total stock | Koop | Associations | Other landlords | Unknown |
|---|---|---|---|---|---|
| 2012 | 7,386,743 | 4,182,889 (56.6%) | 2,269,883 (30.7%) | 852,097 (11.5%) | 81,874 |
| 2015 | 7,587,964 | 4,266,966 | 2,304,505 | 939,733 | 76,760 |
| 2018 | 7,740,984 | 4,386,769 | 2,268,383 | 1,007,582 | 78,250 |
| 2020 | 7,891,786 | 4,517,921 | 2,298,885 | 1,058,836 | 16,144 |
| 2024 | 8,204,049 | 4,686,647 | 2,321,421 | 1,186,831 | 9,150 |
| 2025 | 8,274,478 | 4,754,054 (57.5%) | 2,331,463 (28.2%) | 1,180,686 (14.3%) | 8,275 |

Association share fell from 30.7% (2012) to 28.1% (2026) because the stock grew by about 1 million while association stock grew by about 77,000 (2,269,883 -> 2,346,545; the 2012 and 2026 figures come from two different tables and derivations, so the exact difference is indicative).

Kadaster investor view (different definition: "investors" = owners of rented/ non-owner-occupied homes, excl. second homes; "particulier" vs "bedrijfsmatig"), Kadaster Q4 2025 page: investors owned 752,000 homes = 9% of stock on 1 Jan 2026 (768,000 = 9.4% on 1 Jan 2024); particular investors 3.3% (from nearly 3.9%), business investors 5.7% (from 5.5%). Q3 2026 Kadaster page: investors 8.9% (9.1% a year earlier), particular 3.2% (3.5%), business 5.7%. Source: https://www.kadaster.nl/-/investeerders-4e-kwartaal-2025-recordaantal-woningen-verkocht and https://www.kadaster.nl/-/woningmarkt-3e-kwartaal-2026-in-steeds-minder-gemeenten-groei

Portfolio size, CBS **86287NED** (`VoorraadHuurwoningen_1`, 1 Jan 2026): individuals owning 1 home own 204,095 rented homes (219,765 in 2021); BV/NV owners with 1,000+ homes own 98,490 (117,425 in 2021); other legal entities with 1,000+ homes 66,540 (34,875 in 2021). CBS **86288NED** (`EigenarenHuurwoningen_1`): owners of rented homes 395,430 in 2026 (413,090 in 2021); individuals 339,730 (366,085), of whom 269,150 own a single home (288,465); corporations 265 (295); BV/NV 45,290 (36,340). Total rented stock in 86287NED: 3,506,935. Source tables: https://opendata.cbs.nl/ODataApi/odata/86287NED and /86288NED

Source URLs: https://opendata.cbs.nl/ODataApi/odata/86286NED/TypedDataSet , https://opendata.cbs.nl/ODataApi/odata/82900NED/TypedDataSet

UNVERIFIED: none for this topic. Caveat: "koopwoningen" includes second homes; "rented" is derived from owner registers, not from tenancy contracts.

---

## 2. Investor sales after the 2024 law ("uitponding")

**What it shows / use:** The 65,000 figure is verified at source (Kadaster). Quarterly sales more than doubled between 2023 and 2025, sales have exceeded purchases every quarter since Q1 2021, and the 2026 data show purchases recovering while private-investor sales ease. Use as a quarterly bar/line chart, sales vs purchases.

NOS report ("Investeerders verkopen ruim 65.000 huurhuizen in 2025", 26 Feb 2026, https://nos.nl/artikel/2604048-investeerders-verkopen-ruim-65-000-huurhuizen-in-2025) cites Kadaster without a link. Primary source: Kadaster, "Investeerders 4e kwartaal 2025: recordaantal woningen verkocht", 26 Feb 2026, https://www.kadaster.nl/-/investeerders-4e-kwartaal-2025-recordaantal-woningen-verkocht . Data (ODS, "Figuur 1"): https://www.kadaster.nl/documents/d/kadaster.nl/figuur1_aantal-aan-en-verkopen-investeerders-aantallen

Definition (Kadaster): "investors" = buyers/sellers of homes who own non-owner-occupied homes ("particulier" vs "bedrijfsmatig"); identified by ownership indicators, not from the deed. Second homes are not counted. Definitions page: https://www.kadaster.nl/-/uitleg-begrippen-investeerders-op-de-woningmarkt (not opened).

Quarterly purchases and sales by investors (number of homes; Kadaster Figuur 1 ODS, read in full):

| Year | Q1 buy / sell | Q2 buy / sell | Q3 buy / sell | Q4 buy / sell | Year buy / sell |
|---|---|---|---|---|---|
| 2019 | 11,548 / 11,252 | 11,836 / 12,956 | 11,368 / 12,388 | 15,521 / 15,811 | 50,273 / 52,407 |
| 2020 | 11,528 / 11,455 | 11,637 / 13,010 | 11,247 / 11,705 | 36,090 / 31,761 | 70,502 / 67,931 |
| 2021 | 4,693 / 8,677 | 6,081 / 7,887 | 7,747 / 9,033 | 10,689 / 11,990 | 29,210 / 37,587 |
| 2022 | 7,252 / 7,189 | 8,693 / 8,848 | 6,560 / 7,291 | 13,180 / 14,752 | 35,685 / 38,080 |
| 2023 | 2,596 / 4,623 | 4,279 / 6,582 | 3,598 / 6,965 | 6,923 / 11,540 | 17,396 / 29,710 |
| 2024 | 4,612 / 9,011 | 5,055 / 11,125 | 4,164 / 11,198 | 9,264 / 19,693 | 23,095 / 51,027 |
| 2025 | 5,408 / 12,891 | 7,269 / 16,164 | 5,562 / 15,567 | 8,896 / 20,739 | 27,135 / 65,361 |

(Year totals are my sums. 2025 sales 65,361 = +28% vs 2024; purchases 27,135 = +17%. The Q4 2020 spike is the run-up to the 1 Jan 2021 transfer-tax increase for investors, 2% to 8%.)

Kamerstuk confirmation: Aanhangsel Handelingen 2025-2026, nr. 1580 (answers by minister Boekholt-O'Sullivan, 10 Apr 2026, https://zoek.officielebekendmakingen.nl/ah-tk-20252026-1580.pdf): investors sold ~65,000 in 2025 (+28% vs 2024); 61% of these went to owner-occupiers; 59% of those owner-occupier buyers were first-time buyers; investors bought ~27,000 (+17%); ~25,000 homes were added by private landlords through new-build and conversion; total rented stock in 2025 (private + associations) stable at +1,200; the private rental sector shrank by about 13,000 homes vs 2024. (Text read from the PDF text layer.)

Kadaster Q4 2025 page (read): 61% of 2025 investor sales went to owner-occupiers, about two thirds of those buyers were first-time buyers (note: the ministry's 59% and Kadaster's "two thirds" differ; the ministry figure is for private investors' sales, check before quoting either). Prices: investors sold to starters at an average of EUR 349,000 and to movers at EUR 462,000. Owner-occupiers bought 16% of their homes from an investor in Q4 2025 (nearly 28% in the G4, about 19% in the G40); in Q1 2021 that share was 13% nationally (page text). G4 buyers paid on average EUR 454,000 for a former investor home vs EUR 578,000 for homes from other owner-occupiers; elsewhere EUR 360,000 vs EUR 501,000. Cumulative net balance of private investors with owner-occupiers (Figuur 3): +24,660 (Q4 2020 peak) -> +1,050 (Q4 2024) -> -2,360 (Q1 2025) -> -16,710 (Q4 2025): private investors have sold 16,710 more homes to owner-occupiers than they bought from them since 2016.

Share of owner-occupier purchases that were investor homes (Figuur 4 ODS), G4: 13.2% (Q1 2021), 11.4% (Q1 2023), 20.8% (Q1 2024), 25.2% (Q4 2024), 23.7% (Q3 2025). G40: 7.1% (Q1 2021) -> 17.8% (Q4 2024) -> 15.9% (Q3 2025). Rest of NL: 5.4% -> 10.8% (Q4 2024) -> 9.4% (Q3 2025).

Flows 2021-2026 (Kadaster Q3 2026 file "tabel-5", https://kadaster.nl/documents/d/kadaster.nl/tabel-5 ; "huur naar koop" = investor sells a rented home to an owner-occupier; "koop naar huur" = investor buys from an owner-occupier), number of single-home transactions, rounded to 10:

| Quarter | Particulier huur->koop | Particulier koop->huur | Bedrijfsmatig huur->koop | Bedrijfsmatig koop->huur |
|---|---|---|---|---|
| Q1 2023 | 1,320 | 390 | 990 | 360 |
| Q4 2023 | 3,370 | 390 | 1,790 | 530 |
| Q4 2024 | 5,520 | 320 | 2,980 | 530 |
| Q1 2025 | 3,730 | 280 | 2,660 | 500 |
| Q2 2025 | 4,800 | 300 | 3,290 | 510 |
| Q3 2025 | 4,940 | 270 | 3,010 | 560 |
| Q4 2025 | 6,380 | 260 | 3,450 | 420 |
| Q1 2026 | 3,680 | 410 | 2,930 | 900 |
| Q2 2026 | 4,120 | 350 | 3,260 | 750 |
| Q3 2026 | 4,160 | 570 | 3,130 | 790 |

2026 (Kadaster quarterly housing market reports; Q3 page read in full, published 25 Nov 2026, https://www.kadaster.nl/-/woningmarkt-3e-kwartaal-2026-in-steeds-minder-gemeenten-groei ): Q3 2026 investors bought 7,300 homes (5,300 a year earlier; Kadaster links this possibly to the transfer-tax cut on 1 Jan 2026); net sales to owner-occupiers 5,900 (-17% from 7,100); private investors sold 16% fewer homes to owner-occupiers than a year earlier, business investors 4% more; total market 77,200 transactions (Q3 2026, "tabel-7" https://kadaster.nl/documents/d/kadaster.nl/tabel-7-kengetallen_tabel); investors' average purchase price EUR 587,000 (starters EUR 412,000, movers EUR 588,000). Kadaster states Q3 figures are preliminary. Stock share of "small/large" investor types on 1 Oct 2026 (tabel-6): particular small 1.9%, particular large 1.2%, business small 0.7%, business large 5.0%, second homes 2.1%.

UNVERIFIED (from search summaries of Kadaster pages, not read in full): Q1 2026 report (https://www.kadaster.nl/-/woningmarkt-1e-kwartaal-2026-weer-meer-verkopen-vooral-goedkopere-woningen , 28 May 2026): investors bought ~10,000 homes (+86%), private investors sold >3,400 to owner-occupiers, "peak of private-investor selling seems reached", transfer tax for investors cut from 10.4% to 8% on 1 Jan 2026. Q2 2026: investors owned 745,400 homes = 8.9% on 1 Jul 2026; net 6,400 homes went from investors to owner-occupiers (page https://www.kadaster.nl/-/woningmarkt-2e-kwartaal-2026-investeerder-houdt-vast-aan-studentenstad not opened). NOS 1 Jul 2026 (https://nos.nl/l/2621195, article read): ~55,000 homes sold by private landlords since the Wbh took effect, one in six private landlords stopped renting, just over 4,000 former owner-occupied homes bought by landlords (all "per Kadaster", no link). Total quarterly sales/purchases 2026 are not published in the files I could read for Q1-Q3 2026 (Kadaster only gives net and partial figures there).

---

## 3. Rent levels in euros

**What it shows / use:** Official regulated limits give the euro brackets (social up to EUR 932.93, mid up to EUR 1,228.07 in 2026). Market figures show what new free-sector tenants pay: EUR 19.32 per m2 and rising 9%. I did not find a verified single "average rent paid" by sector for 2024-2026 (CBS WoON tables are not in the OData catalogue under searchable titles; see Story gaps).

| Item | Value | Unit | Period | Definition | Source |
|---|---|---|---|---|---|
| Social rent ceiling (143 points) | 932.93 | EUR/month | 2026 | max rent at 143 points, indexed +3.65% | VHN https://www.volkshuisvestingnederland.nl/onderwerpen/huren-en-wonen/inkomensgrenzen-huurprijsgrenzen-en-huurtoeslagparameters/maximale-huurprijsgrenzen |
| Mid-rent ceiling / liberalisation limit (186 points) | 1,228.07 | EUR/month | 2026 | same page; 2027: 959.71 and 1,263.32 (+2.87%) | same |
| Social ceiling 2025 | 900.07 | EUR/month | 2025 | 143 points | VHN https://www.volkshuisvestingnederland.nl/actueel/nieuws/2024/11/26/maximale-huurprijsgrenzen-liberalisatiegrens-en-woz-waarden-in-wws-voor-2025-bekend |
| Mid ceiling 2025 | 1,184.82 | EUR/month | 2025 | 186 points | same |
| Social ceiling 2024 | 879.66 | EUR/month | 2024 | 143 points (page: raised 8 cents on 1 Jan 2025 "eenmalig") | same |
| Liberalisation limit 2018 | 710.68 | EUR/month | 2018 | example year on Aedes page | https://aedes.nl/huurbeleid-en-betaalbaarheid/hoe-komen-huurprijzen-tot-stand |
| Liberalisation limit 2023 | 808.06 | EUR/month | 2023 | CBS text | https://www.cbs.nl/nl-nl/nieuws/2023/36/huren-stijgen-gemiddeld-met-2-procent |
| Mid-rent bracket, 2025 price base | 908.89 (144 pts) to 1,174.99 (186 pts) | EUR/month | 2025 base | the VHN page also gives a 1,184.82 cap; the two figures are not explained there | https://www.volkshuisvestingnederland.nl/onderwerpen/wet-betaalbare-huur/hoe-werkt-de-wet-betaalbare-huur/regulering-middenhuur |
| Free-sector average rent per m2 (NVM and VGM NL, new contracts) | 19.32 | EUR/m2/month | Q2 2026 | average of existing free-sector homes let by NVM/VGM NL members; +9.4% YoY (PDF text extraction, digit "1" lost, figure also given in secondary summary) | https://www.nvm.nl/media/2hsi0enf/20260730-analyse-nvm-vgmnl-huurontwikkelingen-q2-2026-def.pdf |
| Same, Q4 2025 | 18.48 per m2; avg monthly rent EUR 1,657 (+10% YoY); avg size 96 m2 (median 91) | | Q4 2025 | free sector | https://www.nvm.nl/media/hl2ldzhd/20260129-nvm-vgm-nl-belangrijkste-huurontwikkelingen-q4-2025-def.pdf |
| Free-sector transactions | ~2,900 homes let | count | Q2 2026 | +15% YoY, +8% QoQ, roughly half the 2015-2022 level; Q4 2025: -38% YoY | NVM Q2 2026 / Q4 2025 PDFs |
| Mid-rent transactions | about half of the ~2,000 per quarter of mid-2024 | count | Q2 2026 | per NVM text; average monthly rent -0.5% YoY | NVM Q2 2026 PDF |
| Student room average | 660 | EUR/month | Q1 2026 | Kamernet, weighted average by city (17 cities), private landlords/housemates/agents, no corporation listings; 10,357 rooms; EUR 46/m2 (+0.7%) | https://housinganywhere.com/nl/kamernet-huurrapport-q1-2026 (published 21 May 2026) |
| Rotterdam / Groningen room median | 710 / 580 | EUR/month | Q1 2026 | median | same |

UNVERIFIED: NVM Q2 2026 city prices per m2 (Amsterdam 25.70, Utrecht 22.49, Den Haag 20.82, Rotterdam 19.67, Eindhoven 16.64) come from a secondary summary; the PDF extraction lost the numbers. Corporation average rent EUR 643/month at end of 2025: from a search summary of an Aedes page, not opened. Pararius average rent (reported EUR 1,914/month, +2%, Q3 2026, and "EUR 20.92/m2") seen only in search summaries; Pararius pages blocked. Median/average room price from NOS (EUR 655, Aug 2026) not opened. NVM mid-rent EUR 17.39/m2 (Q4 2025) from search summary.

---

## 4. The rules, per year

**What it shows / use:** Three tracks, each with its own formula: social (points up to 143), mid-rent (144-186 points, regulated since 1 July 2024), free sector (187+, increase capped). The cap on increases explains why rents rose 5% a year in 2024-2025.

### 4a. Rules in force

| Rule | Value | Source |
|---|---|---|
| Points bands | Social up to 143 points; mid 144-186; free sector 187+ | https://www.volkshuisvestingnederland.nl/wat-betekent-de-wet-betaalbare-huur-voor-mij/info/over-de-wet-betaalbare-huur |
| Wet betaalbare huur (Affordable Rent Act) effective | 1 July 2024; rent maximum for mid segment applies to contracts signed on or after that date; points must be stated and municipal enforcement fines from 1 Jan 2025 | same |
| Mid-rent annual increase | CAO wage increase + 1.0 pt (replaced the link with inflation) | https://www.volkshuisvestingnederland.nl/onderwerpen/wet-betaalbare-huur/hoe-werkt-de-wet-betaalbare-huur/regulering-middenhuur |
| Newbuild surcharge | +10% on the maximum for 20 years, construction start before 1 Jan 2028; cabinet wants it extended to 1 Jan 2032 | same; https://www.rijksoverheid.nl/actueel/nieuws/2026/06/16/minister-zet-maatregelen-door-voor-meer-middenhuurwoningen |
| Homes affected | ~157,000 homes expected to fall in price by an average of EUR 240; ~400,000 homes expected to fall under the regulated mid segment (excluding new mid-rent homes) | VHN regulation page (read via summarising fetch; expectation, not outcome) |
| Free-sector increase cap | introduced from 1 Jan 2023 as wage change + 1% alongside inflation + 1% (2022 rule); in 2026 "lowest of inflation and CAO wage increase, + 1%"; rule applies until 1 May 2029 per Rijksoverheid | https://www.volkshuisvestingnederland.nl/actueel/nieuws/2022/10/07/huurders-in-vrije-sector-beter-beschermd-tegen-te-hoge-huurprijsstijgingen ; https://www.rijksoverheid.nl/documenten/vraag-en-antwoord/woning-huren/welke-regels-gelden-er-voor-een-huurverhoging ; formula: https://www.rijksoverheid.nl/actueel/nieuws/2025/12/15/maximale-huurverhoging-2026-in-sociale-sector-41-middenhuur-61-en-vrije-sector-44 |
| Free-sector cap pre-2023 | inflation + 1% (3.3% for the period to 1 Jan 2023 = 2.3% + 1) | the 2022-10-07 VHN page |
| Social max increase formula 2026 | average inflation of last 3 years + 0.5% (3.6% + 0.5% = 4.1%); EUR 25 if rent under EUR 350; EUR 50 / EUR 100 income-dependent for higher incomes (single household above EUR 59,504 / EUR 70,149) | Rijksoverheid 2025-12-15 page and "welke regels" page |
| Wet vaste huurcontracten (Fixed Rental Contracts Act) | same date, 1 July 2024: new leases are by default for an indefinite period, for private landlords and corporations; temporary leases before that date stay as they are but must become indefinite on renewal; exceptions for students and certain target groups (up to 2 years / 5 years for some groups per AMvB, Stb. 2024, 152) | https://www.rijksoverheid.nl/actueel/nieuws/2024/06/07/wet-vaste-huurcontracten-vanaf-1-juli-2024-van-kracht (not opened, only seen in search results) and VHN page https://www.volkshuisvestingnederland.nl/actueel/nieuws/2024/06/07/wet-vaste-huurcontracten-biedt-huurders-vanaf-1-juli-2024-meer-zekerheid (not opened) ; treat details as UNVERIFIED |
| Evaluation of the Wbh | due to parliament by 1 July 2027 | Rijksoverheid 2026-06-16 page |
| Cabinet measures 2026 | WWS changes planned from 1 Jan 2027 (surcharge for homes under the WOZ cap, higher weight for small national monuments, removal of 5 minus points for no outdoor space); newbuild surcharge extended to 2032; temporary leases for all students | Rijksoverheid 2026-06-16 page |

### 4b. Maximum annual increase, per year (what I could verify)

| Year (1 July unless stated) | Social (regulated) | Mid / free | Source |
|---|---|---|---|
| 2021 | 0% (freeze 1 Jul 2021 to 30 Jun 2022; corona crisis, Beckerman motion) | | https://www.cbs.nl/nl-nl/nieuws/2021/36/kleinste-huurstijging-sinds-1960/huurbeleid-gereguleerde-huurwoningen ; https://www.rijksoverheid.nl/actueel/nieuws/2021/02/17/huren-in-gereguleerde-sector-in-2021-niet-verhoogd |
| 2022 | 2.3% | free 3.3% (1 Jan 2022 to 1 Jan 2023 per VHN page) | NOS https://nos.nl/artikel/2417469-sociale-huren-mogen-per-1-juli-maximaal-2-3-procent-omhoog (headline); Rijksoverheid rooms table shows 2.3% |
| 2023 | 3.1% (EUR 25 if rent under EUR 300); corporations' average increase capped at 2.6% | free 4.1% (title of VHN 2022-12-20 page) | https://www.volkshuisvestingnederland.nl/actueel/nieuws/2023/01/04/huurverhoging-sociale-huurwoning-vanaf-1-juli-2023 |
| 2024 | 5.8% (wage growth Dec 2022-Dec 2023); corporations average 5.3% | free 5.5% | https://www.rijksoverheid.nl/actueel/nieuws/2023/12/22/58-procent-maximale-huurverhoging-gereguleerde-sector-in-2024 |
| 2025 | 5.0% | | Rijksoverheid "welke regels" page ("previous cap was 5%"; rooms table 2025: 5.0%) |
| 2026 | 4.1% | mid 6.1% (1 Jan 2026); free 4.4% (inflation 3.4% + 1) | Rijksoverheid 2025-12-15 page |

Liberalisation limit per year (EUR/month, VHN table "Huurliberalisatiegrenzen"; the PDFs could not be opened in this run): verified values 2018 = 710.68 (Aedes), 2023 = 808.06 (CBS), 2024 = 879.66 for 143 points (VHN), 2025 = 900.07 (143 pts; 186 pts = 1,184.82), 2026 = 932.93 (143 pts; 186 pts = 1,228.07). Before July 2024 the liberalisation limit and the 143-point social limit were the same number; since then the liberalisation limit is the 186-point amount.

### 4c. 2021 freeze and 2022-2023 measures

- 2021 freeze: verified above (CBS: "from 1 July 2021 a landlord of a social rental home may not raise the rent", until 30 June 2022).
- 2023 one-off rent cut for low incomes (Wet huurverlaging 2023, Kamerstuk 36281): corporation tenants with income up to 120% of the social minimum (2023 limits: single under AOW age EUR 23,250; multi-person EUR 30,270) had rents above EUR 575.03 lowered to EUR 575.03 by 1 July 2023. VHN page (read) expected about 510,000 households: https://www.volkshuisvestingnederland.nl/actueel/nieuws/2022/12/28/huurverlaging-voor-de-laagste-inkomens . Outcomes: Rijksoverheid 22 Dec 2023 page (read): average reduction EUR 59 per month, about 600,000 households, rents to EUR 575; Kamerbrief 27926 nr. 384 of 18 Apr 2024 (read from the HTML version): about 600,000 households, average EUR 57 per month. The three official sources disagree slightly (EUR 56/57/59; 510,000 expected vs 595,000-600,000 actual); cite as "about 600,000 households, about EUR 57-59 a month". Effect in CBS data: corporation rents rose 0.1% on average in 2023 (CBS 2023/36 page: "the rent reduction has a dampening effect"; excl. turnover -0.1%).
- The "rent freeze" of 2025-2027 was a proposal only: bill to freeze social rents from 1 Jul 2025 to 1 Jul 2027, withdrawn after cabinet fell (Aedes, NOS "Minister Keijzer trekt huurbevriezing in", https://nos.nl/l/2569798). Seen in search results only: UNVERIFIED details.

UNVERIFIED: maximum increases for 2015-2020 (not retrieved; CBS page lists income-dependent maxima for 2017-2020 as 2.8/4.3, 3.9/5.4, 4.1/5.6, 5.1/6.6% with ambiguous headers, so I do not use them); 186-point amount for 2024 (not stated, 1,157.97 would follow from 1,184.82 / 1.0232 but I did not see it printed); liberalisation limits 2015-2017, 2019-2022; the "~300,000 households, average EUR 190 lower" claim for the Wbh appeared only in a search summary (the VHN regulation page says ~157,000 homes at EUR 240 and ~400,000 homes in the regulated segment).

---

## 5. Effects of the 2024 law

**What it shows / use:** Government's own numbers say the private rental stock shrank by 13,000 in 2025 while total rented stock stayed flat; free-sector lettings fell sharply; no monitor or evaluation exists yet (evaluation by 1 July 2027). Use as "what happened since July 2024", caution on causality (ministry says the shrinkage is not only due to the law: tax, interest rates).

| Item | Value | Period | Source |
|---|---|---|---|
| Investor sales | 51,027 (2024) -> 65,361 (2025) | calendar years | Kadaster Figuur 1 ODS, section 2 |
| Net change private rental stock | about -13,000 homes in 2025; total rented stock +1,200 | 2025 vs 2024 | Kamerstuk ah-tk-20252026-1580 (minister, 10 Apr 2026) |
| Homes added by private landlords through new-build/conversion | ~25,000 | 2025 | same |
| Private rental stock net fall since 1 Jul 2024 | ~21,400 homes (per ministry analysis of Kadaster) | Jul 2024 to 2026 | UNVERIFIED: search-result quote of a Tweede Kamer answer, not opened |
| Free-sector lettings (NVM/VGM NL) | Q4 2025: -38% YoY; Q2 2026: ~2,900 (+15% YoY), about half the 2015-2022 level | | NVM PDFs (section 3) |
| Mid-rent lettings (NVM/VGM NL) | roughly halved since mid-2024, "and falling fast"; Q2 2026: for the first time more newbuild lets in mid-rent than free sector | Q2 2026 | NVM Q2 2026 PDF |
| Reactions per listing | 46 (Q1 2025), 25 (Q1 2026), 23 (Q3 2026) | | `reactions-per-listing.md` (Pararius); NVM/VGM NL survey: avg 45 per home (Q4 2025) |
| Rent increase 2026 | 4.4% avg (4.3% social, 4.5% free sector; 3.8% excl. turnover, turnover adds 0.6 pt) | July 2026 | CBS https://www.cbs.nl/nl-nl/nieuws/2026/36/woninghuur-stijgt-gemiddeld-met-4-4-procent |
| Rent increase by landlord type, 1 July (%) | Corporations: 2020 2.7, 2021 0.3, 2022 2.6, 2023 0.1, 2024 5.6, 2025 5.1, 2026 4.4; other social: 3.4, 0.3, 2.8, 3.7, 5.7, 4.7, 4.1; free: 3.0, 2.2, 3.8, 4.5, 5.0, 4.4, 4.5 | | same CBS page (matches CBS 83163NED already verified) |
| Total avg increase per 1 July (%) | 2016 1.9, 2017 1.6, 2018 2.3, 2019 2.5, 2020 2.9, 2021 0.8, 2022 3.0, 2023 2.0, 2024 5.4, 2025 4.9, 2026 4.4 | | same CBS page |
| Rent allowance rule changes | 2025 reform: ~170,000 more households entitled from 2026 (avg EUR 175/month) | | see topic 6 |

UNVERIFIED: JLL claim "free-sector homes becoming vacant fell 37.6% in the quarter after the law" (search summary only); NOS 1 Jul 2026 "one in six private landlords stopped renting" (article read, Kadaster cited, no link; I did not find the Kadaster page); WNL claim of a "collapse of mid-rent supply" (parliamentary question text, not opened); the minister states in an answer that she has "no figures on the development of mid-rent supply" (from search summary of the same Tweede Kamer answer set).

---

## 6. Rent allowance (huurtoeslag)

**What it shows / use:** Roughly 1.5 million households (about 40% of renting households) receive it; from 2026 the entitlement widens. A reader-friendly scale number, but I could not get a realised 2025 count.

| Value | Detail | Source |
|---|---|---|
| ~1.5 million households receive huurtoeslag | "Op dit moment ontvangen circa 1,5 miljoen huishoudens huurtoeslag" (Nov 2024) | https://www.volkshuisvestingnederland.nl/actueel/nieuws/2024/11/11/huurtoeslag-voorgestelde-veranderingen-vanaf-2025 |
| +170,000 households from 2026, average EUR 175/month | expectation | same |
| Existing recipients: +EUR 12/month on average in 2025; about 20% get EUR 9/month less in 2026 | expectation | same |
| Budget | EUR 215 million in 2025; structurally EUR 650 million per year from 2026 | same |
| Rent allowance rose EUR 16/month in 2023 and just over EUR 30 in 2024 (rent-cut compensation context) | | Rijksoverheid 2023-12-22 page |
| Huurverlaging 2023 reduced allowance: net effect of the rent cut smaller than the cut itself | | Kamerbrief 27926-384 (read; net figure not given for the 2023 cut) |

UNVERIFIED: "~EUR 4 billion to ~1.5 million households (2022)" seen in the memorie van toelichting snippet (kst 36608, nr. 6); "1.6 million households (estimate 2025)" in Dienst Toeslagen's Stand van de uitvoering; realised 2025 count and average per month not found.

---

## 7. Huurcommissie (Rent Tribunal)

**What it shows / use:** Case load is growing fast: tenants use the tribunal and the online "Huurprijscheck" far more than before. Outcome shares are not available for 2025.

| Item | Value | Period | Source |
|---|---|---|---|
| Cases handled | 14,300 (2023); 18,550 (2024); about 21,000 expected (2025) | | Huurcommissie, "Stand van de Uitvoering Huurcommissie 2025" (read from PDF text), https://www.rijksoverheid.nl/documenten/2026/03/04/stand-van-de-uitvoering-huurcommissie-2025 ; PDF https://open.overheid.nl/documenten/59154081-5441-4e78-a46b-3c7cbf681db0/file |
| Huurprijscheck use | doubled to 37,000 uses per month | past year | same |
| Customer-contact moments | 92,000 | past year | same |
| Fees | since the Wbh, landlords repeatedly fully in the wrong pay EUR 500 then cost-covering EUR 1,750 per ruling | | same |
| Mid-rent tenants and service costs | mid-segment tenants and landlords can go to the Huurcommissie; all tenants have access for service-cost disputes since the Wbh | | same |

UNVERIFIED: share decided in tenant's favour: a Raad van State/advice snippet says the commission ruled in 10,775 disputes in 2023, with landlord winning 73% of corporation disputes and 28% for private landlords (this appears to be the landlord's success rate; direction unclear) - not opened; NOS "tenants win 72% of mould cases in five big cities" - not opened. No national share of private regulated homes with rent above the maximum was found (older figures only: 343,000 liberalised and ~216,000 regulated homes that could be liberalised, from a Kamerstuk of about 2018-2019; WoON 2015-2018 regulated share Amsterdam 56% -> 51%, Utrecht 40% -> 34%, via kst 27926-339, snippet only).

---

## 8. Social housing access (waiting times)

**What it shows / use:** Only one extra region found. Registration counts are huge but include inactive seekers; average registration duration of successful applicants is 6-7 years.

| Region | Value | Period | Source |
|---|---|---|---|
| Amsterdam region (already have) | 170,489 active seekers, 12,851 lettings | 2024 | PWNR jaarrapportage 2024, https://www.ymere.nl/media/2xge5fxb/pwnr-jaarrapportage-woonruimteverdeling-2024-def.pdf (from earlier work) |
| Huren in Holland Rijnland (Leiden region) | ~169,000 registered end 2025 (+6,500 vs end 2024); 4,480 lettings in 2025 (~550 more than 2024); active seekers 41,600 (25% of registered); avg registration duration of successful seekers 80 months (77 prior year; 94 excl. brokered lets); avg search time 43 months | 2025 | https://www.bollenstreekomroep.nl/wp-content/uploads/2026/06/jaarverslag-huren-in-holland-rijnland-2025.pdf : UNVERIFIED (PDF not machine-readable here; figures from search summary; units "months" inferred) |
| Utrecht region | >250,000 households registered with WoningNet (31 Dec 2017); allocations 6,220 (2014) -> 5,351 (2020) | 2017/2020 | UNVERIFIED (old, snippet) |
| Haaglanden | "over 206,000 registered" (no date) | | UNVERIFIED (Sociale Verhuurders Haaglanden article snippet) |
| Rotterdam (Woonnet Rijnmond) | not found | | |

---

## 9. International comparison

**What it shows / use:** The Netherlands has by far the largest "reduced-rent" tenant group in the EU (25.9% of population) and the smallest share of market-rent tenants among big countries (5.3%). Eurostat uses survey self-report; OECD uses stock counts and puts the NL social share around 34% of stock.

Eurostat **ilc_lvho02** (Distribution of population by tenure status, type of household and income group; EU-SILC), 2024, rskpovth = Total, hhcomp = Total, unit = percentage of population; downloaded via the dissemination API https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/ilc_lvho02 :

| Country | Owner | Tenant total | Tenant at market price | Tenant at reduced price or free |
|---|---|---|---|---|
| Netherlands | 68.8 | 31.2 | 5.3 | **25.9** |
| EU27 | 68.4 | 31.6 | 21.1 | 10.5 |
| France | 61.2 | 38.8 | 16.9 | 21.9 |
| Slovenia | 74.8 | 25.2 | 6.8 | 18.4 |
| Ireland | 69.3 | 30.7 | 13.5 | 17.2 |
| Cyprus | 69.4 | 30.6 | 14.5 | 16.2 |
| Austria | 54.5 | 45.5 | 30.7 | 14.8 |
| Germany | 47.2 | 52.8 | 46.8 | 6.0 |
| Denmark | 60.9 | 39.1 | 38.9 | 0.2 |
| Sweden | 64.8 | 35.2 | 34.6 | 0.6 |
| Belgium | 70.3 | 29.7 | 20.5 | 9.2 |
| Finland | 68.1 | 31.9 | 20.1 | 11.8 |

Netherlands ranks first in the EU on "reduced-price or free" tenants (next: France 21.9, Slovenia 18.4, Ireland 17.2). Caveat: this is a survey category ("rent at reduced price or free"), not a social-housing definition: Denmark and Sweden show about 0% because their cooperative/public rental is classed as market-price; Austria's municipal housing is partly classed as market. Do not equate with social housing share.

European Commission ESDE 2024, ch. 3 (read): "social housing as a proportion of the overall housing stock exceeds 20% in only three Member States: the Netherlands (34.1% in 2021), Austria (23.6% in 2019) and Denmark (21.3% in 2022)"; France 14% (2018), Ireland 12.7% (2016), Finland 10.9% (2021); attributed to the OECD Affordable Housing Database (footnote 209). https://op.europa.eu/webpub/empl/esde-2024/chapters/chapter-3-4.html . I could not open the OECD PH4.2 PDF itself (no text layer), so the ranking is verified only through the Commission's quote. Years differ by country.

UNVERIFIED: OECD "in about two-thirds of members social rental is under 5% of stock"; EU average ~8% (Euronews 5 Dec 2026, search summary).

---

## 10. Other things a reader needs

- Points system basics (VHN, Aedes): each home gets points for floor area, insulation/energy performance, facilities, WOZ value, outdoor space; points set the maximum rent; the price per point is indexed yearly. Aedes states corporations ask on average about 70% of the maximum (https://aedes.nl/huurbeleid-en-betaalbaarheid/hoe-komen-huurprijzen-tot-stand). The VHN Wbh page names energy label as one of the points factors. Exact points per energy label not retrieved (UNVERIFIED).
- The Wbh page example: "153 punten = EUR 966.23" (2025 or 2026 price base not stated).
- Income targets for mid rent (2024 prices, VHN regulation page): single households EUR 47,699 to EUR 62,191; multi-person EUR 52,671 to EUR 82,921.
- Income thresholds for the income-dependent rent increase 2026 (Rijksoverheid, income 2024): single EUR 59,504 / EUR 70,149; two or more persons EUR 68,858 / EUR 93,531.
- Tenure by income (renting households by income decile): not retrieved. CBS 85949 (already verified) covers housing cost share.
- Student housing: Kamernet figures above; Rijksoverheid says almost half of student housing is owned by private landlords (2026-06-16 page).
- Free-sector scale before the cap: 648,000 homes with rent of EUR 763 or more (VHN 2022-10-07 page, rent level then).
- Housing associations built a record number of new homes in 2025 (DutchNews headline, UNVERIFIED, not opened).

---

## Story gaps (not found or not verifiable)

1. A verified average rent in euros per sector (social corporation, private regulated, mid, free) from CBS WoON 2024 or the Staat van de Volkshuisvesting; the only euro level for associations (EUR 643, end 2025) is an unopened Aedes snippet.
2. Max-increase series 2015-2020 and liberalisation limits 2015-2017 and 2019-2022 (VHN PDFs failed to open here, CBS page headers ambiguous).
3. Quarterly total investor sales/purchases for Q1-Q3 2026 (Kadaster publishes only net and partial figures in the files I could read); Kadaster "who bought" split by first-time buyers per quarter (only annual/Q4 shares and G4/G40 shares found).
4. Pararius quarterly rent per m2 and supply counts (site blocks automated access; use a browser). NVM numbers in PDF text were partly lossy.
5. Any official monitor of the Wbh effects on rents of homes that moved into the mid segment; the minister states an evaluation arrives by 1 July 2027 and that she has no mid-rent supply figures.
6. Huurcommissie share decided in the tenant's favour (2024/2025) and any national estimate of regulated homes with rent above the legal maximum.
7. Huurtoeslag realised 2025 recipients and average amount.
8. Waiting times for Utrecht, Haaglanden, Rotterdam; Amsterdam 2025 report.
9. OECD PH4.2 primary table (only the Commission's quotation of it).
10. Renting households by income.
