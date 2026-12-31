<!--
  Everyone as a small stack of faces, the one in use on top. Opened, the same faces go to a dial you can turn:
  drag it, flick it, use the arrow keys or press a face. Closed again, they land back in the stack.
  Each is a circle, and answers like a `Card`. A press only looks at someone: what goes in as them, like a button or a PIN, stands under it.
  Or they go somewhere else: `fan` puts everyone next to each other, with their names.
  It fills what it is in, and leaves room for nothing else: the stack stands in the top left corner, what it opens to one control lower.
-->
<script module lang="ts">
  export type Person = {
    id: string;
    name: string;
    /** Without one the first letter of the name stands there. */
    face?: string;
    /** Stands there in place of that letter, for someone nobody knows yet, or for someone new. */
    icon?: IconName;
    /** A few words under the name, like who this is in the home. */
    line?: string;
    /** Asks for a PIN first. */
    lock?: boolean;
  };
</script>
<script lang="ts">
  import { untrack } from 'svelte';
  import { useAnswer } from '../materials/answer.svelte';
  import { pointed } from '../materials/pointed';
  import { resized } from '../materials/resized';
  import { useSpring } from '../materials/spring';
  import { useTurning } from '../materials/turning.svelte';
  import Icon, { type IconName } from './Icon.svelte';
  import Look from './Look.svelte';
  import Media from './Media.svelte';
  import Text from './Text.svelte';
  let { people, value, as = 'dial', open = false, near = false, whole = false, front = $bindable(value), label, away: gone = false, top = $bindable(), high = $bindable(0), onopen, onpick }: {
    people: Person[];
    /** The id of the one in use. */
    value: string;
    /** Where the stack opens to. A dial is turned until the right one is in the middle, on a fan every face is there to press. */
    as?: 'dial' | 'fan';
    open?: boolean;
    /** Lets the stack spread a little, when what opens it is under the pointer. */
    near?: boolean;
    /** For a screen of its own: larger, and no stack to go back to. A dial has two on either side then. Keep it `open`. */
    whole?: boolean;
    /** The id of the one who is looked at: in the middle of the dial, or picked on a `fan`. */
    front?: string;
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
    /** A face was pressed, and is looked at now. Leave it out where a button under it does the rest. */
    onpick?: (id: string) => void;
  } = $props();

  // Who is in use changes, and the face with it.
  $effect(() => { void people; top = dial?.querySelector<HTMLElement>(`[data-id="${CSS.escape(value)}"]`) ?? undefined; });

  // by hand: with more than three beside each other and one to come, it can go round
  const count = $derived(people.length), round = $derived(count > 4);
  const place = (id: string) => Math.max(0, people.findIndex((person) => person.id === id));
  // On top is last on the page, so nothing has to be stacked by hand.
  const rest = $derived(people.filter((person) => person.id !== value));
  const drawn = $derived([...rest.toReversed(), ...people.filter((person) => person.id === value)]);
  const deep = (id: string) => (id === value ? 0 : 1 + rest.findIndex((person) => person.id === id));

  // On the dial each face is a button of its own. In the stack they are part of the one they stand on, which answers for them.
  const answers = $derived(new Map(people.map((person) => [person.id, useAnswer(() => open, () => false)])));

  /** Who is pointed at, or has the keyboard. */
  let over = $state<string>(), at = $state<string>();
  const used = $derived(open ? over ?? at : undefined);

  let dial = $state<HTMLDivElement>();
  const turns = $derived(as === 'dial');
  const turning = useTurning({
    start: untrack(() => place(value)), count: () => count, round: () => round, on: () => open && turns,
    // The dial shows three places next to each other. On the whole screen a place is as wide as the one in the middle.
    // by hand: three places
    size: () => (whole ? dial?.clientHeight ?? 1 : (dial?.clientWidth ?? 1) / 3),
    write: paint, lands: (at) => { front = people[at].id; },
  });
  const fold = useSpring('carry', untrack(() => Number(open)), paint);
  const spread = useSpring('carry', 0, paint);

  /** From the tokens, in px, and how high a name is with the space over it. */
  let control = $state(0), nest = $state(0), gap = $state(0), name = $state(0), wide = $state(0), dialed = $state(0);
  const row = $derived(control + 2 * nest);
  // by hand: as many as a side is wide enough for. More go on in a second row
  const FAN = 5;
  const between = $derived(whole ? gap : nest), across = $derived(Math.min(count, FAN)), rows = $derived(Math.ceil(count / FAN));
  /** How large each is on a fan. */
  const large = $derived(Math.min(whole ? 2 * row : row, (wide - (across - 1) * between) / across));
  const field = $derived(as === 'dial' ? dialed : rows * (large + name) + (rows - 1) * gap);
  $effect(() => { high = field; if (as === 'dial') dial?.style.removeProperty('--field'); else dial?.style.setProperty('--field', `${field.toFixed(1)}px`); });
  const measure = (node: HTMLElement) => resized(() => {
    const style = getComputedStyle(node), size = (name: string) => parseFloat(style.getPropertyValue(name)) || 0;
    wide = node.clientWidth; control = size('--size-control'); nest = size('--space-nest'); gap = size('--space-gap');
    dialed = node.clientHeight - (whole ? 0 : control + gap);
    name = Math.max(0, ...[...node.querySelectorAll<HTMLElement>('.name')].map((one) => one.offsetHeight));
  }, node);

  /** Where one is on a fan, from the middle of all of it, in px. A dial says that in its CSS. */
  function pose(i: number) {
    const line = Math.floor(i / FAN), inRow = Math.min(FAN, count - line * FAN);
    return { x: (i - line * FAN - (inRow - 1) / 2) * Math.min((wide - large) / Math.max(1, across - 1), large + gap), y: line * (large + name + gap) + large / 2 - field / 2 };
  }

  function paint() {
    if (!dial) return;
    const out = Math.min(1, Math.max(0, fold.value));
    dial.style.setProperty('--open', fold.value.toFixed(4));
    dial.style.setProperty('--spread', spread.value.toFixed(4));
    for (const node of dial.children as Iterable<HTMLElement>) {
      const id = node.dataset.id!, i = place(id), at = turning.away(i), depth = deep(id);
      // Three show at a time, or five. The next one along is gone before it would stand outside what the dial is in.
      // by hand: out of sight before the edge of the dial
      let inDial = Math.min(1, Math.max(0, (whole ? 2.75 : 1.75) - Math.abs(at)) / 0.75);
      if (as !== 'dial') {
        const { x, y } = pose(i);
        inDial = 1;
        node.style.setProperty('--dial-x', `${x.toFixed(2)}px`);
        node.style.setProperty('--off', `${y.toFixed(2)}px`);
        node.style.setProperty('--dial-size', `${large.toFixed(2)}px`);
        // Names come out with the faces, and are gone before those are a stack again.
        (node.lastElementChild as HTMLElement).style.opacity = Math.max(0, 2 * out - 1).toFixed(3);
      }
      // On a whole screen the name of the one in the middle stands by itself, so only the others have theirs under them.
      else if (whole) (node.lastElementChild as HTMLElement).style.opacity = Math.min(1, Math.abs(at)).toFixed(3);
      // by hand: three in the stack
      const inStack = Number(depth < 3), seen = gone && id === value ? 0 : inStack + (inDial - inStack) * out;
      node.style.setProperty('--at', at.toFixed(4));
      node.style.setProperty('--depth', String(Math.min(depth, 2)));
      node.style.opacity = seen.toFixed(3);
      node.style.visibility = seen < 0.01 && !(open && id === front) ? 'hidden' : 'visible';
    }
  }

  $effect.pre(() => { void [people, value, dial, gone, as, wide, field]; untrack(paint); });
  $effect(() => {
    void [people, value, wide, field, as];
    untrack(paint);
  });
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
  $effect(() => () => { fold.stop(); spread.stop(); });

  function turnTo(id: string) {
    front = id;
    if (turns) turning.to(place(id));
  }
  function press(id: string) {
    if (turning.dragged) return;
    if (!open) return onopen();
    turnTo(id);
    onpick?.(id);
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
  const looks = (id: string) => (node: HTMLElement) => pointed(node, (is) => { if (is) over = id; else if (over === id) over = undefined; });
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions (the faces in it are the controls, this only listens for a drag and the arrows) -->
<div class="faces" data-arrows={open || undefined} class:open class:whole data-as={as} role="group" aria-label={label} bind:this={dial} {@attach measure} onpointerdown={turning.down} onpointermove={turning.move} onpointerup={turning.up} onpointercancel={turning.up} onkeydown={key}>
  {#each drawn as person (person.id)}
    <button type="button" data-id={person.id} data-answer={answers.get(person.id)!.steps || undefined} {@attach answers.get(person.id)!.watch} {@attach looks(person.id)} tabindex={open && (!turns || person.id === front) ? 0 : -1} aria-hidden={!open} aria-label={person.name} aria-pressed={person.id === value} onfocus={(event) => { if (event.currentTarget.matches(':focus-visible')) at = person.id; }} onblur={() => { if (at === person.id) at = undefined; }} onclick={() => press(person.id)}><Look shape="circle" near={used === person.id} held={answers.get(person.id)!.steps > 2} aside={!!used && used !== person.id && !(turns && person.id === front)} picked={(open && as === 'fan' && person.id === front) || undefined}><Media art={person.face} name={person.icon && !person.face ? '' : person.name} icon={person.icon} shape="circle" large={whole && as === 'dial' && person.id === front} /></Look>{#if as !== 'dial' || whole}<span class="name"><Text role={as === 'fan' && !whole ? 'small' : 'body'}>{person.name}</Text>{#if person.lock}<Icon name="key" size="small" />{/if}</span>{/if}</button>
  {/each}
</div>

<style>
  .faces {
    /* Moved by the springs: how far it is open, and how far the stack is spread. */
    --open: 0;
    --spread: 0;
    /* In the middle it is three controls high, beside it half of that. */
    --big: var(--size-dial);
    --small: calc(var(--big) / 2);
    position: relative;
    --field: var(--big);
    height: calc(var(--size-control) + var(--space-gap) + var(--field));
    pointer-events: none;
    touch-action: pan-y;
    user-select: none;
    -webkit-user-select: none;
  }
  /* As large as a card, or as wide as leaves one on either side whole. */
  .whole { --big: min(var(--size-card), calc((var(--width-page) - 2 * var(--space-gap)) / 2)); width: 100%; height: var(--field); }
  .whole button { --dial-y: calc(var(--field) / 2 + var(--off)); background: none; }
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
    /* by hand: a face is narrower by one nest with each step back, so half of that and one more shows */
    --stack-x: calc(var(--size-control) / 2 + var(--depth) * (1.5 * var(--space-nest) + var(--spread) * var(--space-tight)));
    --stack-y: calc(var(--size-control) / 2);
    --dial-size: calc(var(--big) - var(--aside) * var(--small));
    /* by hand: half of the large one and half of the small one */
    --dial-x: calc(var(--beside) * (0.75 * var(--big) + var(--space-gap)) + (var(--at) - var(--beside)) * (var(--small) + var(--space-gap)));
    --off: 0px;
    --dial-y: calc(var(--size-control) + var(--space-gap) + var(--field) / 2 + var(--off));
    --size: calc(var(--reach) + var(--open) * (var(--dial-size) - var(--reach)));
    position: absolute;
    top: calc(var(--stack-y) + var(--open) * (var(--dial-y) - var(--stack-y)) - var(--size) / 2);
    left: calc((1 - var(--open)) * var(--stack-x) + var(--open) * (100% / 2 + var(--dial-x)) - var(--size) / 2);
    width: var(--size);
    height: var(--size);
    margin: 0;
    padding: var(--size-line);
    --outer-card: calc(var(--size) - 2 * var(--size-line));
    border: 0;
    border-radius: var(--radius-round);
    background: var(--canvas);
    color: inherit;
    cursor: pointer;
  }
  .name { position: absolute; top: 100%; padding-top: var(--space-nest); left: calc(100% / 2); translate: calc(-100% / 2); display: flex; align-items: center; gap: var(--space-tight); white-space: nowrap; pointer-events: none; }
  /* As a stack they belong to the button they stand on. It spreads under a pointer, so a press could begin on one and end on the other. */
  .open button { pointer-events: auto; }
  .open:active button { cursor: grabbing; }
</style>
