<!-- Four digits, or as many as a code has, each in a piece of glass, hidden as you type or not. The next one to fill is lit. It says when all of them are there.
  A `button` can stand in its place for whoever has no PIN: its glass comes apart into the pieces, all at once, and they flow back to the middle. -->
<script lang="ts">
  import { tick, type Snippet } from 'svelte';
  import Group from '../materials/Group.svelte';
  import Swap from '../materials/Swap.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import { resized } from '../materials/resized';
  import Surface from './Surface.svelte';
  import Dot from './Dot.svelte';
  import Text from './Text.svelte';
  // by hand: a PIN has four digits
  let { label, size = 'row', many = 4, sent = false, button, asks = !button, wide = false, onfull }: {
    /** For a screen reader. */
    label: string;
    /** As high as a row, or as a control where it takes the place of one. */
    size?: 'control' | 'row';
    /** How many digits: four for a PIN, six for a code. */
    many?: 4 | 6;
    /** A code that was sent or that an app shows, good for one time only. So it can be read as it is typed, and the browser fills it in from a message. */
    sent?: boolean;
    /** A `Button` that stands there while nothing is asked. Hand it what this gets as `connected` and `from`. */
    button?: Snippet<[connected: boolean, from: HTMLElement | undefined]>;
    /** With `button`: the pieces are there to type in. Off, they are one with the button. */
    asks?: boolean;
    /** As wide as there is room, and the pieces share it. */
    wide?: boolean;
    /** All of them are typed. It keeps them until this is done checking, then starts over. */
    onfull: (digits: string) => Promise<unknown>;
  } = $props();
  const { share } = useMotion();
  let pin = $state<HTMLElement>();
  /** How wide the button is, for each piece's share of it. */
  const measure = (node: HTMLElement) => {
    const glass = node.firstElementChild as HTMLElement;
    return resized(() => pin?.style.setProperty('--across', `${glass.offsetWidth}px`), glass);
  };
  const glassOf = (part: string) => [...(pin?.querySelectorAll<HTMLElement>(`${part} [data-lg-member]`) ?? [])];
  /** The pieces take over from the button while they still cover it, so all of them come apart alike. Left there, it would hold the ones in the middle together. by hand: from where they have all of their size */
  const take = (whole: number) => glassOf('.button')[0]?.toggleAttribute('data-lg-hidden', whole < 0.8);
  /** How many places it stands from the middle, and how many share the button. */
  const stand = (place: number) => (node: HTMLElement) => {
    node.style.setProperty('--off', String(place - (many - 1) / 2));
    node.style.setProperty('--many', String(many));
  };
  let busy = false, typing = $state(false), digits = $state(''), field = $state<HTMLInputElement>();
  async function type() {
    if (busy) return void (field && (field.value = digits));
    digits = (field?.value ?? '').replace(/\D/g, '').slice(0, many);
    if (field) field.value = digits;
    if (digits.length < many) return;
    busy = true;
    await onfull(digits);
    busy = false;
    clear();
  }
  export function clear() {
    digits = '';
    if (field) field.value = '';
  }
  $effect(() => { if (!asks) clear(); });
  /** What has only just been asked for cannot have the keyboard before the page has changed. */
  export async function focus() {
    await tick();
    field?.focus({ preventScroll: true });
  }
</script>

{#snippet digit(place: number)}<Swap fit={false} what={digits.length > place ? (sent ? digits[place] : 'typed') : undefined}>{#snippet children(digit)}<div class="dot">{#if sent}<Text role="title" counts>{digit}</Text>{:else}<Dot full />{/if}</div>{/snippet}</Swap>{/snippet}
<!-- by hand: as many as a code has, and fewer for a PIN -->
{#snippet places()}{#each [0, 1, 2, 3, 4, 5].slice(0, many) as place (place)}<div class="place"><Surface material="glass" {size} pointed={typing && digits.length === place}>{@render digit(place)}</Surface></div>{/each}{/snippet}
<!-- Each is its own share of the button, and all of them come apart at once. by hand: as many as a code has -->
{#snippet shares()}{#each [0, 1, 2, 3, 4, 5].slice(0, many) as place (place)}<div class="place"><div class="share" {@attach stand(place)}><Surface material="glass" connected={false} tinted={!asks} pointed={asks && typing && digits.length === place}>{@render digit(place)}</Surface></div></div>{/each}{/snippet}

<div class="pin" class:wide data-size={size} bind:this={pin}>
  {#if button}<div class="both" {@attach share('--whole', () => !asks, 'push', { hear: take, parts: () => ({ one: glassOf('.button')[0], of: glassOf('.share') }) })}><Group>{@render shares()}<div class="button" {@attach measure}>{@render button(asks, pin)}</div></Group></div>{:else}{@render places()}{/if}
  <input bind:this={field} inert={!asks} type={sent ? 'text' : 'password'} inputmode="numeric" autocomplete={sent ? 'one-time-code' : 'off'} aria-label={label} oninput={type} onfocus={() => (typing = true)} onblur={() => (typing = false)} />
</div>

<style>
  .pin { --across: 0px; position: relative; display: flex; justify-content: center; gap: var(--space-nest); width: max-content; max-width: 100%; margin-inline: auto; cursor: text; pointer-events: auto; }
  /* A code gives up some of its width where a side is too narrow for six. */
  .place { position: relative; flex: 0 1 var(--height-row); min-width: 0; }
  [data-size='control'] .place { flex-basis: var(--size-control); }
  .wide { width: 100%; }
  .wide .place { flex: 1; }
  .both { --whole: 0; position: relative; width: 100%; }
  .both > :global(.coastal-group) { width: 100%; }
  .both .place { --tall: var(--height-row); --place: 100%; width: var(--tall); height: var(--tall); }
  [data-size='control'] .both .place { --tall: var(--size-control); }
  .place > :global([data-lg-piece]) { width: 100%; }
  /* From its share of the button to a place of its own. While the button is whole they are not there: glass in glass would make it thicker than it is. */
  .share {
    --many: 1;
    --off: 0;
    --left: max(0, var(--whole));
    /* by hand: gone in the last fifth of the way */
    --sunk: clamp(0, (var(--whole) - 0.8) * 5, 1);
    --part: calc(var(--across) / var(--many));
    /* Narrower on the way, so every gap opens together. by hand: most at two thirds of the way, so they hang together by a thread until then */
    --pinch: calc(6.75 * var(--left) * (1 - var(--left)) * (1 - var(--left)) * var(--space-gap));
    --full: calc((1 - var(--left)) * var(--place) + var(--left) * var(--part) - var(--pinch));
    --outer-width: calc((1 - var(--sunk)) * var(--full));
    --outer-height: calc((1 - var(--sunk)) * (var(--tall) - var(--left) * (var(--tall) - var(--size-control))));
    position: absolute;
    top: calc((100% - var(--outer-height)) / 2);
    left: calc((100% - var(--outer-width)) / 2 + var(--left) * var(--off) * (var(--part) - 100% - var(--space-nest)));
    width: var(--outer-width);
  }
  .share > :global([data-lg-piece]) { width: 100%; }
  /* In the middle of where they stand. */
  .button { position: absolute; inset: 0; display: grid; align-items: center; justify-items: center; pointer-events: none; }
  .wide .button > :global(*) { width: 100%; }
  .dot { display: grid; align-content: center; justify-items: center; height: 100%; }
  /* Over the glass, so a press anywhere on it gets here. The lit one shows where the keyboard is. */
  input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; padding: 0; border: 0; outline: 0; background: none; color: transparent; caret-color: transparent; }
</style>
