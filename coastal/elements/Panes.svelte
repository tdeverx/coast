<!--
  The whole screen shared out between a few people, each a slice of the picture of their own page. The one pointed at gets more room.
  Picked, it takes all of it, so what someone chose is already the page they come to. On a phone they lie on top of each other.
  Or as a `deck` of cards to pull one out of, or as `pages`, one at a time, to swipe through.
-->
<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import { untrack, type Snippet } from 'svelte';
  import { useMotion } from '../materials/linked.svelte';
  import { resized } from '../materials/resized';
  import { useSpring } from '../materials/spring';
  import { useTurning } from '../materials/turning.svelte';
  import { pointed } from '../materials/pointed';
  import { useAnswer } from '../materials/answer.svelte';
  import Shade from '../materials/Shade.svelte';
  import { motions } from '../tokens/motion';
  import { screen } from '../tokens/screen';
  import type { Person } from './Faces.svelte';
  import Icon from './Icon.svelte';
  import Media from './Media.svelte';
  import Text from './Text.svelte';
  let { people, label, as = 'slices', front = $bindable(), picked, onpick, children }: {
    /** In an order that never changes. `art` is the picture of their page. */
    people: (Person & { art: string })[];
    /** What a screen reader calls them together. */
    label: string;
    as?: 'slices' | 'deck' | 'pages';
    /** On `pages`, the id of the one that is there. */
    front?: string;
    /** The id of the one that has the whole screen. */
    picked?: string;
    onpick: (id: string) => void;
    /** Under the name of the one that is picked, like a PIN. On `pages` of the one that is there. */
    children?: Snippet;
  } = $props();
  const { follow, focus } = useMotion();
  // by hand: next to one with a share of its own, the one pointed at has two. Picked, nobody else has any, so any number does
  const LOOKED = 2, ALL = 4;
  let looked = $state<string>();
  const answers = $derived(new Map(people.map(({ id }) => [id, useAnswer(() => !picked, () => false)])));
  const share = (id: string) => (picked ? (picked === id ? ALL : 0) : looked === id ? LOOKED : 1);
  const looks = (id: string): Attachment<HTMLElement> => (node) => pointed(node, (is) => { if (is) looked = id; else if (looked === id) looked = undefined; });
  const under = (id: string) => (as === 'pages' ? front === id : picked === id);

  // Pages stand below each other. The picture steps back like the page under another one, and a sliver of the next one shows that there is one.
  let box = $state<HTMLElement>(), high = $state(1), sliver = $state(0);
  const place = (id?: string) => Math.max(0, people.findIndex((person) => person.id === id));
  const turning = useTurning({
    start: untrack(() => place(front)), count: () => people.length, along: () => 'y', size: () => high - sliver,
    on: () => as === 'pages' && !picked, steps: () => true, write: paint, lands: (at) => { front = people[at].id; },
  });
  const whole = useSpring('push', untrack(() => Number(!!picked)), paint);
  function paint() {
    if (as !== 'pages' || !box) return;
    const step = high - sliver * (1 - whole.value);
    [...box.children].forEach((node, i) => {
      const at = turning.away(i);
      (node as HTMLElement).style.translate = `0 ${(at * step).toFixed(2)}px`;
      (node.firstElementChild as HTMLElement).style.translate = `0 ${(-at * motions.push.under * high).toFixed(2)}px`;
      // Further off than the next one nobody sees it.
      (node as HTMLElement).style.visibility = Math.abs(at) < 2 ? 'visible' : 'hidden';
    });
  }
  const measure = (node: HTMLElement) => resized(() => { high = node.clientHeight || 1; sliver = parseFloat(getComputedStyle(node).getPropertyValue('--space-section')) || 0; }, node);
  $effect(() => { void [high, sliver, people]; untrack(paint); });
  $effect(() => { const to = Number(!!picked); untrack(() => { if (whole.value !== to) whole.to(to); }); });
  $effect(() => { const id = front; untrack(() => { if (as === 'pages' && turning.away(place(id))) turning.to(place(id)); }); });
  $effect(() => () => whole.stop());
  function press(id: string) {
    if (turning.dragged) return;
    if (as === 'pages' && front !== id) return void (front = id);
    onpick(id);
  }
  function key(event: KeyboardEvent) {
    const step = { ArrowUp: -1, ArrowDown: 1 }[event.key];
    if (as !== 'pages' || picked || !step) return;
    event.preventDefault();
    turning.by(step);
    box?.querySelector<HTMLElement>(`[data-id="${CSS.escape(front ?? '')}"] > button`)?.focus({ preventScroll: true });
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions (what is in it are the controls, this only listens for a drag and the arrows) -->
<div class="panes" class:stacked={as === 'slices' && screen.phone} data-as={as} role="group" aria-label={label} bind:this={box} {@attach measure} onwheel={as === 'pages' ? turning.wheel : undefined} onpointerdown={turning.down} onpointermove={turning.move} onpointerup={turning.up} onpointercancel={turning.up} onkeydown={key}>
  {#each people as { id, name, face, art, lock }, i (id)}
    {@const answer = answers.get(id)!}
    <div class="pane" data-corner={as === 'deck' ? '' : undefined} inert={!!picked && picked !== id} data-id={id} {@attach follow('--share', () => share(id), 'push', '')} {@attach follow('--full', () => Number(picked === id), 'push', '')} {@attach follow('--gone', () => Number(!!picked && picked !== id), 'push', '')} {@attach follow('--lifted', () => Number(!picked && looked === id), 'push', '')} {@attach follow('--place', () => i / people.length, 'push', '')} {@attach looks(id)}>
      <div class="art"><img src={art} alt="" draggable="false" /></div>
      <Shade edge="bottom" />{#if as === 'deck'}<div class="head"><Shade edge="top" /></div>{/if}
      <button type="button" data-tint data-answer={answer.steps || undefined} {@attach answer.watch} aria-label={lock ? `${name}, asks for a PIN` : name} disabled={picked === id} tabindex={as === 'pages' && front !== id ? -1 : 0} onfocus={() => (looked = id)} onblur={() => { if (looked === id) looked = undefined; }} onclick={() => press(id)}></button>
      <div class="who">
        <div class="title"><span class="face"><Media art={face} {name} shape="circle" size="fill" /></span>
        <span class="name"><Text role={as === 'pages' ? 'hero' : 'title'}>{name}</Text>{#if lock}<Icon name="key" size="small" />{/if}</span></div>
        <div class="under" inert={!under(id) || !children} {@attach focus(() => under(id) && !!children)}>{#if under(id)}{@render children?.()}{/if}</div>
      </div>
    </div>
  {/each}
</div>

<style>
  .panes { position: absolute; inset: 0; display: flex; overflow: hidden; pointer-events: auto; }
  .pane { --share: 1; position: relative; flex: max(0, var(--share)) 1 0; min-width: 0; min-height: 0; overflow: hidden; }
  .stacked { flex-direction: column; }
  /* As large as the screen however much of it shows, so more room shows more of it and nothing is stretched. */
  .art { position: absolute; inset: 0; display: grid; grid-template: minmax(0, 1fr) / minmax(0, 1fr); place-items: center; }
  img { display: block; width: 100vw; max-width: none; height: 100svh; object-fit: cover; }
  .pane + .pane::before { content: ''; position: absolute; inset: 0 auto 0 0; width: var(--size-line); background: var(--canvas); }
  .stacked > .pane + .pane::before { inset: 0 0 auto; width: auto; height: var(--size-line); }
  button { position: absolute; inset: 0; margin: 0; padding: 0; border: 0; background: none; cursor: pointer; }
  button:focus-visible { outline-offset: calc(-1 * var(--size-line)); }
  .who { position: absolute; inset: auto 0 var(--space-section); display: grid; grid-template-columns: minmax(0, 1fr); justify-items: center; gap: var(--space-gap); pointer-events: none; }
  .title { display: contents; }
  .face { display: block; width: var(--width-least); height: var(--width-least); }
  .name { display: flex; align-items: center; gap: var(--space-nest); }
  .stacked .who { inset: 0; align-content: center; gap: var(--space-nest); }
  .stacked .face { width: var(--height-row); height: var(--height-row); }
  .stacked .under { min-height: 0; }
  /* Cards that stand on each other, each with its head in sight. The one that is pulled out grows until it is the screen, and the others drop out of it. */
  [data-as='deck'] > .pane {
    --full: 0; --gone: 0; --lifted: 0; --place: 0;
    --flat: calc(1 - clamp(0, var(--full), 1));
    --most: min(100% - 2 * var(--space-edge), var(--width-wide));
    --starts: calc(var(--reach-blur) + var(--space-gap));
    position: absolute;
    top: calc(var(--flat) * (var(--starts) + var(--place) * (100% - var(--starts)) - var(--lifted) * var(--space-gap)));
    left: calc(var(--flat) * (100% - var(--most)) / 2);
    width: calc(var(--most) + (1 - var(--flat)) * (100% - var(--most)));
    height: 100%;
    translate: 0 calc(max(0, var(--gone)) * 100%);
    --corner: calc(var(--flat) * var(--radius));
    border-radius: var(--corner);
  }
  [data-as='deck'] > .pane::before { display: none; }
  [data-as='deck'] .art { place-items: start center; }
  [data-as='deck'] .who {
    --down: calc(1 - var(--flat));
    /* Down there it is its face, the gap and what is under it. */
    --stands: calc(var(--width-least) + var(--space-gap) + var(--height-row));
    inset: calc(var(--space-gap) + var(--down) * (100% - var(--space-gap) - var(--space-section) - var(--stands))) auto auto calc(var(--space-gap) + var(--down) * (100% / 2 - var(--space-gap)));
    translate: calc(var(--down) * -100% / 2);
    width: max-content;
  }
  /* The head of a card, as high as shows of it, so its name reads on any picture. */
  .head { position: absolute; inset: 0 0 auto; height: var(--size-dial); pointer-events: none; }
  [data-as='deck'] .title { display: flex; align-items: center; gap: var(--space-gap); }
  [data-as='deck'] .face { width: calc((1 + var(--down)) * var(--size-control)); height: calc((1 + var(--down)) * var(--size-control)); }
  [data-as='pages'] { touch-action: none; }
  [data-as='pages'] > .pane { position: absolute; inset: 0; }
  /* by hand: the sliver of the next one, and as much clear of it */
  [data-as='pages'] .who { bottom: calc(2 * var(--space-section)); }
  .under { min-height: var(--size-control); opacity: 0; visibility: hidden; }
</style>
