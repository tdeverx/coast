<!-- After turning one title down: what they could want less of, and how many other suggestions go with it. Nothing is said for them. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Cell, Cells, Empty, Stack, Waiting } from 'coastal';
  import type { TasteOffer } from '#lib/social/taste-page.js';
  import { api } from '#lib/ui/client.js';
  import { createResource } from '#lib/ui/resource.svelte.js';
  import { signOf, taste, type About } from './taste.svelte';
  import { goneSays } from './words';
  let { about }: { about: About } = $props();
  const answer = createResource<{ offers: TasteOffer[] }>({ offers: [] });
  const load = () => answer.load((signal) => api(`profile/taste/less?${new URLSearchParams({ workId: about.id })}`, undefined, 'GET', { signal }));
  $effect(() => { void about.id; untrack(() => void load()); });
  $effect(() => answer.dispose);
  const flip = ({ trait, name }: TasteOffer) => taste.tell({ trait, name }, (taste.how(trait) ?? 0) < 0 ? undefined : -1);
</script>

{#if !answer.ready}
  {#if answer.error}<Empty sky="fog" title="This didn’t load" line={answer.error}><Button material="clear" icon="retry" label="Try again" onclick={() => void load()} /></Empty>{:else}<Waiting as="tiles" />{/if}
{:else if answer.data.offers.length}<Stack>
  <Cells title="Less like this" message="Only if you want. The title itself is gone already.">
    {#each answer.data.offers as one (one.trait)}<Cell icon={signOf(one.trait)} label={`Less ${one.word}`} line={goneSays(one.gone)} pressed={(taste.how(one.trait) ?? 0) < 0} onclick={() => flip(one)} />{/each}
  </Cells>
</Stack>
{:else}<Empty icon="eyeOff" title="It is gone" line="Coast knows too little about it to suggest less like it." />{/if}
