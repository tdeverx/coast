<!-- One private answer. Picking it again takes it back. -->
<script lang="ts">
  import { Cell, Divider } from 'coastal';
  import { answers, taste, turnsDown, type About, type What } from './taste.svelte';
  import type { Said } from '#lib/social/taste-said.js';
  let { what }: { what: What | About } = $props();
  const now = $derived(taste.choice(what));
  function pick(value: Said) {
    if ('trait' in what) taste.tell(what, value === now ? undefined : value);
    else void taste.answer(what.id, value === now ? null : value, value === now ? value : undefined);
  }
  function turn() {
    if ('id' in what) void (now === 'not' ? taste.allow(what.id) : taste.refuse(what));
  }
</script>

{#each answers as { value, label, icon } (value)}<Cell {icon} {label} pressed={now === value} onclick={() => pick(value)} />{/each}
{#if 'id' in what && turnsDown(what.kind)}
  <Divider />
  <Cell icon="eyeOff" label="Not interested" pressed={now === 'not'} onclick={turn} />
{/if}
