/**
 * The one interaction: a hovered phrase broadcasts its keys; every chart that has marks with
 * those keys lights them and fades the rest. `null` clears.
 */
type Listener = (keys: string[] | null) => void

const listeners = new Set<Listener>()

export const focus = {
  set(keys: string[] | null) {
    for (const l of listeners) l(keys)
  },
  on(l: Listener) {
    listeners.add(l)
  },
}
