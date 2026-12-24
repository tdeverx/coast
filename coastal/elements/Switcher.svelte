<!--
  Who you are, along the top of a side, and changing that. Closed it is one line: the stack of faces, your name and one word about you.
  Opened it takes the whole side: the dial of faces over their picture, your status, a PIN when one is asked for, and what you put under it.
-->
<script lang="ts">
  import type { ComponentProps, Snippet } from 'svelte';
  import { tick, untrack } from 'svelte';
  import { useAside } from '../layout/aside.svelte';
  import Bar from '../layout/Bar.svelte';
  import Fade from '../materials/Fade.svelte';
  import { inkOf, useAnswer } from '../materials/answer.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import { pointed } from '../materials/pointed';
  import Shade from '../materials/Shade.svelte';
  import Swap from '../materials/Swap.svelte';
  import Button from './Button.svelte';
  import Faces, { type Person } from './Faces.svelte';
  import Pictures from './Pictures.svelte';
  import Dot from './Dot.svelte';
  import Pin from './Pin.svelte';
  import Segmented from './Segmented.svelte';
  import Text from './Text.svelte';
  import { resized } from '../materials/resized';

  let { people, value = $bindable(), open = $bindable(false), statuses, status = $bindable(), leave = 0, unlock, children }: {
    /** In an order that never changes, so everyone is always in the same place. */
    people: Person[];
    /** The id of the one in use. */
    value: string;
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

  const { fade, focus } = useMotion();
  // In a side that a pill opens, the face on top is the one from the pill.
  const aside = useAside();
  let top = $state.raw<HTMLElement>();
  $effect(() => { aside.face = top; return () => { aside.face = undefined; }; });
  const answer = useAnswer(() => !open, () => false);
  let front = $state(untrack(() => value)), asking = $state(false), wrong = $state(false), near = $state(false), long = $state(false);
  let faces = $state<ReturnType<typeof Faces>>(), pin = $state<ReturnType<typeof Pin>>(), name = $state<HTMLButtonElement>();
  const me = $derived(people.find((person) => person.id === value)!);
  const middle = $derived(people.find((person) => person.id === front) ?? me);
  const mine = $derived(front === value);
  const said = $derived(statuses?.find((option) => option.value === status));
  const word = $derived(said?.label ?? me.line);
  const showing = $derived(asking ? 'pin' : !mine ? 'switch' : statuses ? 'status' : 'nothing');

  $effect(() => {
    // Someone else in the middle, or closed: whoever was asked for a PIN no longer is.
    void [front, open];
    asking = wrong = false;
    untrack(() => pin?.clear());
  });
  $effect(() => {
    if (!open) near = false;
  });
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
  async function pick(id: string) {
    if (id === value) return hide();
    if (!people.find((person) => person.id === id)?.lock) {
      value = id;
      return hide();
    }
    // The ones before this belong to whoever was in the middle until now.
    await tick();
    asking = true;
    await tick();
    pin?.focus();
  }
  async function check(digits: string) {
    const id = front;
    const right = await unlock(id, digits);
    if (!asking || front !== id) return;
    if (!right) return void (wrong = true);
    value = id;
    hide();
  }
  function key(event: KeyboardEvent) {
    if (event.key !== 'Escape' || !open) return;
    event.stopPropagation();
    if (!asking) return hide();
    asking = false;
    faces?.focus();
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions (Escape goes one step back from anything in it) -->
<div class="switcher" onkeydown={key}>
  <!-- Darkens what the side stands on, since all of it is text now. -->
  <div class="ground" {@attach fade(() => open, 'refocus')}><Shade /><div class="run"><Shade edge="right" /></div></div>
  <div class="art"><Fade edge="bottom"><Fade edge="left"><Pictures all={people} shown={open ? front : undefined} /></Fade></Fade></div>

  <Bar shown={!open} {leave}>{#snippet start()}
    <button type="button" class="name" bind:this={name} data-ink={inkOf(answer.steps)} {@attach answer.watch} {@attach (node) => pointed(node, (is) => (near = is))} aria-expanded={open} aria-label={`${me.name}, ${word}. Switch profile`} onclick={show}><Text role={long ? 'body' : 'title'} lines={1}>{me.name}</Text><span class="line">{#if said}<Dot tone={said.tone} />{/if}<Text role="small" quiet lines={1}>{word}</Text></span></button>
  {/snippet}</Bar>

  <div class="back" inert={!open} {@attach focus(() => open)}><Button bare icon="left" label="Back" onclick={hide} /></div>

  <div class="body" class:open inert={!open} {@attach focus(() => open, 'refocus', { rows: true })}>
    <div class="who" data-arrives aria-live="polite">
      <Swap id={front} what={middle.name}>{#snippet children(name)}<Text as="h2" role="title">{name}</Text>{/snippet}</Swap>
      <Swap what={asking ? (wrong ? 'Wrong PIN, try again' : 'Enter PIN') : middle.line}>{#snippet children(line)}<Text role="small" quiet>{line}</Text>{/snippet}</Swap>
    </div>
    <div class="answer" data-arrives>
      <div class="status" inert={showing !== 'status'} {@attach focus(() => showing === 'status')}>{#if statuses && status !== undefined}<Segmented label="Your status" options={statuses} bind:value={status} />{/if}</div>
      <div inert={showing !== 'switch'} {@attach focus(() => showing === 'switch')}>
        <Button wide icon={middle.lock ? 'key' : undefined} label="Switch" onclick={() => pick(front)} />
      </div>
      <div inert={showing !== 'pin'} {@attach focus(() => showing === 'pin')}><Pin label={`PIN for ${middle.name}`} onfull={check} bind:this={pin} /></div>
    </div>
    {@render children?.()}
  </div>

  <!-- Last, so the faces pass over everything else on their way. -->
  <div class="faces"><Faces bind:this={faces} {people} {value} {open} {near} bind:front bind:top away={aside.away} label="Profiles" onopen={show} onpick={pick} /></div>
</div>

<style>
  .switcher { position: absolute; inset: 0; pointer-events: none; }
  .faces { position: absolute; inset: var(--space-edge) var(--space-edge) auto; }
  /* It runs out beside the side, over as much as a blur does. */
  .run { position: absolute; inset: 0 100% 0 auto; width: var(--reach-blur); }
  /* This and the picture go past the screen like everything a blur sees. */
  /* Where the side is the whole screen, that is dark all over by itself. */
  .ground { position: absolute; inset: calc(-1 * var(--space-section)) calc(-1 * var(--space-section)) calc(-1 * var(--space-section)) 0; max-width: clamp(0px, (100vw - var(--reach-side)) * 1000, 100vw); opacity: 0; visibility: hidden; }
  .art { position: absolute; inset: calc(-1 * var(--space-section)) calc(-1 * var(--space-section)) auto 0; height: calc(var(--width-side) + 2 * var(--space-section)); }
  /* Under the stack as well, so the two are one thing to press. */
  .name {
    display: grid;
    align-content: center;
    /* A long name comes as near the buttons as things in glass are to each other. */
    width: max-content;
    max-width: calc(100% + var(--space-nest));
    height: var(--size-control);
    margin: 0;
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
    /* Starts under the dial: one control, the dial of three, and the gaps between them. */
    inset: calc(var(--space-edge) + 4 * var(--size-control) + 2 * var(--space-gap)) 0 0;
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
  .body.open { pointer-events: auto; }
  .who { display: grid; text-align: center; }
  .answer { display: grid; min-height: var(--size-control); }
  .answer > div { grid-area: 1 / 1; opacity: 0; visibility: hidden; }
  .status { display: grid; justify-items: center; }
</style>
