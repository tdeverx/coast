<!-- Four digits, hidden as you type. It says when all four are there. -->
<script lang="ts">
  import { tick } from 'svelte';
  import Swap from '../materials/Swap.svelte';
  import Surface from './Surface.svelte';
  import Text from './Text.svelte';
  let { label, onfull }: {
    /** For a screen reader. */
    label: string;
    /** All four are typed. It keeps them until this is done checking, then starts over. */
    onfull: (digits: string) => Promise<unknown>;
  } = $props();
  const places = [0, 1, 2, 3];
  let busy = false, digits = $state(''), field = $state<HTMLInputElement>();
  async function type() {
    if (busy) return void (field && (field.value = digits));
    digits = (field?.value ?? '').replace(/\D/g, '').slice(0, places.length);
    if (field) field.value = digits;
    if (digits.length < places.length) return;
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

<label class="pin">
  <input bind:this={field} type="password" inputmode="numeric" autocomplete="off" aria-label={label} oninput={type} />
  {#each places as place (place)}<Surface shape="circle"><Swap what={digits.length > place ? '•' : undefined}>{#snippet children(dot)}<Text role="title">{dot}</Text>{/snippet}</Swap></Surface>{/each}
</label>

<style>
  .pin { position: relative; display: flex; justify-content: center; gap: var(--space-nest); width: max-content; margin-inline: auto; border-radius: var(--radius-round); cursor: text; pointer-events: auto; }
  input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; padding: 0; border: 0; border-radius: inherit; background: none; color: transparent; caret-color: transparent; }
</style>
