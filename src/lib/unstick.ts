/**
 * Safety net for a known dialog problem: when an open pop-up disappears without closing first, the
 * page keeps `pointer-events: none` on <body> and every button and the keyboard stop working
 * ("alles loopt vast"). When nothing is open any more, give the page back.
 */
export function isStuck(bodyPointerEvents: string, openLayers: number): boolean {
  return bodyPointerEvents === "none" && openLayers === 0;
}

const OPEN_LAYERS =
  '[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"], [data-radix-popper-content-wrapper], [role="menu"][data-state="open"]';

/** Watch <body> and free it whenever it is locked without any open pop-up. Returns a stop function. */
export function watchStuckBody(doc: Document = document): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const freeNow = () => {
    const body = doc.body;
    if (isStuck(body.style.pointerEvents, doc.querySelectorAll(OPEN_LAYERS).length)) {
      body.style.pointerEvents = "";
    }
  };
  const check = () => {
    clearTimeout(timer);
    // Wait for closing animations to end before deciding.
    timer = setTimeout(freeNow, 400);
  };
  // A tap on a locked page lands on <html>: free it at once, so the next tap works.
  doc.addEventListener("pointerdown", freeNow, true);
  doc.addEventListener("touchstart", freeNow, { capture: true, passive: true });
  const mo = new MutationObserver(check);
  mo.observe(doc.body, { attributes: true, attributeFilter: ["style"], childList: true });
  check();
  return () => {
    clearTimeout(timer);
    mo.disconnect();
    doc.removeEventListener("pointerdown", freeNow, true);
    doc.removeEventListener("touchstart", freeNow, true);
  };
}
