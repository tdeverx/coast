<!-- What stands at the foot while several titles are picked: how many, what to do with all of them, and the way out. -->
<script lang="ts">
  import { Button, Cell, Dock, Stack, Swap, screen, type IconName } from 'coastal';
  import { untrack } from 'svelte';
  import { api } from '#lib/ui/client.js';
  import { createResource } from '#lib/ui/resource.svelte.js';
  import type { Relationship } from '#lib/ui/relationships.js';
  import { asker } from '../ask.svelte';
  import { picks } from './picks.svelte';
  import { many } from '../when';
  let { above = false }: { /** Leaves the strip along the bottom free, for the player. */ above?: boolean | number } = $props();
  const keeps: { what: Exclude<Relationship, 'queued'>; icon: IconName; label: string }[] = [{ what: 'watchlist', icon: 'bookmark', label: 'Kept for later' }, { what: 'collected', icon: 'collection', label: 'Collection' }];
  const pins = createResource<{ pinned: boolean } | undefined>(undefined);
  $effect(() => {
    const ids = picks.ids;
    if (picks.busy) return;
    untrack(() => {
      pins.replace(undefined);
      if (ids.length) void pins.load(signal => api(`profile/pins?ids=${ids.join(',')}`, undefined, 'GET', { signal }));
    });
  });
  $effect(() => pins.dispose);
  const titles = (count: number) => many(count, 'title');
  const watch = () => { asker.now = { title: `Mark ${titles(picks.count)} as watched?`, message: 'All of a show or a collection counts. What you watched before stays in your history.', yes: 'Mark as watched', run: () => void picks.watched() }; };
  const forget = () => { asker.now = { title: `Forget your place in ${titles(picks.count)}?`, message: 'Each starts from the beginning again. What you watched and your history stay.', yes: 'Forget', danger: true, run: () => void picks.forget() }; };
</script>

{#snippet actions()}
  {#each keeps as { what, icon, label } (what)}
    {#snippet both()}
      <Cell icon="plus" label={`Add to ${label}`} onclick={() => picks.keep(what, true)} />
      <Cell icon="close" label={`Remove from ${label}`} onclick={() => picks.keep(what, false)} />
    {/snippet}
    <Cell {icon} {label} menu={both} />
  {/each}
  {#if picks.tracked}
    <Cell icon="check" label="Mark as watched" opens onclick={watch} />
    <Cell icon="rewind" label="Forget your place" danger opens onclick={forget} />
  {/if}
{/snippet}

<Dock at="bottom" {above}>
  <Swap fit stands="middle" id={picks.on ? 'picking' : undefined} what={picks.on || undefined}>
    {#snippet children()}
      <!-- On a phone all four stand beside each other too, so there the words are as few as they can be. -->
      <Stack across gap={screen.narrow ? 'nest' : undefined}>
        <Button label={picks.busy ? 'Updating' : picks.full ? (screen.narrow ? `${picks.count}, the most` : `${picks.count} selected, the most at once`) : `${picks.count} selected`} busy={picks.busy} />
        <Button bare icon="pin" label="Pin" pressed={!!pins.data?.pinned} whenOn={{ label: 'Pinned' }} disabled={!pins.data || picks.busy}
          onclick={() => picks.keep('favourite', !pins.data?.pinned)} />
        <Button bare={screen.narrow} icon="more" label="Actions" menu={actions} disabled={!picks.count || picks.busy} />
        <Button bare icon="close" label="Stop selecting" onclick={picks.stop} />
      </Stack>
    {/snippet}
  </Swap>
</Dock>
