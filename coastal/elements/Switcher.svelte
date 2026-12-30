<!--
  Who you are, along the top of a side, and changing that. Closed it is one line: the stack of faces, your name and one word about you.
  Opened it takes the whole side: the dial of faces, your status, a PIN when one is asked for, and what you put under it.
  It has no background of its own: it takes the place of the content, on what the side stands on.
-->
<script lang="ts">
  import type { ComponentProps, Snippet } from 'svelte';
  import { tick, untrack } from 'svelte';
  import { useAside } from '../layout/aside.svelte';
  import Dock from '../layout/Dock.svelte';
  import { inkOf, useAnswer } from '../materials/answer.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import { pointed } from '../materials/pointed';
  import Swap from '../materials/Swap.svelte';
  import Button from './Button.svelte';
  import Faces, { type Person } from './Faces.svelte';
  import Dot from './Dot.svelte';
  import Pin from './Pin.svelte';
  import Segmented from './Segmented.svelte';
  import Text from './Text.svelte';
  import { resized } from '../materials/resized';

  let { people, value = $bindable(), as = 'dial', open = $bindable(false), statuses, status = $bindable(), leave = 0, unlock, children }: {
    /** In an order that never changes, so everyone is always in the same place. */
    people: Person[];
    /** The id of the one in use. */
    value: string;
    /** Where the stack of faces opens to, see `Faces`. A press on a face looks at someone, the button under it changes to them. */
    as?: ComponentProps<typeof Faces>['as'];
    open?: boolean;
    /** What the one in use can say about themselves. Someone with `line` and no status leaves it out. */
    statuses?: { value: string; label: string; tone?: ComponentProps<typeof Dot>['tone'] }[];
    status?: string;
    /** Room on the right of the closed line, in px, for what stands there in another layer. */
    leave?: number;
    /** Checks a PIN. */
    unlock: (id: string, digits: string) => Promise<boolean>;
    /** Under the status, when it is open. */
    children?: Snippet;
  } = $props();

  const { focus } = useMotion();
  // In a side that a pill opens, the face on top is the one from the pill.
  const aside = useAside();
  let top = $state.raw<HTMLElement>();
  $effect(() => { aside.face = top; return () => { aside.face = undefined; }; });
  const answer = useAnswer(() => !open, () => false);
  let front = $state(untrack(() => value)), wrong = $state(false), near = $state(false), long = $state(false);
  let faces = $state<ReturnType<typeof Faces>>(), pin = $state<ReturnType<typeof Pin>>(), name = $state<HTMLButtonElement>(), high = $state(0), root = $state<HTMLElement>();
  const me = $derived(people.find((person) => person.id === value)!);
  const middle = $derived(people.find((person) => person.id === front) ?? me);
  const mine = $derived(front === value);
  /** The PIN stands there for whoever has one, and the button for anyone else. */
  const asking = $derived(open && !mine && !!middle.lock);
  const said = $derived(statuses?.find((option) => option.value === status));
  const word = $derived(said?.label ?? me.line);
  const turns = $derived(as === 'dial'), showing = $derived(!mine ? 'switch' : statuses ? 'status' : 'nothing');

  $effect(() => {
    // Someone else is looked at, or it is closed: what was typed was not for them.
    void [front, open];
    wrong = false;
    untrack(() => pin?.clear());
  });
  $effect(() => {
    if (!open) near = false;
  });
  $effect(() => root?.style.setProperty('--faces', `${high.toFixed(1)}px`));
  const words = $derived(asking && wrong ? 'Wrong PIN, try again' : !turns ? undefined : asking ? 'Enter PIN' : middle.line);
  // A name too long for a title is said in body, so it stays whole for longer.
  $effect(() => {
    void me.name;
    const column = name!.parentElement!;
    const fit = async () => {
      long = false;
      await tick();
      const words = name?.querySelector('[data-role=title]');
      long = !!words && words.scrollWidth > words.clientWidth;
    };
    void fit();
    return resized(() => void fit(), column);
  });

  async function show() {
    open = true;
    await tick();
    faces?.focus();
  }
  async function hide() {
    open = false;
    await tick();
    name?.focus({ preventScroll: true });
  }
  function change(id: string) {
    value = id;
    hide();
  }
  /** A press only looks at someone. A PIN can be typed at once. */
  const look = (id: string) => { if (id !== value && people.find((person) => person.id === id)?.lock) void pin?.focus(); };
  async function check(digits: string) {
    const id = front;
    const right = await unlock(id, digits);
    if (!asking || front !== id) return;
    if (!right) return void (wrong = true);
    change(id);
  }
  function key(event: KeyboardEvent) {
    if (event.key !== 'Escape' || !open) return;
    event.stopPropagation();
    if (mine) return hide();
    front = value;
    faces?.focus();
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions (Escape goes one step back from anything in it) -->
<div class="switcher" onkeydown={key} bind:this={root}>
  <Dock at="top" shown={!open} {leave}>{#snippet start()}
    <button type="button" class="name" bind:this={name} data-ink={inkOf(answer.steps)} {@attach answer.watch} {@attach (node) => pointed(node, (is) => (near = is))} aria-expanded={open} aria-label={`${[me.name, word].filter(Boolean).join(', ')}. Switch profile`} onclick={show}><Text role={long ? 'body' : 'title'} lines={1}>{me.name}</Text><span class="line">{#if said}<Dot tone={said.tone} />{/if}<Text role="small" quiet lines={1}>{word}</Text></span></button>
  {/snippet}</Dock>

  <div class="back" inert={!open} {@attach focus(() => open)}><Button bare icon="left" label="Back" onclick={hide} /></div>

  <div class="body" class:open class:named={!turns} inert={!open} {@attach focus(() => open, 'refocus', { rows: true })}>
    <div class="who" data-arrives aria-live="polite">
      {#if as === 'dial'}<Swap id={front} what={middle.name}>{#snippet children(name)}<Text as="h2" role="title">{name}</Text>{/snippet}</Swap>{/if}
      <Swap fit="high" what={words}>{#snippet children(line)}<div class="word"><Text role="small" quiet>{line}</Text></div>{/snippet}</Swap>
    </div>
    <div class="answer" data-arrives>
      <div class="status" inert={showing !== 'status'} {@attach focus(() => showing === 'status')}>{#if statuses && status !== undefined}<Segmented label="Your status" options={statuses} bind:value={status} />{/if}</div>
      <div inert={showing !== 'switch'} {@attach focus(() => showing === 'switch')}><Pin wide size="control" label={`PIN for ${middle.name}`} asks={asking} onfull={check} bind:this={pin}>{#snippet button(connected, from)}<Button wide label="Switch" {connected} {from} onclick={() => change(front)} />{/snippet}</Pin></div>
    </div>
    {@render children?.()}
  </div>

  <!-- Last, so the faces pass over everything else on their way. -->
  <div class="faces"><Faces bind:this={faces} {people} {value} {as} {open} {near} bind:front bind:top bind:high away={aside.away} label="Profiles" onopen={show} onpick={look} /></div>
</div>

<style>
  .switcher { --faces: var(--size-dial); position: absolute; inset: var(--outer-head, 0px) 0 var(--outer-foot, 0px); pointer-events: none; }
  .faces { position: absolute; inset: var(--space-edge) var(--space-edge) auto; }
  /* Under the stack as well, so the two are one thing to press. */
  .name {
    display: grid;
    align-content: center;
    /* A long name comes as near the buttons as things in glass are to each other. */
    width: max-content;
    min-width: var(--size-control);
    max-width: calc(100% + var(--space-nest));
    height: var(--size-control);
    margin: 0;
    /* by hand: the stack beside it shows two more faces, one nest each, and then the gap */
    padding: 0 0 0 calc(var(--size-control) + 3 * var(--space-nest));
    border: 0;
    border-radius: var(--radius-round);
    background: none;
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
    pointer-events: auto;
  }
  .line { display: flex; align-items: center; gap: var(--space-nest); }
  .back { position: absolute; top: var(--space-edge); left: var(--space-edge); opacity: 0; visibility: hidden; }
  .body {
    position: absolute;
    /* Starts under the faces: one control, what they open to, and the gaps between them. */
    inset: calc(var(--space-edge) + var(--size-control) + var(--faces) + 2 * var(--space-gap)) 0 0;
    display: grid;
    align-content: start;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-gap);
    /* Its end can be scrolled clear of what stays put along the foot. */
    padding: 0 var(--space-edge) var(--reach-blur);
    overflow: hidden auto;
    /* Sideways is for the finger that takes the side away. */
    touch-action: pan-y;
    overscroll-behavior: contain;
    scrollbar-width: none;
    opacity: 0;
    visibility: hidden;
  }
  /* Every face has its name under it already, so nothing stands between those and what is under them. */
  .named { top: calc(var(--space-edge) + var(--size-control) + var(--faces) + 2 * var(--space-gap)); }
  /* What went wrong is said under the PIN there. */
  .named .answer { order: -1; }
  .named .who { margin-top: calc(-1 * var(--space-gap)); }
  .named .word { padding-top: var(--space-nest); }
  .body.open { pointer-events: auto; }
  .who { display: grid; text-align: center; }
  .answer { display: grid; min-height: var(--size-control); }
  .answer > div { grid-area: 1 / 1; opacity: 0; visibility: hidden; }
  .status { display: grid; justify-items: center; }
</style>
