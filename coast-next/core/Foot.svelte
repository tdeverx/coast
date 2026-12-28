<!-- What belongs to this page alone, in the middle of the foot. Always in the same place, and nothing is there where there is nothing to choose. -->
<script lang="ts">
  import { Button, Cell, Dock, Group, Segmented, Stack, Surface, Swap, screen } from '../../coastal';
  import { chosen, type Setting } from '../../src/next/narrow';
  import type { View } from '../progress/views';
  import { useCore } from './core.svelte';
  const core = useCore();
  const orders = [{ value: 'title', label: 'A to Z' }, { value: 'added', label: 'Newest' }, { value: 'year', label: 'Year' }, { value: 'long', label: 'Length' }, { value: 'stars', label: 'Stars' }];
  /** On a phone what is chosen least is only in the filter. */
  const ordersHere = $derived(orders.filter(({ value }) => !screen.phone || value !== 'long'));
  const which = $derived.by(() => {
    const { page } = core.at;
    if (page === 'upcoming') return 'upcoming';
    if (page === 'progress') return 'progress';
    if (page === 'genre' || page === 'studio' || page === 'person') return 'whole';
    if (page === 'cast') return 'cast';
    if (page === 'lists') return 'lists';
    if (page === 'list') return 'list';
    return core.isLibrary ? core.foot : undefined;
  });
  const shown = $derived(!!which && !core.picks.on && !(screen.phone && core.searching) && !(screen.narrow && core.hub));
  const any = () => { const { inGrid } = core; if (inGrid.length) core.open(inGrid[Math.floor(Math.random() * inGrid.length)]!.id); };
  const short = (setting: Setting) => { const { label, short } = chosen(setting); const text = short ?? label; return text; };
</script>

{#snippet shuffle()}<Button bare icon="shuffle" label="Any of these" onclick={any} />{/snippet}
{#snippet word(setting: Setting)}
  {#snippet choices()}{#each setting.choices as { value, label } (value)}<Cell {label} pressed={setting.value === value} one onclick={() => setting.set(value)} />{/each}{/snippet}
  <Button material="none" label={short(setting)} menu={choices} />
{/snippet}

<Dock at="bottom" wide {shown}>
  <Swap id={which} what={which}>{#snippet children(which)}<Stack center><Group>
    {#if which === 'upcoming'}<Segmented label="See it as" options={[{ value: 'upcoming', label: 'Upcoming' }, { value: 'guide', label: 'Guide' }]} bind:value={() => core.coming, (to) => { core.coming = to as 'guide'; scrollTo({ top: 0, behavior: 'instant' }); }} />{#if core.coming === 'guide' && core.away}<Button icon="clock" label="Now" onclick={() => core.toNow()} />{/if}
    {:else if which === 'progress'}<Segmented label="Progress" options={core.parts} bind:value={() => core.part, (to) => { core.part = to as View; }} />
    {:else if which === 'whole'}
      <Segmented label="See it as" options={[{ value: 'rows', label: 'Rows' }, { value: 'all', label: 'All' }]} bind:value={() => core.wholeNow, (to) => { core.whole = { ...core.whole, [core.at.page]: to as 'rows' | 'all' }; scrollTo({ top: 0, behavior: 'instant' }); }} />
    {:else if which === 'cast'}<Segmented label="Who" options={[{ value: 'cast', label: 'Cast' }, { value: 'crew', label: 'Crew' }]} bind:value={core.crew} />
    {:else if which === 'lists'}<Button icon="plus" label="New list" onclick={() => {}} />
    {:else if which === 'list'}{@render shuffle()}
    {:else if which === 'order'}<Segmented label="Order" options={ordersHere} bind:value={() => core.saidNow.order, (to) => { core.say({ order: to as 'title' }); scrollTo({ top: 0, behavior: 'instant' }); }} />{@render shuffle()}
    {:else if which === 'types'}<Segmented label="Library" options={[{ value: 'movies', label: 'Movies' }, { value: 'shows', label: 'Shows' }, { value: 'music', label: 'Music', disabled: true }, { value: 'books', label: 'Books', disabled: true }, { value: 'games', label: 'Games', disabled: true }]} bind:value={() => core.at.page, (to) => core.go({ page: to as 'movies' })} />{@render shuffle()}
    {:else}<Surface material="glass" shape="round" fit>{#each core.settings.filter(({ key }) => core.atFoot.includes(key)) as setting (setting.key)}{@render word(setting)}{/each}</Surface>{@render shuffle()}{/if}
  </Group></Stack>{/snippet}</Swap>
</Dock>
