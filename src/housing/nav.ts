// Pages ask to turn the magazine to another page here (main.ts does the turn), so they don't
// need to know about the scene.

let turner: ((page: number) => void) | null = null

/** Turns the magazine to `page` (0-based, as in buildHousingIssue). */
export function goToPage(page: number) {
  turner?.(page)
}

/** main.ts: what goToPage() does. */
export function onGoToPage(f: (page: number) => void) {
  turner = f
}
