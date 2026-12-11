export type CardOrigin = {
  bounds: DOMRect;
  width: number;
  height: number;
  scrolls: {node: HTMLElement; top: number; left: number; anchor: string}[];
};

/** Capture before native modal autofocus can scroll a containing detail or shelf. */
export function captureCardOrigin(card: HTMLElement | undefined): CardOrigin | undefined {
  if (!card) return;
  const scrolls: CardOrigin['scrolls'] = [];
  for (let node = card.parentElement; node; node = node.parentElement) {
    if (node.scrollHeight > node.clientHeight || node.scrollWidth > node.clientWidth)
      scrolls.push({node, top: node.scrollTop, left: node.scrollLeft, anchor: node.style.overflowAnchor});
  }
  return {bounds: card.getBoundingClientRect(), width: card.offsetWidth, height: card.offsetHeight, scrolls};
}

type CardPromotion = {card: HTMLElement | undefined; origin?: CardOrigin; open: boolean; onclosed: () => void};

/** Move the actual card, retaining its shelf slot and isolating nested scroll handlers. */
export function promoteCard(slot: HTMLElement, options: CardPromotion) {
  let current = options;
  let card: HTMLElement | undefined, anchor: Comment | undefined, placeholder: HTMLElement | undefined;
  let phase: 'idle' | 'opening' | 'open' | 'closing' = 'idle';
  let animation: Animation | undefined, textResize: ResizeObserver | undefined;
  let scrolls: CardOrigin['scrolls'] = [];
  let frame = 0, revision = 0;
  const modal = slot.closest('dialog')!;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const timing = {duration: 360, easing: 'cubic-bezier(.22,1,.36,1)'};
  function isolateScroll(event: Event) {
    // Modal inertness blocks clicks/focus, but wheel events still bubble to the
    // containing detail sheet's manual scroll handoff.
    event.stopPropagation();
    if (event instanceof WheelEvent && event.ctrlKey) return;
    if (!card?.contains(event.target as Node) || card.scrollHeight <= card.clientHeight || phase !== 'open')
      event.preventDefault();
  }
  function listen(active: boolean) {
    for (const name of ['wheel', 'touchmove']) {
      if (active) modal.addEventListener(name, isolateScroll, {passive: false});
      else modal.removeEventListener(name, isolateScroll);
    }
  }
  function preserveScroll() {
    for (const saved of scrolls) {saved.node.scrollTop = saved.top; saved.node.scrollLeft = saved.left;}
  }
  function stopText() {
    textResize?.disconnect(); textResize = undefined;
    card?.style.removeProperty('--card-visible-lines');
  }
  function watchText() {
    const copy = card?.querySelector<HTMLElement>('[data-expansion-copy]');
    if (!copy) return;
    const line = parseFloat(getComputedStyle(copy).lineHeight);
    let previous = 0;
    const measure = () => {
      if (line <= 0) return;
      const lines = Math.max(1, Math.floor((copy.clientHeight + .1) / line));
      if (lines !== previous) {previous = lines; card?.style.setProperty('--card-visible-lines', String(lines));}
    };
    textResize = new ResizeObserver(measure); textResize.observe(copy); measure();
  }
  function cancel() {
    revision++;
    if (frame) cancelAnimationFrame(frame);
    frame = 0; animation?.cancel(); animation = undefined; stopText();
  }
  function restore() {
    stopText(); listen(false);
    if (!card) return;
    card.classList.remove('promoted-card', 'card-moving'); card.scrollTop = 0;
    for (const name of ['width', 'height', '--expanded-card-min-height']) card.style.removeProperty(name);
    if (anchor?.parentNode) anchor.parentNode.insertBefore(card, anchor);
    anchor?.remove(); placeholder?.remove(); anchor = undefined; placeholder = undefined;
    preserveScroll();
    for (const saved of scrolls) saved.node.style.overflowAnchor = saved.anchor;
    scrolls = []; card = undefined; phase = 'idle'; slot.style.removeProperty('height');
  }
  function animate(from: DOMRect, to: DOMRect, base: DOMRect, finish: () => void) {
    if (!card) return;
    const version = revision;
    if (reduced) {finish(); return;}
    animation = card.animate([
      {width: `${from.width}px`, height: `${from.height}px`, transform: `translate(${from.left - base.left}px,${from.top - base.top}px)`},
      {width: `${to.width}px`, height: `${to.height}px`, transform: `translate(${to.left - base.left}px,${to.top - base.top}px)`},
    ], {...timing, fill: 'forwards'});
    watchText();
    void animation.finished.then(() => {
      if (version !== revision) return;
      animation?.cancel(); animation = undefined; stopText(); finish();
    }).catch(() => {});
  }
  function close() {
    if (!card) {current.onclosed(); return;}
    if (phase === 'closing') return;
    const from = card.getBoundingClientRect(); cancel(); phase = 'closing';
    card.style.height = `${from.height}px`; card.classList.add('card-moving');
    const base = card.getBoundingClientRect(), to = placeholder?.getBoundingClientRect();
    const finish = () => {restore(); current.onclosed();};
    if (!to) finish(); else animate(from, to, base, finish);
  }
  function update(next: CardPromotion) {
    current = next;
    if (!next.open || !next.card) {close(); return;}
    if (card === next.card && phase !== 'closing') return;
    const returning = card === next.card ? card.getBoundingClientRect() : undefined;
    const origin = next.origin ?? captureCardOrigin(next.card)!;
    cancel();
    if (!returning) {
      restore(); card = next.card; scrolls = origin.scrolls;
      for (const saved of scrolls) saved.node.style.overflowAnchor = 'none';
      anchor = document.createComment('card shelf position'); placeholder = document.createElement('div');
      placeholder.setAttribute('aria-hidden', 'true'); placeholder.className = 'card-expansion-placeholder';
      placeholder.style.inlineSize = `${origin.width}px`; placeholder.style.blockSize = `${origin.height}px`;
      placeholder.style.pointerEvents = 'none';
      card.style.setProperty('--expanded-card-min-height', `${origin.height}px`);
      card.before(anchor, placeholder); slot.append(card); listen(true);
    }
    if (!card) return;
    phase = 'opening'; card.style.removeProperty('height'); card.classList.add('promoted-card', 'card-moving'); preserveScroll();
    frame = requestAnimationFrame(() => {
      frame = 0; if (!card) return;
      preserveScroll(); const to = card.getBoundingClientRect(); slot.style.height = `${to.height}px`;
      animate(returning ?? origin.bounds, to, to, () => {phase = 'open'; card?.classList.remove('card-moving');});
    });
  }
  update(options);
  return {update, destroy() {cancel(); restore();}};
}
