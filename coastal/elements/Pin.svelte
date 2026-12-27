<!-- Four digits, each in a piece of glass, hidden as you type. The next one to fill is lit. It says when all four are there. -->
<script lang="ts">
  import { tick } from 'svelte';
  import Swap from '../materials/Swap.svelte';
  import Surface from './Surface.svelte';
  import Dot from './Dot.svelte';
  let { label, size = 'row', onfull }: {
    /** For a screen reader. */
    label: string;
    /** As high as a row, or as a control where it takes the place of one. */
    size?: 'control' | 'row';
    /** All four are typed. It keeps them until this is done checking, then starts over. */
    onfull: (digits: string) => Promise<unknown>;
  } = $props();
  // by hand: a PIN has four digits
  const LENGTH = 4;
  let busy = false, typing = $state(false), digits = $state(''), field = $state<HTMLInputElement>();
  async function type() {
    if (busy) return void (field && (field.value = digits));
    digits = (field?.value ?? '').replace(/\D/g, '').slice(0, LENGTH);
    if (field) field.value = digits;
    if (digits.length < LENGTH) return;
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
  <!-- by hand: the same four -->
  {#each [0, 1, 2, 3] as place (place)}<div class="place"><Surface material="glass" {size} pointed={typing && digits.length === place}><Swap fit={false} what={digits.length > place ? 'typed' : undefined}>{#snippet children()}<div class="dot"><Dot full /></div>{/snippet}</Swap></Surface></div>{/each}
  <input bind:this={field} type="password" inputmode="numeric" autocomplete="off" aria-label={label} oninput={type} onfocus={() => (typing = true)} onblur={() => (typing = false)} />
</label>

<style>
  .pin { position: relative; display: flex; justify-content: center; gap: var(--space-nest); width: max-content; margin-inline: auto; cursor: text; pointer-events: auto; }
  .place { width: var(--height-row); }
  [data-size='control'] > .place { width: var(--size-control); }
  .dot { display: grid; align-content: center; justify-items: center; height: 100%; }
  /* Over the glass, so a press anywhere on it gets here. The lit one shows where the keyboard is. */
  input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; padding: 0; border: 0; outline: 0; background: none; color: transparent; caret-color: transparent; }
</style>
