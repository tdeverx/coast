<!-- Four digits, or as many as a code has, each in a piece of glass, hidden as you type or not. The next one to fill is lit. It says when all of them are there. -->
<script lang="ts">
  import { tick } from 'svelte';
  import Swap from '../materials/Swap.svelte';
  import Surface from './Surface.svelte';
  import Dot from './Dot.svelte';
  import Text from './Text.svelte';
  // by hand: a PIN has four digits
  let { label, size = 'row', many = 4, sent = false, onfull }: {
    /** For a screen reader. */
    label: string;
    /** As high as a row, or as a control where it takes the place of one. */
    size?: 'control' | 'row';
    /** How many digits: four for a PIN, six for a code. */
    many?: 4 | 6;
    /** A code that was sent or that an app shows, good for one time only. So it can be read as it is typed, and the browser fills it in from a message. */
    sent?: boolean;
    /** All of them are typed. It keeps them until this is done checking, then starts over. */
    onfull: (digits: string) => Promise<unknown>;
  } = $props();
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
  /** What has only just been asked for cannot have the keyboard before the page has changed. */
  export async function focus() {
    await tick();
    field?.focus({ preventScroll: true });
  }
</script>

<label class="pin" data-size={size}>
  <!-- by hand: as many as a code has, and fewer for a PIN -->
  {#each [0, 1, 2, 3, 4, 5].slice(0, many) as place (place)}<div class="place"><Surface material="glass" {size} pointed={typing && digits.length === place}><Swap fit={false} what={digits.length > place ? (sent ? digits[place] : 'typed') : undefined}>{#snippet children(digit)}<div class="dot">{#if sent}<Text role="title" counts>{digit}</Text>{:else}<Dot full />{/if}</div>{/snippet}</Swap></Surface></div>{/each}
  <input bind:this={field} type={sent ? 'text' : 'password'} inputmode="numeric" autocomplete={sent ? 'one-time-code' : 'off'} aria-label={label} oninput={type} onfocus={() => (typing = true)} onblur={() => (typing = false)} />
</label>

<style>
  .pin { position: relative; display: flex; justify-content: center; gap: var(--space-nest); width: max-content; max-width: 100%; margin-inline: auto; cursor: text; pointer-events: auto; }
  /* A code gives up some of its width where a side is too narrow for six. */
  .place { flex: 0 1 var(--height-row); min-width: 0; }
  [data-size='control'] > .place { flex-basis: var(--size-control); }
  .dot { display: grid; align-content: center; justify-items: center; height: 100%; }
  /* Over the glass, so a press anywhere on it gets here. The lit one shows where the keyboard is. */
  input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; padding: 0; border: 0; outline: 0; background: none; color: transparent; caret-color: transparent; }
</style>
