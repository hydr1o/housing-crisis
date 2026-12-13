# Rent spread (visual 7, pp 17–18): depth and interaction, next run

What is built: the left page is the photograph with a deep sky, RENT in Six Caps, the headline and
deck, the story in two columns, and two white figures (`IncomeShare` bars; `Reactions` columns on a
true quarter axis). The right page is white with two full-width figures over the block, cut from its sky:
`RentIndex` (rents against consumer prices, 1996 = 100, two lines) and `KindLines` (rent increase by
kind of rent). The homes-let-by-private-landlords chart was removed at the user's request. The charts are deliberately plain; clarity comes first. Linked phrases light
the figures (`v7r-*` focus keys). Every figure has hover tooltips. The children on the field are
AI-generated (`data/images/socialhousing_{boys,girls}.jpeg`), and the photo note on page 17 says so.

All data comes from `src/housing/rent-data.ts`, with its sources in the header.

## Click, examine, expand

Use the existing door/stage grammar: a blue Caveat question opens a right-page view, with Back and
Escape.

1. **Index → the long view.** Clicking the index opens the full rent series from 1959 (×18.8 by
   2026) with each July's increase as columns beneath it. Before showing prices next to it, find a CBS
   consumer-price series that reaches back to 1959 and joins ours cleanly; until then, show rents alone
   and say they are not adjusted for prices. Data: `rentIndex` in `public/data/v8.json` (main checkout).
2. **Pinning a year.** Clicking a year pins its tooltip (rents and prices since 1996, plus that July's
   increase and that year's inflation). Clicking it again unpins it.
3. **Income share.** Clicking a bar makes it "your household": its bar stays lit while the
   others dim, and the story's matching phrase stays lit. An "income fifths" toggle could add
   the five income groups for all renters, using CBS 85949 Woonquote by income quintile (already in
   `data/raw/cbs-85949NED-housing-burden.json`; check the codes before showing anything).
4. **Kind-of-rent lines.** Clicking a year opens a small note on what set that July's rise: the
   government's maximum for regulated rents, the 2021 freeze, the 2023 social-rent pause, and from
   2024 the CPI + 1% cap on free-sector rises. Write these only from Rijksoverheid texts, and leave
   a year out where no source is found. Mid-tier rent gets its own row once CBS 83163 publishes it
   (A053178 is still empty).
5. **Reactions.** Turn the quarters into a scrubber across the 2021–2026 Pararius quarters already
   collected (`research/reactions-per-listing.md`). Show the 2024 law line, and keep Pararius's
   caveat attached, not hidden.
6. **Phrase links.** Clicking a linked phrase (not just hovering) pins its highlight until Escape,
   so the user can read the figure while the text stays lit.

## Craft to check in the next run

- The index chart's end labels and year labels at small zoom.
- Tooltip placement near page edges on the left page (white figures on the sky).
- Keyboard: Tab through the figures' items, with tooltips on focus.
- Reduced motion: none of this animates, so keep it that way.
