<!-- Why something fits someone, or does not: what speaks for it and against it, each to be corrected right there, and what the number adds up from. -->
<script lang="ts">
  import { Button, Cell, Cells, Empty, Stack, Waiting } from 'coastal';
  import { untrack } from 'svelte';
  import { api } from '#lib/ui/client.js';
  import { createResource } from '#lib/ui/resource.svelte.js';
  import { partsOf, tastePath, unscored, type Match } from '../card/asks/words';
  import type { Made } from '../card/badges';
  import Answers from './Answers.svelte';
  import { signOf, taste, turnsDown, type About } from './taste.svelte';
  import { sidesOf } from './words';
  let { about, onless }: { about: About; /** On to what they want less of, once they said no. */ onless: () => void } = $props();
  const kind = $derived(about.kind as Made), answer = createResource<{ match: Match | null }>({ match: null });
  const work = () => answer.load((signal) => api(tastePath(about.id, kind, false), undefined, 'GET', { signal }));
  $effect(() => { void taste.revision; void taste.publication; void taste.settled; void about.id; untrack(() => { void work(); void taste.look(); void taste.read(); }); });
  $effect(() => answer.dispose);
  const match = $derived(answer.data.match), sides = $derived(sidesOf(match && 'reasons' in match ? match.reasons ?? [] : [])), parts = $derived(match ? partsOf(match, kind) : []);
  const no = async () => { await taste.refuse(about, false); if (taste.isNot(about.id)) onless(); };
</script>

{#snippet lines(all: typeof sides.good)}
  {#each all as { key, trait, name, short, line } (key ?? trait)}
    {#if trait}
      {#snippet menu()}<Cell heading label={name} /><Answers what={{ trait, name }} />{/snippet}
      <Cell icon={signOf(trait)} label={short} {line} long {menu} />
    {:else}<Cell icon="sparkle" label={short} {line} long />{/if}
  {/each}
{/snippet}

{#if !answer.ready}
  {#if answer.error}<Empty sky="fog" title="This didn’t load" line={answer.error}><Button material="clear" icon="retry" label="Try again" onclick={() => void work()} /></Empty>{:else}<Waiting as="tiles" />{/if}
{:else}<Stack>
  {#if match?.score == null}<Empty icon="sparkle" title="No match yet" line={unscored(match, kind)} />
  {:else}<Cells label="Match"><Cell icon="sparkle" label="Your match" value={`${match.score}%`} hint={'pending' in match && match.pending ? 'Updating your match…' : '50% is neutral'} /></Cells>{/if}
  {#if sides.good.length}<Cells title="Speaks for it">{@render lines(sides.good)}</Cells>{/if}
  {#if sides.bad.length}<Cells title="Speaks against it">{@render lines(sides.bad)}</Cells>{/if}
  {#if turnsDown(about.kind)}<Cells label="What to do about it">
    {#if taste.isNot(about.id)}<Cell icon="undo" label="Suggest it again" onclick={() => void taste.allow(about.id)} />{:else}<Cell icon="eyeOff" label="Not interested" opens onclick={() => void no()} />{/if}
  </Cells>{/if}
  {#if parts.length}{#snippet sums()}{#each parts as { id, label, value, line } (id)}<Cell {label} {value} {line} />{/each}{/snippet}
    <Cells label="The number"><Cell icon="list" label="Adds up from" details={sums} /></Cells>{/if}
</Stack>{/if}
