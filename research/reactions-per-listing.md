# Reactions per rental listing: sources and findings

Research for the Renting page of the housing-crisis magazine. Checked 1 December 2026.

**Bottom line:** Pararius already publishes the average number of reactions per free-sector listing every quarter, back to 2021, together with how long listings stay online. That is the official series to use. NVM/VGM NL gives an independent cross-check. Student-specific averages are not published anywhere; Codomo shows live counts, but only for its most-wanted homes.

---

## 1. Pararius Huurmonitor (quarterly, free sector), best source

Figures confirmed on the original pages (read in a browser on 1 Dec 2026; automated fetches get HTTP 403).

| Quarter | Avg. reactions per listing | Source |
| --- | --- | --- |
| Q1 2021 | 8 | [Huurders verdringen zich voor schaars aanbod in vrije sector](https://www.pararius.nl/nieuws/huurders-verdringen-zich-voor-schaars-aanbod-in-vrije-sector) |
| Q1 2023 | 33 (apartments 38, single-family homes 15) | same page |
| Q1 2025 | 46 | [Huurmonitor Q1 2026: Huurprijzen stijgen sterker dan koopprijzen](https://www.pararius.nl/nieuws/huurprijzen-stijgen-sterker-dan-koopprijzen) (10 Apr 2026) |
| Q1 2026 | 25, down 46% year on year; lowest since Q2 2021 | same page |
| Q3 2026 | 23, lowest since Q2 2021 | [Huurmonitor Q3 2026: Duurste huurwoningen nu vaakst verkocht](https://www.pararius.nl/nieuws/duurste-huurwoningen-nu-vaakst-verkocht) (7 Oct 2026) |

**Unconfirmed** (from a search summary; the page was not opened): Q2 2025 = 57, the highest since measurement began in 2021; Q3 2025 = 42; Q4 2024 = 42; Q2 2024 = 17. Fill and check the missing quarters from the [Pararius news archive](https://www.pararius.nl/nieuws).

**Breakdowns published:**
- **By price class:** each band's share of supply against its share of reactions. In Q3 2026, the price band ending at €1,500 a month (exact lower bound not captured; check the page) was 20.1% of supply but drew 35.2% of reactions (a year earlier: 25.7% of supply, 34.3% of reactions).
- **By home type:** in Q1 2023, apartments got 38 reactions and single-family homes 15.

**Listing duration:** Pararius also reports how long ads stay online. It is one of four inputs to their scarcity measure: total supply, inflow of new listings, listing duration and reactions per home. Average reactions ÷ average duration gives approximate **reactions per day**.

**Interpretation, in Pararius's own words (Q1 2026):** "Minder reacties betekent niet automatisch minder concurrentie" ("Fewer reactions does not automatically mean less competition"). Supply has shifted towards higher price classes that fewer people can afford, so each listing draws fewer reactions.

---

## 2. NVM / VGM NL quarterly rent analysis, cross-check

- **Q4 2025:** an average of **45 reactions per home**. [Press release, 29 Jan 2026](https://www.nvm.nl/media/5plfcq4w/20260129-persbericht-nvm-vgm-nl-huurcijfers-q4-2025-def.pdf). Seen in a search snippet; the PDF was not opened.
- **Q2 2026:** mentions "honderden reacties" (hundreds of reactions) for some homes; no average found yet. [Analysis, 30 Jul 2026](https://www.nvm.nl/media/2hsi0enf/20260730-analyse-nvm-vgmnl-huurontwikkelingen-q2-2026-def.pdf).
- Based on letting agents' actual lettings, so it is independent of Pararius.

---

## 3. Student-specific sources

| Source | What it gives | Reactions per room? |
| --- | --- | --- |
| [Kamernet / HousingAnywhere rent report Q2 2026](https://housinganywhere.com/quarterly-kamernet-rent-report) (also [Q1 2026](https://housinganywhere.com/kamernet-rent-report-q1-2026)) | Room rents and supply per city (e.g. avg. €643/month in Q2 2026, Amsterdam median €950) | No. Ask their press team. |
| Kamer.nl (its guide on the [Amsterdam rooms page](https://www.kamer.nl/huren/kamer-amsterdam/)) | Says popular listings get "tientallen reacties binnen een paar uur" (tens of reactions within a few hours) and landlords often invite only the first few | Platform claim, not a measurement |
| [Codomo](https://codomo.eu/homes/nl/en) (formerly Holland2Stay) | Live count: "96 people have shown interest in this home" (€450 student room, Boschdijk 525, Eindhoven) | Yes, but only on "Register interest" homes (14 of 88), most likely a lottery. Peak cases, not averages; no posting time. |
| [Landelijke Monitor Studentenhuisvesting 2026](https://www.rijksoverheid.nl/actueel/nieuws/2026/09/03/bijna-5.000-nieuwe-studentenwoningen-in-2025) | Shortage of ~20,200 student homes; ~5,000 built in 2025 | No |

---

## 4. Platform check: which sites show a count on the listing

Checked one Amsterdam listing per site, logged out, on 1 Dec 2026.

| Site | Shows reactions? | Visible data |
| --- | --- | --- |
| Pararius | Yes, behind the paywall | "How popular is this property?": responses, views, saves (blurred until Pararius+), plus publish date |
| Codomo (formerly Holland2Stay) | Yes, public | "N people have shown interest", on "Register interest" homes only |
| Funda (rentals) | No | Views, saves and date listed, blurred until you log in |
| Kamernet | Not public | "Posted X hours ago"; city-level "1,393 others are looking for a place in Amsterdam" |
| Kamer.nl | No | — |
| Huurwoningen.nl, Huurstunt | No | "Aangeboden sinds" (listed since) date |
| HousingAnywhere | No | Landlord response rate only |
| Rentola, Directwonen | No | Directwonen charges for responding |
| Xior | No | Booking site |
| Woonnet Haaglanden (social) | Yes | Checked manually by the user |

**Scraping note:** Codomo returns HTTP 403 to scripted requests (Cloudflare). Its robots.txt disallows `/api/` and query-string URLs and names AI agents explicitly. Pararius also blocks automated fetches. Collect any time series by hand, or ask the platforms' press teams for data.

---

## 5. How to use it on the Renting page

- **Official line:** the Pararius quarterly series, 2021 to now. It rose from 8 to a peak around 2025, then fell to 23 in Q3 2026. Tell the "fewer reactions ≠ less competition" story alongside it.
- **Cross-check:** NVM/VGM NL, 45 reactions per home in Q4 2025.
- **Extreme example:** Codomo, 96 people for one €450 student room in Eindhoven.
- **Gap:** student-room averages. Send a press request to Kamernet / HousingAnywhere.

## Open tasks

- [ ] Fill in the missing Pararius quarters (Q2 2021 to Q2 2026) from the news archive and confirm Q2 2025 = 57.
- [ ] Open the NVM Q2 and Q3 2026 PDFs for averages.
- [ ] Press requests: Kamernet (reactions per room by city), Codomo (how the lottery works, registrations over time), Pararius (reactions per listing by city).
