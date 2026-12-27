<!-- What stands at the foot while several titles are picked: how many, what to do with all of them, and the way out. Goes in the toast layer. -->
<script lang="ts">
  import { Button, Cell, Dialog, Dock, Stack, Swap, type IconName } from '../../coastal';
  import { MOST, type Picks } from './picks.svelte';
  import { mine, type Yours } from './yours.svelte';
  let { picks, above = false }: { picks: Picks; /** Leaves the strip along the bottom free, for the player. */ above?: boolean | number } = $props();
  let sure = $state<'watch' | 'reset'>(), count = $state(0);
  const keeps: { what: keyof Yours; icon: IconName; label: string }[] = [{ what: 'saved', icon: 'bookmark', label: 'Kept for later' }, { what: 'collected', icon: 'collection', label: 'Collection' }, { what: 'liked', icon: 'heart', label: 'Liked' }];
  // What a question says stays as it was asked while it goes.
  const ask = (what: typeof sure) => { count = picks.count; sure = what; };
  const run = () => { if (sure === 'watch') picks.each((id) => mine.watched(id)); else picks.each({ left: undefined, behind: undefined }); sure = undefined; };
</script>

{#snippet actions()}
  {#each keeps as { what, icon, label } (what)}
    {#snippet both()}
      <Cell icon="plus" label={`Add to ${label}`} onclick={() => picks.each({ [what]: true })} />
      <Cell icon="close" label={`Remove from ${label}`} onclick={() => picks.each({ [what]: false })} />
    {/snippet}
    <Cell {icon} {label} menu={both} />
  {/each}
  {#if picks.tracked}
    <Cell icon="check" label="Mark as watched" opens onclick={() => ask('watch')} />
    <Cell icon="rewind" label="Forget your place" danger opens onclick={() => ask('reset')} />
  {/if}
{/snippet}

<Dock at="bottom" {above}>
  <Swap fit stands="middle" id={picks.on ? 'picking' : undefined} what={picks.on || undefined}>
    {#snippet children()}
      <Stack across>
        <Button label={picks.busy ? 'Updating' : picks.full ? `${picks.count} selected, the most at once` : `${picks.count} selected`} busy={picks.busy} />
        <Button icon="more" label="Actions" menu={actions} disabled={!picks.count || picks.busy} />
        <Button bare icon="close" label="Stop selecting" disabled={picks.busy} onclick={picks.stop} />
      </Stack>
    {/snippet}
  </Swap>
</Dock>
<Dialog bind:open={() => !!sure, (is) => { if (!is) sure = undefined; }} alert title={sure === 'reset' ? `Forget your place in ${count} ${count === 1 ? 'title' : 'titles'}?` : `Mark ${count} ${count === 1 ? 'title' : 'titles'} as watched?`}
  message={sure === 'reset' ? 'Each starts from the beginning again. What you watched and your history stay.' : 'All of a series or a collection counts. What you watched before stays in your history.'}>
  {#snippet actions()}<Button label="Cancel" onclick={() => (sure = undefined)} /><Button tinted danger={sure === 'reset'} label={sure === 'reset' ? 'Forget' : 'Mark as watched'} onclick={run} />{/snippet}
</Dialog>
