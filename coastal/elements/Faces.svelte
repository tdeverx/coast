<!--
  Everyone as a small stack of faces, the one in use on top. Opened, the same faces go to a dial you can turn:
  drag it, flick it, use the arrow keys or press a face. Closed again, they land back in the stack.
  Or they go somewhere else: `fan` puts everyone next to each other, `wheel` below each other with their names, and on `drift` they float and push each other about.
  It fills what it is in, and leaves room for nothing else: the stack stands in the top left corner, what it opens to one control lower.
-->
<script module lang="ts">
  export type Person = {
    id: string;
    name: string;
    face: string;
    /** A few words under the name, like who this is in the home. */
    line?: string;
    /** Asks for a PIN first. */
    lock?: boolean;
  };
</script>
<script lang="ts">
  import { untrack } from 'svelte';
  import { useAnswer } from '../materials/answer.svelte';
  import { drift, type Floater } from '../materials/drift';
  import { handSpeed } from '../materials/hand';
  import { useLink } from '../materials/linked.svelte';
  import { pointed } from '../materials/pointed';
  import { resized } from '../materials/resized';
  import { useSpring } from '../materials/spring';
  import { useTurning } from '../materials/turning.svelte';
  import Icon from './Icon.svelte';
  import Media from './Media.svelte';
  import Text from './Text.svelte';
  let { people, value, as = 'dial', open = false, near = false, whole = false, front = $bindable(value), asks, label, away: gone = false, top = $bindable(), high = $bindable(0), onopen, onpick }: {
    people: Person[];
    /** The id of the one in use. */
    value: string;
    /** Where the stack opens to. A dial and a wheel are turned until the right one is in the middle, on the others every face is there to press. */
    as?: 'dial' | 'fan' | 'wheel' | 'drift';
    open?: boolean;
    /** Lets the stack spread a little, when what opens it is under the pointer. */
    near?: boolean;
    /** For a screen of its own: larger, and no stack to go back to. A dial has two on either side then. Keep it `open`. */
    whole?: boolean;
    /** The id of the one in the middle of the dial or the wheel. On `drift` of the one who is largest. */
    front?: string;
    /** The id of the one who has to say something first, like a PIN. On a `fan` that one goes to the middle and the others leave. */
    asks?: string;
    /** What a screen reader calls the dial. */
    label: string;
    /** The one in use is somewhere else for now. Its place is kept. */
    away?: boolean;
    /** The face of the one in use, for what has to start or end where it is. */
    top?: HTMLElement;
    /** How high it is what it opens to, in px, for what stands under it. */
    high?: number;
    /** The stack was pressed. */
    onopen: () => void;
    /** A face on the dial was pressed. */
    onpick: (id: string) => void;
  } = $props();

  // Who is in use changes, and the face with it.
  $effect(() => { void people; top = dial?.querySelector<HTMLElement>(`[data-id="${CSS.escape(value)}"]`) ?? undefined; });

  const count = $derived(people.length), round = $derived(count > 4);
  const place = (id: string) => Math.max(0, people.findIndex((person) => person.id === id));
  // On top is last on the page, so nothing has to be stacked by hand.
  const rest = $derived(people.filter((person) => person.id !== value));
  const drawn = $derived([...rest.toReversed(), ...people.filter((person) => person.id === value)]);
  const deep = (id: string) => (id === value ? 0 : 1 + rest.findIndex((person) => person.id === id));

  // On the dial each face is a button of its own. In the stack they are part of the one they stand on, which answers for them.
  const answers = $derived(new Map(people.map((person) => [person.id, useAnswer(() => open, () => false)])));

  let dial = $state<HTMLDivElement>();
  const link = useLink(), turns = $derived(as === 'dial' || as === 'wheel');
  const turning = useTurning({
    start: untrack(() => place(value)), count: () => count, round: () => round, on: () => open && turns, along: () => (as === 'wheel' ? 'y' : 'x'),
    // The dial shows three places next to each other. On the whole screen a place is as wide as the one in the middle.
    size: () => (as === 'wheel' ? 1.6 * control * scale : whole ? dial?.clientHeight ?? 1 : (dial?.clientWidth ?? 1) / 3),
    write: paint, lands: (at) => { front = people[at].id; },
  });
  const fold = useSpring('carry', untrack(() => Number(open)), paint);
  const spread = useSpring('carry', 0, paint);
  const calls = useSpring('push', 0, paint);

  /** One control and the two gaps in px, and how much larger it is on a screen of its own. */
  let control = $state(44), nest = $state(8), gap = $state(16), wide = $state(0);
  const scale = $derived(!whole ? 1 : as === 'wheel' ? 1.6 : 2);
  /** On a fan more than five go on in a second row. */
  const FAN = 5, across = $derived(Math.min(count, FAN)), rows = $derived(Math.ceil(count / FAN));
  /** Under a face, for its name. */
  const NAME = 20;
  const large = $derived(as === 'fan' ? Math.min(1.25 * control * scale, wide / across - nest) : 1.6 * control * scale);
  const field = $derived(as === 'dial' ? (whole ? 5 : 3) * control : as === 'fan' ? Math.max(rows * (large + NAME) + (rows - 1) * gap, 2 * control) : as === 'wheel' ? 7 * control * scale : (whole ? 9 : 6) * control);
  $effect(() => { high = field; dial?.style.setProperty('--field', `${field.toFixed(1)}px`); });
  const measure = (node: HTMLElement) => resized(() => { 
    const style = getComputedStyle(node), size = (name: string) => parseFloat(style.getPropertyValue(name));
    wide = node.clientWidth; control = size('--size-control') || control; nest = size('--space-nest') || nest; gap = size('--space-gap') || gap;
  }, node);

  type Pose = { x: number; y: number; size: number; seen: number };
  /** Where one is once it is open, from the middle of all of it, in px. A dial says that in its CSS. */
  function pose(id: string, i: number): Pose {
    if (as === 'wheel') {
      const at = turning.away(i), far = Math.min(Math.abs(at), 3), round = Math.max(-1.5, Math.min(1.5, at * 0.45));
      const x = Math.max(large / 2 - wide / 2, -1.25 * large) - (1 - Math.cos(round)) * control * scale;
      return { x, y: Math.sin(round) * 3.6 * control * scale, size: large * (1 - far * 0.2), seen: Math.min(1, Math.max(0, 2.75 - far) / 0.75) };
    }
    if (as === 'fan') {
      const row = Math.floor(i / FAN), inRow = Math.min(FAN, count - row * FAN), mine = asks === id || (!asks && last === id), share = Math.min(1, Math.max(0, calls.value));
      const x = (i - row * FAN - (inRow - 1) / 2) * (wide / across), y = row * (large + NAME + gap) + large / 2 - field / 2;
      return mine ? { x: x * (1 - share), y: y * (1 - share) + (large * 0.6 - field / 2) * share, size: large * (1 + 0.2 * share), seen: 1 } : { x, y, size: large, seen: 1 - share };
    }
    const one = floats.get(id);
    return { x: one?.x ?? 0, y: one?.y ?? 0, size: 2 * (one?.radius ?? 0), seen: 1 };
  }

  function paint() {
    if (!dial) return;
    const wide = whole ? 2.75 : 1.75;
    const out = Math.min(1, Math.max(0, fold.value));
    dial.style.setProperty('--open', fold.value.toFixed(4));
    dial.style.setProperty('--spread', spread.value.toFixed(4));
    for (const node of dial.children as Iterable<HTMLElement>) {
      const id = node.dataset.id!, i = place(id), at = turning.away(i), depth = deep(id);
      // Three show at a time, or five. The next one along is gone before it would stand outside what the dial is in.
      let inDial = Math.min(1, Math.max(0, wide - Math.abs(at)) / 0.75);
      if (as !== 'dial') {
        const { x, y, size, seen } = pose(id, i);
        inDial = seen;
        node.style.setProperty('--dial-x', `${x.toFixed(2)}px`);
        node.style.setProperty('--off', `${y.toFixed(2)}px`);
        node.style.setProperty('--dial-size', `${size.toFixed(2)}px`);
        node.style.setProperty('--grown', (size / large).toFixed(4));
        // Names come out with the faces, and are gone before those are a stack again.
        (node.lastElementChild as HTMLElement).style.opacity = Math.max(0, 2 * out - 1).toFixed(3);
      }
      const inStack = Number(depth < 3), seen = gone && id === value ? 0 : inStack + (inDial - inStack) * out;
      node.style.setProperty('--at', at.toFixed(4));
      node.style.setProperty('--depth', String(Math.min(depth, 2)));
      node.style.opacity = seen.toFixed(3);
      node.style.visibility = seen < 0.01 && !(open && id === front) ? 'hidden' : 'visible';
    }
  }

  // Who floats, for as long as they do. They start round the middle, and have come to rest before anyone sees them.
  const floats = new Map<string, Floater>();
  let floating = () => {}, last: string | undefined;
  const sizeOf = (id: string, i: number) => (id === front ? 1 : 0.66 + 0.08 * (i % 3)) * (large / 2) * (whole ? 1.2 : 1.15);
  const room = () => ({ wide, high: field, gap: nest, under: NAME + nest });
  function float(now = false) {
    if (as !== 'drift' || !wide) return;
    const fresh = floats.size !== count || !people.every(({ id }) => floats.has(id));
    if (fresh) floats.clear();
    people.forEach(({ id }, i) => {
      const grows = sizeOf(id, i), first = id === front, round = ((deep(id) - 1) / (count - 1) - 0.375) * 2 * Math.PI;
      const one = floats.get(id) ?? { x: first ? 0 : Math.cos(round) * wide / 3, y: first ? 0 : Math.sin(round) * field / 3, speedX: 0, speedY: 0, radius: grows, grows, first, held: false };
      floats.set(id, Object.assign(one, { grows, first }));
    });
    const all = [...floats.values()];
    floating();
    if (fresh || now || link.still) { for (let i = 0; i < 600 && drift(all, room(), 1 / 60); i++); return paint(); }
    // The first picture has no time in it, and a fast screen has too little: that waits for the next.
    let owed = 0;
    floating = link.run((dt) => {
      owed += dt;
      if (owed < 1 / 120) return true;
      const on = drift(all, room(), owed);
      owed = 0;
      paint();
      return on || all.some(({ held }) => held);
    });
  }

  $effect.pre(() => { void [people, value, dial, gone, as, wide, field]; untrack(paint); });
  $effect(() => {
    void [people, value, wide, field, as];
    untrack(paint);
  });
  // Someone else is looked at, so the others make room. Nobody sees it while it is closed.
  $effect(() => { void [people, front, as, field]; const sized = wide, on = open; untrack(() => { float(!on || sized !== before); before = sized; }); });
  let before = 0;
  $effect(() => {
    const to = Number(open);
    untrack(() => {
      if (fold.value !== to) fold.to(to);
      if (!open) turnTo(value);
    });
  });
  $effect(() => {
    const to = Number(near && !open);
    untrack(() => { if (spread.value !== to) spread.to(to); });
  });
  $effect(() => {
    const id = asks;
    untrack(() => { if (id) last = id; if (as === 'fan' && calls.value !== Number(!!id)) calls.to(Number(!!id)); });
  });
  $effect(() => () => { fold.stop(); spread.stop(); calls.stop(); floating(); });

  function turnTo(id: string) {
    front = id;
    if (turns) turning.to(place(id));
  }
  // One that floats can be taken and thrown. Whatever is in its way moves over.
  let taken: { one: Floater; id: number; x: number; y: number; moved: boolean } | undefined, thrown = false;
  const handX = handSpeed(), handY = handSpeed();
  function down(event: PointerEvent) {
    turning.down(event);
    thrown = false;
    const one = as === 'drift' && open && event.isPrimary && !event.button && floats.get((event.target as Element).closest<HTMLElement>('[data-id]')?.dataset.id ?? '');
    if (one) { taken = { one, id: event.pointerId, x: event.clientX - one.x, y: event.clientY - one.y, moved: false }; handX.letGo(); handY.letGo(); }
  }
  function move(event: PointerEvent) {
    turning.move(event);
    if (taken?.id !== event.pointerId) return;
    const { one } = taken, x = event.clientX - taken.x, y = event.clientY - taken.y;
    if (!taken.moved && Math.hypot(x - one.x, y - one.y) < 5) return;
    if (!taken.moved) { taken.moved = thrown = one.held = true; dial?.setPointerCapture(event.pointerId); float(); }
    one.x = x; one.y = y;
    handX.at(x, event.timeStamp); handY.at(y, event.timeStamp);
  }
  function up(event: PointerEvent) {
    turning.up(event);
    if (taken?.id !== event.pointerId) return;
    const { one, moved } = taken;
    taken = undefined;
    if (!moved) return;
    one.held = false;
    one.speedX = handX.speed(event.timeStamp); one.speedY = handY.speed(event.timeStamp);
    float();
  }
  function press(id: string) {
    if (turning.dragged || thrown) return void (thrown = false);
    if (!open) return onopen();
    turnTo(id);
    onpick(id);
  }
  function key(event: KeyboardEvent) {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 }[event.key];
    if (!open || !step) return;
    event.preventDefault();
    if (!turns) {
      const at = people.findIndex(({ id }) => id === (document.activeElement as HTMLElement | null)?.dataset.id);
      return face(people[(at + step + count) % count].id)?.focus({ preventScroll: true });
    }
    turning.by(step);
    focus();
  }
  const face = (id: string) => dial?.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"]`);
  /** Puts the keyboard on the face in the middle, which may be on its way back in. */
  export function focus() { paint(); face(front)?.focus({ preventScroll: true }); }
  // On a screen of its own whoever is pointed at has the largest face.
  const looks = (id: string) => (node: HTMLElement) => (as === 'drift' && whole ? pointed(node, (is) => { if (is && !asks && !taken) front = id; }) : undefined);
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions (the faces in it are the controls, this only listens for a drag and the arrows) -->
<div class="faces" class:open class:whole data-as={as} role="group" aria-label={label} bind:this={dial} {@attach measure} onwheel={as === 'wheel' ? turning.wheel : undefined} onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up} onkeydown={key}>
  {#each drawn as person (person.id)}
    <button type="button" data-id={person.id} data-answer={answers.get(person.id)!.steps || undefined} {@attach answers.get(person.id)!.watch} {@attach looks(person.id)} tabindex={open && (!turns || person.id === front) ? 0 : -1} aria-hidden={!open} aria-label={person.name} aria-pressed={person.id === value} onclick={() => press(person.id)}><Media art={person.face} name={person.name} shape="circle" size="fill" /><i data-tint></i>{#if as !== 'dial'}<span class="name"><Text role={as === 'wheel' ? (whole ? 'hero' : 'title') : as === 'fan' && !whole ? 'small' : 'body'} quiet={as === 'fan' && person.id !== value}>{person.name}</Text>{#if person.lock}<Icon name="key" size={as === 'wheel' ? undefined : 'small'} />{/if}</span>{/if}</button>
  {/each}
</div>

<style>
  .faces {
    /* Moved by the springs: how far it is open, and how far the stack is spread. */
    --open: 0;
    --spread: 0;
    /* In the middle it is three controls high, beside it half of that. */
    --big: calc(3 * var(--size-control));
    --small: calc(var(--big) / 2);
    position: relative;
    --field: var(--big);
    height: calc(var(--size-control) + var(--space-gap) + var(--field));
    pointer-events: none;
    touch-action: pan-y;
    user-select: none;
    -webkit-user-select: none;
  }
  .whole { --big: calc(5 * var(--size-control)); width: 100%; height: var(--field); }
  .whole button { --dial-y: calc(var(--field) / 2 + var(--off)); background: none; }
  /* Every way there and back is up to the hand that holds it. */
  [data-as='wheel'], [data-as='drift'] { touch-action: none; }
  /* The rim is for a stack, where one stands on the next. */
  .faces:not([data-as='dial']) button { background: color-mix(in srgb, var(--canvas) calc((1 - clamp(0, var(--open), 1)) * 100%), transparent); }
  /* Only the dial itself is taken by the hand, never what stands beside the stack above it. */
  .open::before { content: ''; position: absolute; inset: calc(var(--size-control) + var(--space-gap)) 0 0; pointer-events: auto; cursor: grab; }
  .whole.open::before { inset: 0; }
  .open:active::before { cursor: grabbing; }
  button {
    /* Its place on the dial, counted from the middle, and in the stack, counted from the top. */
    --at: 0;
    --depth: 0;
    --beside: clamp(-1, var(--at), 1);
    --aside: max(var(--beside), -1 * var(--beside));
    --reach: calc(var(--size-control) - var(--depth) * var(--space-nest));
    --stack-x: calc(var(--size-control) / 2 + var(--depth) * (1.5 * var(--space-nest) + var(--spread) * var(--space-tight)));
    --stack-y: calc(var(--size-control) / 2);
    --dial-size: calc(var(--big) - var(--aside) * var(--small));
    --dial-x: calc(var(--beside) * (0.75 * var(--big) + var(--space-gap)) + (var(--at) - var(--beside)) * (var(--small) + var(--space-gap)));
    --off: 0px;
    --grown: 1;
    --dial-y: calc(var(--size-control) + var(--space-gap) + var(--field) / 2 + var(--off));
    --size: calc(var(--reach) + var(--open) * (var(--dial-size) - var(--reach)));
    position: absolute;
    top: calc(var(--stack-y) + var(--open) * (var(--dial-y) - var(--stack-y)) - var(--size) / 2);
    left: calc((1 - var(--open)) * var(--stack-x) + var(--open) * (100% / 2 + var(--dial-x)) - var(--size) / 2);
    width: var(--size);
    height: var(--size);
    margin: 0;
    padding: var(--size-line);
    border: 0;
    border-radius: var(--radius-round);
    background: var(--canvas);
    color: inherit;
    cursor: pointer;
  }
  i { position: absolute; inset: var(--size-line); border-radius: inherit; pointer-events: none; }
  .name { position: absolute; top: 100%; left: calc(100% / 2); translate: calc(-100% / 2); display: flex; align-items: center; gap: var(--space-tight); white-space: nowrap; pointer-events: none; }
  /* On a wheel it stands beside the face, and is part of what is pressed. */
  [data-as='wheel'] .name { top: calc(100% / 2); left: calc(100% + var(--space-gap)); translate: 0 calc(-100% / 2); scale: var(--grown); transform-origin: 0 calc(100% / 2); pointer-events: inherit; }
  /* As a stack they belong to the button they stand on. It spreads under a pointer, so a press could begin on one and end on the other. */
  .open button { pointer-events: auto; }
  .open:active button { cursor: grabbing; }
</style>
