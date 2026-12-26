import type { ReadingLocation } from '../model';
import { sameReadingLocation } from '../model';
import type { ReaderEngine, ReaderOptions, ReaderPages } from './engine';
import { readerLoad } from './load';
import { physicalPages } from './physical-pages';
import { createRenderer } from './physical/renderer';
import type { PhysicalState } from './physical/model';
/** Translate physical faces to Coast locations; sessions and saves stay with Reader. */
export async function physicalReader(options: ReaderOptions): Promise<ReaderEngine> {
  const owner = new AbortController();
  const signal = AbortSignal.any([options.signal, owner.signal]);
  const pages = await physicalPages({ ...options, signal });
  const { text } = pages, { room } = options;
  /** One page at a time of a book that has them side by side. */
  const single = Boolean(options.single && !text);
  options.progress?.({ phase: 'prepare' });
  let renderer: Awaited<ReturnType<typeof createRenderer>> | undefined;
  let state: PhysicalState | undefined;
  let ready = false;
  let fault: unknown;
  let muted = 0;
  let revision = 0;
  let external = 0;
  let navigation = Promise.resolve();
  let lastLocation = options.location;
  /** Which page is on, and where the book lay when someone was brought there. Until they turn a page, that is where they are. */
  let page = 1;
  let kept = '';
  let marked: number[] = [];
  let closed = false;
  let leaving: Promise<void> | undefined;
  const cache = new Map<number, Promise<HTMLCanvasElement>>();
  const waiters = new Set<{
    resolve(): void;
    reject(cause: unknown): void;
  }>();
  function settle() {
    for (const waiter of waiters) {
      if (signal.aborted || fault)
        waiter.reject(signal.aborted ? signal.reason : fault);
      else if (!state?.busy)
        waiter.resolve();
      else
        continue;
      waiters.delete(waiter);
    }
  }
  function idle(): Promise<void> {
    signal.throwIfAborted();
    if (fault)
      return Promise.reject(fault);
    if (!state?.busy)
      return Promise.resolve();
    return new Promise((resolve, reject) => waiters.add({ resolve, reject }));
  }
  const spot = () => state ? `${state.opened}:${state.index}:${state.focusedPage}:${state.backCover}` : '';
  const face = (at: PhysicalState) => at.opened ? at.index + (at.focusedPage === 1 ? 1 : 0) : at.backCover ? pages.count - 1 : 0;
  function say() {
    if (state) options.now?.({ page, opened: state.opened, busy: state.busy || !ready });
  }
  function changed(next: PhysicalState) {
    const previous = state;
    state = next;
    settle();
    if (ready && !muted && spot() !== kept && (next.opened || !text)) {
      // The one that is on is the first of the two that lie open.
      page = pages.number(face(next));
    }
    say();
    if ((text || room) && spot() === kept)
      return;
    if (!ready || next.busy || muted || external || options.controlled?.() === false)
      return;
    // The entrance shows a closed cover without replacing a saved interior bookmark.
    if (!next.opened && !next.readingCover && !previous?.opened && previous?.backCover === next.backCover)
      return;
    kept = '';
    const location = pages.location(face(next));
    if (!location || sameReadingLocation(lastLocation, location))
      return;
    lastLocation = location;
    options.changed(location);
  }
  function failed(cause: unknown) {
    if (signal.aborted)
      return;
    fault = cause;
    settle();
    if (ready)
      options.failed?.(cause);
  }
  function destroy() {
    if (closed)
      return;
    closed = true;
    owner.abort();
    revision++;
    renderer?.dispose();
    cache.clear();
    signal.removeEventListener('abort', destroy);
    settle();
    void Promise.resolve(pages.close()).catch(() => {
    });
  }
  signal.addEventListener('abort', destroy, { once: true });
  try {
    signal.throwIfAborted();
    const pending = createRenderer(options.host, {
      count: pages.count,
      modelKind: options.kind === 'book' ? 'book' : 'comic',
      title: options.host.getAttribute('aria-label') ?? undefined,
      entrance: true,
      room,
      single: Boolean(options.single && text),
      close: single,
      ...(text && { tone: text.tone, thickness: 3.4 }), // by hand: as thick as a novel
      onTap: tap => {
        if (options.controlled?.() !== false && text) {
          const to = text.link(tap.page, tap.u, tap.v);
          if (to) {
            void follow(to);
            return true;
          }
        }
        if (!single || !state?.focused)
          return false;
        // by hand: the first third of the page goes back, as in every other reader on a phone
        void turn(tap.x < .33 ? -1 : 1);
        return true;
      },
      controlled: options.controlled,
      onDismiss: () => {
        if (!signal.aborted)
          options.dismiss?.();
      },
      getPage(index) {
        // These are drawn in no time, and another way another time.
        if (text)
          return pages.page(index, signal);
        let page = cache.get(index);
        if (page)
          cache.delete(index);
        else {
          page = pages.page(index, signal);
          void page.catch(() => {
            if (cache.get(index) === page)
              cache.delete(index);
          });
        }
        cache.set(index, page);
        while (cache.size > 8)
          cache.delete(cache.keys().next().value!);
        return page;
      },
      onState: changed,
      onError: failed,
    }).then(value => {
      if (signal.aborted)
        value.dispose();
      else
        renderer = value;
      return value;
    });
    await readerLoad(pending, signal);
    signal.throwIfAborted();
    options.progress?.({ phase: 'render' });
    if (room) {
      renderer!.setRoom(room);
      // by hand: it lies a little less steep than without anything over it
      renderer!.setTilt(3);
      renderer!.setClosedTilt(8);
    }
    if (text)
      renderer!.setCurl(1.1);
    else
      renderer!.setLight(.5);
    await Promise.all([renderer!.enter(text ? 2 : pages.pageFor(options.location), options.from), text?.ready]);
    await idle();
    const start = pages.pageFor(options.location);
    if (text)
      await renderer!.relay(pages.count, start, text.tone);
    signal.throwIfAborted();
    page = pages.number(start - 1);
    // A book with something round it opens by itself where someone was. One that starts with its cover shows that first.
    if (room && (text || start > 1))
      await renderer!.open(start, { reading: Boolean(options.single) });
    await idle();
    kept = spot();
    ready = true;
    say();
    // A following viewer must display the room's location, rather than wait for
    // a cover gesture they cannot make. Local entry remains closed and focused.
    if (!room && options.controlled?.() === false && options.location)
      await go(options.location);
    return {
      previous: () => turn(-1),
      next: () => turn(1),
      canTurn: direction => !leaving && !external && !fault && options.controlled?.() !== false && (!state?.busy || !!state.canCascade && state.cascadeDirection === (direction === 'next' ? 1 : -1)),
      setRoom: next => renderer!.setRoom(next),
      pages: count(),
      leave(to) {
        if (!leaving) {
          muted++;
          revision++;
          leaving = (async () => {
            // Closing during a pending turn/load must still cancel immediately.
            if (state?.busy || external || fault || document.hidden)
              return;
            await navigation.catch(() => { });
            await idle();
            signal.throwIfAborted();
            await renderer!.leave(to);
          })().finally(() => { muted--; });
        }
        return leaving;
      },
      go,
      destroy,
    };
  }
  catch (cause) {
    destroy();
    throw cause;
  }
  async function turn(direction: number) {
    signal.throwIfAborted();
    if (leaving || external || options.controlled?.() === false)
      return;
    if (!state?.busy) fault = undefined;
    await renderer!.turn(direction);
    await idle();
  }
  function go(location: ReadingLocation): Promise<void> {
    if (leaving)
      return Promise.resolve();
    const at = ++revision;
    external++;
    const pending = navigation.catch(() => {
    }).then(async () => {
      if (at !== revision)
        return;
      fault = undefined;
      await idle();
      if (at !== revision)
        return;
      muted++;
      try {
        await show(pages.pageFor(location));
        if (at === revision)
          lastLocation = location;
      }
      finally {
        muted--;
      }
    });
    navigation = pending;
    return pending.finally(() => {
      external--;
    });
  }
  /** With something round it, the leaves between are seen going by. */
  async function show(to: number) {
    if (room && to > 1 && to < pages.count)
      await renderer!.flipTo(to);
    else
      await renderer!.showPage(to);
    await idle();
    page = pages.number(to - 1);
    kept = spot();
    say();
  }
  /** What someone chose here counts as a page they turned to. */
  async function follow(location: ReadingLocation) {
    if (options.controlled?.() === false)
      return;
    const number = pages.number(pages.pageFor(location) - 1);
    page = number;
    say();
    await go(location);
    if (sameReadingLocation(lastLocation, location) && !signal.aborted)
      options.changed(location);
  }
  /** Redraws faces where they are in sight, and forgets the others. */
  async function redraw(faces: number[]) {
    for (const one of faces)
      renderer!.forget(one);
    if (state && faces.some(one => one >= state!.index && one <= state!.index + 1))
      await relay();
  }
  async function relay() {
    muted++;
    try {
      const at = pages.pageFor(lastLocation);
      await renderer!.relay(pages.count, at, text!.tone);
      await idle();
      page = pages.number(at - 1);
      kept = spot();
    }
    finally {
      muted--;
    }
    say();
  }
  /** One after the other, with whatever else moves the book. */
  function queue(work: () => Promise<void>): Promise<void> {
    const pending = navigation.catch(() => {
    }).then(async () => {
      if (signal.aborted || leaving)
        return;
      await idle();
      await work();
    });
    navigation = pending;
    return pending;
  }
  function count(): ReaderPages {
    let wanted: Parameters<NonNullable<typeof text>['set']>[0] | undefined;
    let small = Promise.resolve();
    return {
      get total() {
        return pages.total;
      },
      get chapters() {
        return pages.chapters;
      },
      go(number) {
        const location = pages.location(pages.face(number));
        if (location)
          void follow(location).catch(failed);
      },
      async still(number, wide, stop) {
        if (pages.still)
          return pages.still(number, wide);
        // Pages out of a file are taken one at a time, and only the ones still wanted.
        const mine = small.then(async () => {
          stop.throwIfAborted();
          return less(await pages.page(pages.face(number), AbortSignal.any([signal, stop])), wide);
        });
        small = mine.then(() => {
        }, () => {
        });
        return mine;
      },
      cover: async wide => less(await pages.page(0, signal), wide),
      text: text && {
        find: text.find,
        show(found) {
          const old = marked;
          marked = found ? text.mark(found).slice(-1) : (text.mark(), []);
          if (!found) {
            void queue(() => redraw(old)).catch(failed);
            return;
          }
          const now = marked, location = text.at(found);
          void queue(async () => {
            for (const one of [...old, ...now])
              renderer!.forget(one);
            const inSight = state?.opened && now.some(one => one >= state!.index && one <= state!.index + 1);
            lastLocation = inSight ? location : lastLocation;
            if (inSight)
              await relay();
          }).then(() => follow(location)).catch(failed);
        },
        async set(look) {
          wanted = look;
          await queue(async () => {
            if (wanted !== look)
              return;
            await text.set(look);
            await relay();
          });
        },
      },
    };
  }
}
function less(from: HTMLCanvasElement, wide: number) {
  const canvas = document.createElement('canvas');
  canvas.width = wide;
  canvas.height = Math.round(wide * from.height / from.width);
  canvas.getContext('2d')!.drawImage(from, 0, 0, canvas.width, canvas.height);
  return canvas;
}
