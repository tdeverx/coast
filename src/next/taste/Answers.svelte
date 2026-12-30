<!-- One private answer. Picking it again takes it back. -->
<script lang="ts">
  import { Cell, Divider, screen } from 'coastal';
  import { page } from '$app/state';
  import { canOf } from '../card/menu/can';
  import { useHub } from '../hub/hub.svelte';
  import { topicHref } from '../page/facts';
  import { answers, taste, turnsDown, type About, type What } from './taste.svelte';
  import type { Said } from '#lib/social/taste-said.js';
  let { what }: { what: What | About } = $props();
  const hub = useHub();
  const now = $derived(taste.choice(what));
  const href = $derived('trait' in what && canOf(page.data).all && topicHref(what.trait, what.name));
  function pick(value: Said) {
    if ('trait' in what) taste.tell(what, value === now ? undefined : value);
    else void taste.answer(what.id, value === now ? null : value, value === now ? value : undefined);
  }
  function turn() {
    if ('id' in what) void (now === 'not' ? taste.allow(what.id) : taste.refuse(what));
  }
</script>

{#if 'trait' in what && what.picks}
  {@const from = what.trait}
  {@const picks = what.picks}
  {#snippet people()}
    {#each picks as pick (pick.trait)}
      <Cell label={pick.title} value={picks.some(p => p !== pick && p.title === pick.title) ? 'TMDB ' + pick.trait.slice(7) : undefined} onclick={() => taste.choose(from, pick.trait)} />
    {/each}
  {/snippet}
  <Cell icon="user" label="Choose a person" menu={people} />
  <Divider />
{/if}
{#each answers as { value, label, icon } (value)}<Cell {icon} {label} pressed={now === value} onclick={() => pick(value)} />{/each}
{#if href}
  <Divider />
  <Cell icon="layers" label={what.name} {href} onclick={() => { if (screen.narrow) hub.close(); }} />
{/if}
{#if 'id' in what && turnsDown(what.kind)}
  <Divider />
  <Cell icon="eyeOff" label="Not interested" pressed={now === 'not'} onclick={turn} />
{/if}
