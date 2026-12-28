/**
 * Opening a chat: go to the newest message and stay there while photos and stickers get their
 * height, but stop the moment the member touches, scrolls or taps themselves. Before, the chat
 * kept pulling people back down for over a second (testers: "het gaat steeds naar onder").
 */
export const PIN_MS = 1500;

export function pinToBottom(box: HTMLElement | null, ms = PIN_MS): () => void {
  const target: HTMLElement | Window = box ?? window;
  const scroll = () => {
    if (box) box.scrollTop = box.scrollHeight;
    else window.scrollTo({ top: document.documentElement.scrollHeight });
  };
  let done = false;
  const observed = box ?? document.body;
  const ro =
    typeof ResizeObserver !== "undefined"
      ? new ResizeObserver(() => {
          if (!done) scroll();
        })
      : null;
  const stop = () => {
    if (done) return;
    done = true;
    ro?.disconnect();
    for (const e of USER_EVENTS) target.removeEventListener(e, stop);
    clearTimeout(timer);
  };
  scroll();
  for (const child of Array.from(observed.children)) ro?.observe(child);
  for (const e of USER_EVENTS) target.addEventListener(e, stop, { passive: true });
  const timer = setTimeout(stop, ms);
  return stop;
}

/** Things only a person does: any of these means "leave my scroll position alone". */
export const USER_EVENTS = ["wheel", "touchstart", "pointerdown", "keydown"] as const;
