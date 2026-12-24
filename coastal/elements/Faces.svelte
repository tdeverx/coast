<!--
  Everyone as a small stack of faces, the one in use on top. Opened, the same faces go to a dial you can turn:
  drag it, flick it, use the arrow keys or press a face. Closed again, they land back in the stack.
  It fills what it is in, and leaves room for nothing else: the stack stands in the top left corner, the dial one control lower.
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
  import { useSpring } from '../materials/spring';
  import Media from './Media.svelte';
  let { people, value, open = false, near = false, whole = false, front = $bindable(value), label, away: gone = false, top = $bindable(), onopen, onpick }: {
    people: Person[];
    /** The id of the one in use. */
    value: string;
    open?: boolean;
    /** Lets the stack spread a little, when what opens it is under the pointer. */
    near?: boolean;
    /** For a dial that has the whole screen: larger, with two on either side and no stack to go back to. Keep it `open`. */
    whole?: boolean;
    /** The id of the one in the middle of the dial. */
    front?: string;
    /** What a screen reader calls the dial. */
    label: string;
    /** The one in use is somewhere else for now. Its place is kept. */
    away?: boolean;
    /** The face of the one in use, for what has to start or end where it is. */
    top?: HTMLElement;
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
  const turn = useSpring('carry', untrack(() => place(value)), paint);
  const fold = useSpring('carry', untrack(() => Number(open)), paint);
  const spread = useSpring('carry', 0, paint);

  /** Where the dial is going, so a second press counts from there and not from halfway. */
  let aim = untrack(() => place(value));

  /** How many places from the middle, the short way round when there are enough to go round. */
  function away(id: string) {
    const far = place(id) - turn.value;
    return round ? far - count * Math.round(far / count) : far;
  }
  function paint() {
    if (!dial) return;
    const wide = whole ? 2.75 : 1.75;
    const out = Math.min(1, Math.max(0, fold.value));
    dial.style.setProperty('--open', fold.value.toFixed(4));
    dial.style.setProperty('--spread', spread.value.toFixed(4));
    for (const node of dial.children as Iterable<HTMLElement>) {
      const id = node.dataset.id!, at = away(id), depth = deep(id);
      // Three show at a time, or five. The next one along is gone before it would stand outside what the dial is in.
      const inDial = Math.min(1, Math.max(0, wide - Math.abs(at)) / 0.75), inStack = Number(depth < 3);
      const seen = gone && id === value ? 0 : inStack + (inDial - inStack) * out;
      node.style.setProperty('--at', at.toFixed(4));
      node.style.setProperty('--depth', String(Math.min(depth, 2)));
      node.style.opacity = seen.toFixed(3);
      node.style.visibility = seen < 0.01 && !(open && id === front) ? 'hidden' : 'visible';
    }
  }

  $effect.pre(() => { void [people, value, dial, gone]; untrack(paint); });
  $effect(() => {
    void [people, value];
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
  $effect(() => () => { turn.stop(); fold.stop(); spread.stop(); });

  function turnTo(id: string) {
    front = id;
    aim = Math.round(turn.value + away(id));
    if (turn.value !== aim) turn.to(aim);
  }
  function settle(at: number) {
    const last = count - 1, stop = round ? Math.round(at) : Math.min(last, Math.max(0, Math.round(at)));
    front = people[((stop % count) + count) % count].id;
    aim = stop;
    turn.to(stop);
  }

  let held: { id: number; x: number; from: number; moved: boolean; trail: { x: number; at: number }[] } | undefined;
  let dragged = false;
  // The dial shows three places next to each other. On the whole screen a place is as wide as the one in the middle.
  const width = () => (whole ? dial?.clientHeight ?? 1 : (dial?.clientWidth ?? 1) / 3);
  function down(event: PointerEvent) {
    dragged = false;
    if (!open || event.button) return;
    held = { id: event.pointerId, x: event.clientX, from: turn.value, moved: false, trail: [] };
  }
  function move(event: PointerEvent) {
    if (held?.id !== event.pointerId) return;
    const gone = event.clientX - held.x;
    if (!held.moved && Math.abs(gone) < 5) return;
    if (!held.moved) dial?.setPointerCapture(event.pointerId);
    held.moved = dragged = true;
    held.trail = [...held.trail.filter(({ at }) => event.timeStamp - at < 80), { x: event.clientX, at: event.timeStamp }];
    turn.at(held.from - gone / width());
  }
  function up(event: PointerEvent) {
    if (held?.id !== event.pointerId) return;
    const { moved, trail } = held, first = trail[0];
    held = undefined;
    if (!moved) return;
    const time = first ? event.timeStamp - first.at : 0, speed = time > 0 && time < 160 ? (event.clientX - first.x) / time : 0;
    // A flick goes as far as it would have in the next fifth of a second.
    settle(turn.value - (speed * 200) / width());
  }
  function press(id: string) {
    if (dragged) return void (dragged = false);
    if (!open) return onopen();
    turnTo(id);
    onpick(id);
  }
  function key(event: KeyboardEvent) {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!open || !step) return;
    event.preventDefault();
    settle(aim + step);
    // The keyboard cannot reach a face that is out of sight, and this one is on its way in.
    paint();
    focus();
  }
  /** Puts the keyboard on the face in the middle. */
  export function focus() {
    dial?.querySelector<HTMLElement>(`[data-id="${CSS.escape(front)}"]`)?.focus({ preventScroll: true });
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions (the faces in it are the controls, this only listens for a drag and the arrows) -->
<div class="faces" class:open class:whole role="group" aria-label={label} bind:this={dial} onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up} onkeydown={key}>
  {#each drawn as person (person.id)}
    <button type="button" data-id={person.id} data-answer={answers.get(person.id)!.steps || undefined} {@attach answers.get(person.id)!.watch} tabindex={open && person.id === front ? 0 : -1} aria-hidden={!open} aria-label={person.name} aria-pressed={person.id === value} onclick={() => press(person.id)}><Media art={person.face} name={person.name} shape="circle" size="fill" /><i data-tint></i></button>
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
    height: calc(var(--size-control) + var(--space-gap) + var(--big));
    pointer-events: none;
    touch-action: pan-y;
    user-select: none;
    -webkit-user-select: none;
  }
  .whole { --big: calc(5 * var(--size-control)); width: 100%; height: var(--big); }
  .whole button { --dial-y: calc(var(--big) / 2); background: none; }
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
    --dial-y: calc(var(--size-control) + var(--space-gap) + var(--big) / 2);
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
  /* As a stack they belong to the button they stand on. It spreads under a pointer, so a press could begin on one and end on the other. */
  .open button { pointer-events: auto; }
  .open:active button { cursor: grabbing; }
</style>
