// The 1974 newspaper takes the magazine's place (main.ts does the swap); pages ask for it here,
// so they don't need to know about the scene.

let opener: (() => void) | null = null

/** Swaps the magazine for the newspaper. */
export function openNewspaper() {
  opener?.()
}

/** main.ts: what openNewspaper() does. */
export function onOpenNewspaper(f: () => void) {
  opener = f
}
