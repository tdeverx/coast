/**
 * Review tool, only for catching the round buttons that sometimes come out squished. It changes nothing: it looks at their sizes ten times a
 * second and writes down what is off and what happened just before. What the glass really drew is only read when someone copies the notes,
 * because that has the page wait for the graphics card.
 */
const EVERY = 100, OFF = 0.5, KEEPS = 40, BEFORE = 6;
/** Glass gives under a hand and in a bounce, and is not off then. This many looks in a row is longer than that. */
const LASTS = { box: 5, picture: 2 };

type Kind = keyof typeof LASTS;
type Size = [number, number];
type Round = { glass: HTMLElement; canvas: HTMLCanvasElement; box: DOMRectReadOnly };
type Note = { at: number; name: string; kind: Kind; box: Size; drawn: Size; lasted: number; before: string[] };

const round = (value: number) => Math.round(value * 100) / 100;
const apart = ([width, height]: Size) => Math.abs(width - height);
const clock = (at: number) => `${Math.floor(at / 60000)}:${(Math.floor(at / 100) / 10 % 60).toFixed(1).padStart(4, '0')}`;
const nameOf = (glass: Element) => (glass.getAttribute('aria-label') ?? glass.querySelector('[aria-label]')?.getAttribute('aria-label') ?? glass.textContent?.trim() ?? '').slice(0, 40) || 'no name';
const said = (size: Size) => size.map(round).join(' x ');

class Squish {
  notes = $state.raw<Note[]>([]);
  copied = $state(false);
  #before: { at: number; what: string }[] = [];
  #off = new WeakMap<Element, Partial<Record<Kind, { looks: number; note?: Note }>>>();

  /** Every round button with glass of its own that is in sight. The browser tells their boxes with its next picture: asking for them could have it lay out the page once more. */
  #glass = () => new Promise<Round[]>((found) => {
    const all = [...document.getElementsByClassName('coastal-surface')].filter((glass) => glass.getAttribute('data-shape') === 'circle' && glass.firstElementChild instanceof HTMLCanvasElement);
    if (!all.length) return found([]);
    const watcher = new IntersectionObserver((seen) => {
      watcher.disconnect();
      found(seen.flatMap(({ target, isIntersecting, boundingClientRect: box }) => target instanceof HTMLElement && target.firstElementChild instanceof HTMLCanvasElement && isIntersecting && box.width ? [{ glass: target, canvas: target.firstElementChild, box }] : []));
    });
    for (const glass of all) watcher.observe(glass);
  });

  #look = async () => {
    for (const { glass, canvas, box } of await this.#glass()) {
      const its = this.#off.get(glass) ?? {}, size: Size = [box.width, box.height];
      // How much wider or higher the picture is shown than it was drawn, for the button in it.
      const wide = parseFloat(canvas.style.width) * devicePixelRatio / canvas.width, high = parseFloat(canvas.style.height) * devicePixelRatio / canvas.height;
      // An emptied canvas has nothing in it to be off.
      const shown: Size = canvas.width > 1 && wide && high ? [box.width * wide, box.height * high] : size;
      const found: Record<Kind, [boolean, Size]> = { box: [apart(size) > OFF, size], picture: [apart(shown) > OFF && apart(size) <= OFF, shown] };
      for (const kind of ['box', 'picture'] as const) {
        const [off, drawn] = found[kind];
        if (!off) { delete its[kind]; continue; }
        const so = (its[kind] ??= { looks: 0 });
        so.looks += 1;
        if (so.note) so.note.lasted = so.looks * EVERY;
        else if (so.looks >= LASTS[kind]) {
          const at = performance.now();
          so.note = { at, name: nameOf(glass), kind, box: size, drawn, lasted: so.looks * EVERY, before: this.#before.map((one) => `${round((at - one.at) / 1000)} s before: ${one.what}`) };
          this.notes = [...this.notes, so.note].slice(-KEEPS);
        }
      }
      this.#off.set(glass, its);
    }
  };

  #saw = (event: Event) => {
    const target = event.target instanceof Element ? event.target.closest('button, a, [role="button"]') : null;
    const what = event.type === 'click' ? `pressed ${target ? nameOf(target) : 'the page'}` : event.type === 'pointerover' ? target && `pointed at ${nameOf(target)}` : { scroll: 'scrolled', resize: 'resized', visibilitychange: document.hidden ? 'left the page' : 'came back' }[event.type];
    const last = this.#before.at(-1);
    if (!what) return;
    if (last?.what === what) last.at = event.timeStamp;
    else this.#before = [...this.#before, { at: event.timeStamp, what }].slice(-BEFORE);
  };

  watch() {
    const heard = ['click', 'pointerover', 'scroll', 'resize', 'visibilitychange'];
    for (const name of heard) window.addEventListener(name, this.#saw, { capture: true, passive: true });
    const timer = setInterval(() => { if (!document.hidden) void this.#look(); }, EVERY);
    return () => {
      clearInterval(timer);
      for (const name of heard) window.removeEventListener(name, this.#saw, { capture: true });
    };
  }

  /** How wide and high the glass in a picture really is, in px on the screen. */
  #drawn(glass: HTMLElement, canvas: HTMLCanvasElement) {
    if (canvas.width <= 1) return 'nothing drawn';
    const copy = document.createElement('canvas'), ink = copy.getContext('2d', { willReadFrequently: true });
    copy.width = canvas.width; copy.height = canvas.height;
    if (!ink) return 'not read';
    ink.drawImage(canvas, 0, 0);
    const { data } = ink.getImageData(0, 0, copy.width, copy.height);
    const wide = parseFloat(canvas.style.width) / canvas.width, high = parseFloat(canvas.style.height) / canvas.height;
    /** How far all reaches that covers more than this, from 0 to 255. */
    const reach = (least: number) => {
      let left = copy.width, right = -1, top = copy.height, bottom = -1;
      for (let y = 0; y < copy.height; y += 1) for (let x = 0; x < copy.width; x += 1) if (data[(y * copy.width + x) * 4 + 3] > least) {
        left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
      }
      return said([(right - left + 1) * wide, (bottom - top + 1) * high]);
    };
    // The thin dark line just outside the glass never covers a whole px. The glass does.
    return `glass ${reach(200)}, with its dark line ${reach(127)}`;
  }

  /** What is off, and how every round button in sight is drawn right now. */
  async read() {
    const now = (await this.#glass()).map(({ glass, canvas, box }) => `${nameOf(glass)}: box ${said([box.width, box.height])}, ${this.#drawn(glass, canvas)}, picture ${canvas.width} x ${canvas.height} shown ${canvas.style.width} x ${canvas.style.height}`);
    const notes = this.notes.map((note) => `${clock(note.at)} ${note.name}: ${note.kind === 'box' ? 'the button itself' : 'its picture'} was ${said(note.drawn)}, box ${said(note.box)}, for ${note.lasted / 1000} s\n  ${note.before.join('\n  ')}`);
    return [`Squish notes at ${clock(performance.now())}, window ${innerWidth} x ${innerHeight} at ${devicePixelRatio}x`, '', 'Right now', ...now, '', `Off since the page opened: ${notes.length || 'none'}`, ...notes].join('\n');
  }

  async copy() {
    try { await navigator.clipboard.writeText(await this.read()); } catch { return; }
    this.copied = true;
    setTimeout(() => (this.copied = false), 2000);
  }
}
export const squish = new Squish();
