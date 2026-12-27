<!-- Four digits, or as many as a code has, each in a piece of glass, hidden as you type or not. The next one to fill is lit. It says when all of them are there.
  With a `button` it is one before it is asked for, as wide as all of it: the glass splits into the pieces, and they flow back into it. -->
<script lang="ts">
  import { tick } from 'svelte';
  import Group from '../materials/Group.svelte';
  import Swap from '../materials/Swap.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import Stack from '../layout/Stack.svelte';
  import Surface from './Surface.svelte';
  import Dot from './Dot.svelte';
  import Icon, { type IconName } from './Icon.svelte';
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
    /** The button it is until it `asks`. What a press on it does is up to you: ask, or go on for whoever has no PIN. */
    button?: { label: string; icon?: IconName; onclick: () => void };
    /** With `button`: it has split into its pieces and can be typed in. Off, they are one button again. */
    asks?: boolean;
    /** As wide as there is room, and the pieces share it. */
    wide?: boolean;
    /** All of them are typed. It keeps them until this is done checking, then starts over. */
    onfull: (digits: string) => Promise<unknown>;
  } = $props();
  const { share } = useMotion();
  let one = $state<HTMLElement>();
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
{#snippet places(from: number)}{#each [0, 1, 2, 3, 4, 5].slice(from, many) as place (place)}<div class="place"><Surface material="glass" {size} connected={button && !asks} from={one} pointed={typing && digits.length === place}>{@render digit(place)}</Surface></div>{/each}{/snippet}

<div class="pin" class:wide data-size={size}>
  {#if button}
    <Group>
      <!-- The button turns into the first piece, and the others split off it. by hand: a code has six -->
      <div class="place"><div class="one" class:six={many === 6} {@attach share('--whole', () => !asks)}><Surface material="glass" {size} shape={asks ? 'corner' : 'round'} holds tinted={!asks} pointed={asks && typing && !digits.length} label={button.label} bind:element={one} onclick={asks ? undefined : button.onclick}>
        <Swap fit={false} id={asks ? 'digit' : 'button'} what={{ label: button.label, icon: button.icon, split: asks }}>{#snippet children({ label, icon, split })}{#if split}{@render digit(0)}{:else}<div class="says"><Stack across gap="nest">{#if icon}<Icon name={icon} size={size === 'row' ? 'large' : 'normal'} />{/if}<Text>{label}</Text></Stack></div>{/if}{/snippet}</Swap>
      </Surface></div></div>
      {@render places(1)}
    </Group>
  {:else}{@render places(0)}{/if}
  <input bind:this={field} inert={!asks} type={sent ? 'text' : 'password'} inputmode="numeric" autocomplete={sent ? 'one-time-code' : 'off'} aria-label={label} oninput={type} onfocus={() => (typing = true)} onblur={() => (typing = false)} />
</div>

<style>
  .pin { position: relative; display: flex; justify-content: center; gap: var(--space-nest); width: max-content; max-width: 100%; margin-inline: auto; cursor: text; pointer-events: auto; }
  /* A code gives up some of its width where a side is too narrow for six. */
  .place { position: relative; flex: 0 1 var(--height-row); min-width: 0; }
  [data-size='control'] > .place { flex-basis: var(--size-control); }
  .wide { width: 100%; }
  .wide .place { flex: 1; }
  .pin > :global(.coastal-group) { width: 100%; }
  .place > :global([data-lg-piece]) { width: 100%; }
  /* Whole it reaches over the places of all the others, up to the end of the last. */
  .one { --whole: 0; position: relative; width: calc(100% + var(--whole) * 3 * (100% + var(--space-nest))); } /* by hand: a PIN has three more */
  .six { width: calc(100% + var(--whole) * 5 * (100% + var(--space-nest))); } /* by hand: a code has five */
  .says { display: grid; align-content: center; justify-content: center; height: 100%; white-space: nowrap; }
  .dot { display: grid; align-content: center; justify-items: center; height: 100%; }
  /* Over the glass, so a press anywhere on it gets here. The lit one shows where the keyboard is. */
  input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; padding: 0; border: 0; outline: 0; background: none; color: transparent; caret-color: transparent; }
</style>
