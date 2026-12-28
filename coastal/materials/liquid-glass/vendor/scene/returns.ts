/** Coast: how long after it went wrong glass is started again. Each time in a row takes twice as long, up to the last. */
const FIRST_MS = 500;
const LAST_MS = 60000;
/** Coast: how often a browser that gives no graphics card is asked again. Chrome gives one after two minutes. One that gives none for longer may never. */
const ASK_MS = 5000;
const ASKS = 36;
/** Coast: glass that was there for this long is well again, so the next time starts from the beginning. */
const WELL_MS = 30000;

/** Whether the browser gives this page a graphics card at all now. */
export function glassPossible(): boolean {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (!gl) return false;
    const lost = gl.isContextLost();
    // It counts as one of the few a page may have until it is let go of.
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return !lost;
  } catch {
    return false;
  }
}

/**
 * Coast: starts glass again after it stopped. Not all at once: something that goes wrong every time would otherwise come
 * and go all day. Nothing is started while nobody looks at the page, and as soon as somebody does it is tried.
 */
export function createReturns({ possible, start }: { possible(): boolean; start(): void }) {
  let tries = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let since = -Infinity;
  let waits = false;
  let asks = 0;
  let over = false;
  const go = () => {
    timer = undefined;
    if (document.hidden) return;
    if (!possible()) {
      timer = setTimeout(go, (asks += 1) < ASKS ? ASK_MS : LAST_MS);
      return;
    }
    waits = false;
    asks = 0;
    since = Infinity;
    start();
  };
  const seen = () => {
    if (waits && !document.hidden && timer === undefined) go();
  };
  document.addEventListener("visibilitychange", seen);
  return {
    failed() {
      if (over) return;
      if (performance.now() - since > WELL_MS) tries = 0;
      waits = true;
      since = Infinity;
      clearTimeout(timer);
      timer = setTimeout(go, Math.min(LAST_MS, FIRST_MS * 2 ** tries));
      tries += 1;
    },
    /** A picture was shown. */
    shown() {
      if (since === Infinity) since = performance.now();
    },
    stop() {
      over = true;
      clearTimeout(timer);
      waits = false;
      document.removeEventListener("visibilitychange", seen);
    },
  };
}
