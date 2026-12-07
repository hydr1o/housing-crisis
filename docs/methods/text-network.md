# Text network: how the Tweede Kamer talks about housing

This note documents the semantic network built from parliamentary motions (Week 3 technique: NLP on a corpus, then a network of terms). It covers data, selection, preprocessing, the network, the layout, community detection, stability, limitations and a short reading of the result.

## Reproduce

```
node scripts/data/motions-fetch.mjs        # network access; writes data/raw/tk-motions.json and data/raw/MANIFEST.tk.json
node scripts/data/text-network-build.mjs   # snapshot only; writes public/data/text-network.json
node scripts/data/text-network-build.mjs --audit=77   # prints the 50 motions used for the precision check
```

The build is deterministic: two runs give a byte-identical file (sha256 checked).

## Data source

Tweede Kamer open data, OData v4 (`https://gegevensmagazijn.tweedekamer.nl/OData/v4/2.0/Zaak`). Each motion (`Soort eq 'Motie'`, `Verwijderd eq false`, started on or after 1 January 2012) has an `Onderwerp` field with a one-sentence summary such as "Motie van de leden X en Y over ...". Submitting parties come from `ZaakActor` (`Indiener` and `Medeindiener`, field `ActorFractie`). The vote outcome comes from `Besluit` (`Stemmen - aangenomen` or `Stemmen - verworpen`).

The fetch script uses a deliberately broad server-side filter (substring stems such as `won`, `huur`, `bouw`, `hypothe`, `starter`, `daklo`, `huisvest`, `corporatie`) and stores 3,630 rows, retrieved on 7 December 2026 (UTC). The manifest records the request URL, timestamp, row count and sha256 of the snapshot. Requests are sequential with a 400 ms pause; the server pages at 250 rows.

## Selection rule

The strict rule lives in the build script, so it can be audited without network access. A motion is kept when, after removing the "Motie van de leden ... over" prefix, its summary matches one of these patterns: `woning`, `wonen`/`woon*`, `huur*`/`verhuur*`, `hypothe*`, `starter*`, `daklo*`, `huisvest*`, `corporatie`, `bouw*`/`nieuwbouw`/`bouwen`, `leegstand`/`kraak`, `erfpacht`. A short exclusion list drops non-housing uses (for example wind turbines, hospitals, nuclear plants, mining, mosques). Only motions started between 2012 and 2025 count; 2026 is incomplete.

Result: 1,844 motions pass; 47 repeat an earlier text in the same parliamentary year (amended motions, "Gewijzigde motie") and are removed. **Corpus: 1,797 motions, 18 January 2012 to 18 December 2025**, split 433 / 633 / 731 over 2012 to 2017, 2018 to 2021 and 2022 to 2025.

**Precision.** A random sample of 50 selected motions (seed 77, reproducible with `--audit=77`) was read and judged for whether each concerns housing. **This judgement was made by an AI assistant (Claude) during development; a team member should repeat it by hand and update the counts in `text-network-build.mjs` before submission.** 44 of 50 were relevant: **precision 0.88** (95% Wilson interval 0.76 to 0.94). The six false positives were: vaccinating homeless people and asylum-centre residents, school buildings, emissions of the construction sector, building nuclear power plants, nesting provision in the building decree, and car-rental constructions. A first sample (seed 2025, before the exclusion list and before dropping `bewoner`) gave 43 of 50 (0.86) and motivated the final rule. Recall was not measured.

## Preprocessing

1. Strip the prefix up to "over" (variants: "Gewijzigde", "Nader gewijzigde", "het lid", old style "Motie X over"). Two rows without a recognisable prefix are dropped.
2. Remove parenthetical references such as "(t.v.v. 25087, nr. 197)" and "motie-X" or "amendement-X".
3. Remove MP names: submitter surnames are collected from the prefixes, and capitalised tokens in the body that match one are dropped.
4. Lower-case; tokenise on letter runs (Unicode letters, so accented words stay whole); drop digits and tokens shorter than three letters.
5. Remove stopwords (`scripts/data/nl-stopwords.txt`). Origin: drafted with an AI assistant (Claude) during development and still to be checked by the group; assembled in the style of the public NLTK and Snowball Dutch lists (function words), plus a short domain section for boilerplate of the "verzoekt de regering" register (for example `motie`, `regering`, `verzoekt`, `onderzoek`, `laten`, `brengen`, `mogelijkheid`, `maatregel`, `zorgen` as a verb). The domain words were added after reading the 150 most frequent terms. "Kamer" and "tweede" are kept on purpose (room, second home).
6. Fold inflection with a small rule set, applied only towards a form that occurs in the corpus: strip `-en`, `-n`, `-s`, `-e`, with repairs (`-heden` to `-heid`, undoubling `wetten` to `wet`, vowel doubling `sociale` to `sociaal`, `hypotheken` to `hypotheek`, `z` to `s`). Folding repeats until stable. A hand alias list handles the rest: `corporatie`, `woningbouwcorporatie` and plurals to `woningcorporatie`; `daklozen`, `dakloze` to `dakloos`; `sociale` to `sociaal`; `ouderen` and `jongeren` kept as plurals; `zorgen` (verb) not folded into `zorg`. Compounds are not split: `huurwoning`, `koopwoning` and `woningbouw` are domain terms in their own right and splitting them would erase the distinction.
7. Each motion becomes a set of terms (document-level co-occurrence, no sliding window, because a summary is already one sentence).

## Network

- Nodes: terms in at least 10 motions (131 terms).
- Association: **normalised pointwise mutual information**, NPMI = log(p(x,y) / (p(x) p(y))) / -log p(x,y), with p estimated over the 1,797 motions. NPMI is bounded in [-1, 1] and, unlike raw PMI, does not reward very rare pairs as strongly; unlike raw counts it does not make the frequent term "woning" a hub for everything.
- Edge rule: co-occurrence in at least 3 motions and NPMI of at least 0.15. 183 pairs pass. To avoid a hairball an edge is kept only if it is among the five strongest edges of at least one endpoint; the largest connected component is retained. Result: **97 nodes, 173 edges**. The low count threshold is a concession to short texts (after stopword removal a motion keeps 4.8 terms on average); see limitations.
- Edge fields: `weight` (NPMI), `count` (motions containing both terms).
- Node fields: Dutch term, English gloss (`scripts/data/text-glossary.json`, one per term, drafted with an AI assistant (Claude) during development and still to be checked by the group), document frequency, motions per period, top three submitting parties with counts and shares, share of decided motions that were adopted, community, position.

## Communities and stability

Louvain on the weighted graph (graphology), fixed seed 2025, resolution 0.8: **7 communities, modularity 0.700**. Resolution 0.8 was chosen over 1.0, which gives 9 communities including several very small ones on this small graph. Community labels were written from the top terms (drafted with an AI assistant (Claude) during development and still to be checked by the group).

| id | label | terms |
|---|---|---|
| 0 | living, care and homelessness | 23 |
| 1 | rent levels and affordability | 19 |
| 2 | construction and new building | 19 |
| 3 | housing associations, levy and municipal duties | 14 |
| 4 | tenants, landlords and rent cuts | 10 |
| 5 | social rented stock: sale and demolition | 9 |
| 6 | holiday homes and permanent residence | 3 |

**Stability.** Louvain was rerun with 20 other seeds on the same graph. Against the main run the mean adjusted Rand index is **0.91** (minimum 0.74), the mean share of node pairs treated the same way (co-assigned or separated) is 0.976, and the number of communities ranges from 7 to 8. This tests the randomness of the algorithm only. It does not test sensitivity to the thresholds above.

## Layout

Positions are precomputed in Node with d3-force (700 ticks, seeded random source): link distance shrinks with NPMI, many-body repulsion -110, collision radius 16, and a weak pull (strength 0.07) of each community towards its own anchor on a circle. Coordinates are shifted and scaled uniformly so that the largest extent is [-1, 1]. Because of the anchors, the separation between communities is partly imposed by the layout, not only discovered from the edges; distances should not be read as measures.

## Limitations and biases

1. **Summaries, not texts.** `Onderwerp` is one formal sentence written by Kamer staff (about 16 to 22 words). The network shows the vocabulary of motion titles, not of debates or the full motion text. The average summary grew from 15.9 words in 2012 to 2017 to 21.7 in 2022 to 2025, so part of any rise in term frequency across periods reflects style, not attention.
2. **Motions are not debates and not policy.** A motion is a signal by a party, and only 52.7% of decided motions (adopted or rejected) were adopted; withdrawn, held-over and lapsed motions are not counted as decided. Term frequency measures what MPs choose to put on record.
3. **Keyword selection bias.** Every motion contains a housing keyword, so those terms co-occur by construction and the keywords themselves are a property of the selection. Precision is 0.88, recall is unknown, and motions on housing that avoid the keywords (nitrogen rules, spatial planning, the Omgevingswet) are missing or only partly present.
4. **Small corpus, low thresholds.** 97 terms from 1,797 short documents; some edges rest on three motions, and NPMI is unstable for rare pairs. Community structure changes with the thresholds and the resolution parameter; the stability check does not cover that.
5. **Glosses and folding.** English glosses (drafted with an AI assistant (Claude) during development and still to be checked by the group) are single senses of words with several meanings (`zorg`, `wonen`, `vrij`, `wet`, `versterking`, `sociaal`). Folding is heuristic: `bouw` merges the noun and the verb, and compounds that share a head stay separate nodes.
6. **Party attribution and size.** The top-three parties follow party size and motion-writing habits (SP 503 motions in the corpus, PvdA 360, CDA 339, then GroenLinks 290, ChristenUnie 290, D66 283, VVD 264). Main and co-submitters count equally; GroenLinks and PvdA (until 2023) and GroenLinks-PvdA (from 2023) are separate labels; per-term counts are small.
7. **Design choices shape the reading.** The top-five edge rule hides weaker links, the anchors group the layout, and the community labels are our interpretation. A different threshold would give a denser or sparser picture and different labels.
8. **What the network cannot show.** Stance and direction: a motion to freeze rents and one to raise them both link `huur` with a change term. It also cannot show causality, effects on housing outcomes, or what the government did afterwards.

## What the network shows

The corpus talks about housing in seven clusters, led by living, care and homelessness (23 terms), rent levels and affordability (19) and construction and new building (19). The construction cluster grows fastest: motions touching it rise from 13.2% (2012 to 2017) to 20.5% (2018 to 2021) and 26.7% (2022 to 2025), driven by `woningbouw` (0% to 4.1% to 7.0% of motions), `gemeente` (0.7% to 7.1%) and `locatie`. In the first period, talk was about the landlord levy (`verhuurderheffing` 5.1% of motions, falling to 0.3% in 2022 to 2025) and the verb `wonen` (6.2% to 2.5%); later it shifts to `betaalbaar` (1.6% to 5.7%), `dakloos` (0.5% to 4.5%) and `aanpak` (0.2% to 3.3%). The rise of every cluster is partly the longer summaries (limitation 1), so the relative order and the specific terms are more reliable than the overall growth.
