/**
 * Lets every film play on its own in browsers that only allow a film to start from a click or a key
 * (Safari in Low Power Mode or set to "Never Auto-Play", Firefox or Edge set to block media).
 *
 * The magazine starts its films when their pages come into view, a moment after any press, and such
 * a browser refuses that. But once a film has been started inside a press, it may play from then on.
 * So at every press, each film on the page not yet started that way is started and stopped at once,
 * inside the press. The pages already ask for their films again on every frame, so a refused film
 * plays as soon as it is free. Every film element is in the document (they decode only there).
 */
const freed = new WeakSet<HTMLVideoElement>()

function free() {
  for (const v of document.querySelectorAll('video')) {
    // the eye-tracking camera is no film
    if (freed.has(v) || v.srcObject) continue
    freed.add(v)
    // a film already playing is free
    if (!v.paused) continue
    const p = v.play()
    v.pause()
    void p?.catch(() => {})
  }
}

for (const kind of ['pointerdown', 'pointerup', 'click', 'keydown', 'touchend']) {
  window.addEventListener(kind, free, { capture: true, passive: true })
}
