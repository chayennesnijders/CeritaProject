/**
 * Opening a chat: go to the newest message and try again a few times while photos and stickers get
 * their height, but stop the moment the member touches, scrolls or taps themselves. Before, the chat
 * kept pulling people back down for over a second (testers: "het gaat steeds naar onder").
 * Plain timers only: an earlier version with a ResizeObserver may have hung the iPhone app.
 */
export const PIN_TIMES = [150, 500, 1200] as const;

export function pinToBottom(box: HTMLElement | null): () => void {
  const target: HTMLElement | Window = box ?? window;
  const scroll = () => {
    if (box) box.scrollTop = box.scrollHeight;
    else window.scrollTo({ top: document.documentElement.scrollHeight });
  };
  const timers: ReturnType<typeof setTimeout>[] = [];
  let done = false;
  const stop = () => {
    if (done) return;
    done = true;
    for (const t of timers) clearTimeout(t);
    for (const e of USER_EVENTS) target.removeEventListener(e, stop);
  };
  scroll();
  for (const e of USER_EVENTS) target.addEventListener(e, stop, { passive: true });
  for (const ms of PIN_TIMES) timers.push(setTimeout(scroll, ms));
  timers.push(setTimeout(stop, 1250));
  return stop;
}

/** Things only a person does: any of these means "leave my scroll position alone". */
export const USER_EVENTS = ["wheel", "touchstart", "pointerdown", "keydown"] as const;
