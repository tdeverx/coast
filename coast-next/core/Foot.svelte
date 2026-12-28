<!-- What belongs to this page alone, in the middle of the foot. Always in the same place, and nothing is there where there is nothing to choose. -->
<script lang="ts">
  import { Button, Cell, Divider, Dock, Group, Segmented, Stack, Surface, Swap, screen } from '../../coastal';
  import { chosen, type Setting } from '../../src/next/narrow';
  import type { View } from '../progress/views';
  import { useCore } from './core.svelte';
  import { usePlays } from './plays.svelte';
  const core = useCore(), plays = usePlays();
  const orders = [{ value: 'title', label: 'A to Z' }, { value: 'added', label: 'Newest' }, { value: 'year', label: 'Year' }, { value: 'long', label: 'Length' }, { value: 'stars', label: 'Stars' }];
  /** On a phone what is chosen least is only in the filter. */
  const ordersHere = $derived(orders.filter(({ value }) => !screen.phone || value !== 'long'));
  /** Everything else the page can be set to, behind one button. */
  const filters = $derived(core.narrow.length > 0), words = $derived(screen.phone ? '' : core.words);
  const which = $derived.by(() => {
    const { page } = core.at;
    if (core.isFeed || page === 'guide') return 'for-you';
    if (page === 'progress') return 'progress';
    if (core.medium) return core.foot === 'types' ? 'types' : 'whole';
    if (page === 'genre' || page === 'studio' || page === 'person') return 'whole';
    if (page === 'cast') return 'cast';
    if (page === 'lists') return 'lists';
    if (page === 'list') return 'list';
    return core.isLibrary ? core.foot : filters ? 'filter' : undefined;
  });
  const shown = $derived(!!which && !core.picks.on && !(screen.phone && core.searching) && !(screen.narrow && core.hub) && !plays.playback.whole);
  const flip = (to: 'rows' | 'all') => { core.whole = { ...core.whole, [core.at.page]: to }; scrollTo({ top: 0, behavior: 'instant' }); };
  const any = () => { const { inGrid } = core; if (inGrid.length) core.open(inGrid[Math.floor(Math.random() * inGrid.length)]!.id); };
  const short = (setting: Setting) => { const { label, short } = chosen(setting); const text = short ?? label; return text; };
</script>

{#snippet shuffle()}<Button bare icon="shuffle" label="Any of these" onclick={any} />{/snippet}
{#snippet choicesOf(setting: Setting)}{#each setting.choices as { value, label } (value)}<Cell {label} pressed={setting.value === value} one onclick={() => setting.set(value)} />{/each}{/snippet}
{#snippet all()}
  {#if core.narrow.length === 1}{@render choicesOf(core.narrow[0]!)}
  {:else}{#each core.narrow as setting (setting.key)}{#snippet choices()}{@render choicesOf(setting)}{/snippet}<Cell icon={setting.icon} label={setting.label} value={chosen(setting).label} menu={choices} />{/each}
    {#if core.set}<Divider /><Cell icon="refresh" label="Back to normal" onclick={() => core.clear()} />{/if}{/if}
{/snippet}
{#snippet filter()}{#if filters}<Button bare={!words} icon="sliders" label={words ? words[0]!.toUpperCase() + words.slice(1) : 'Filter'} pressed={core.set} menu={all} />{/if}{/snippet}
{#snippet word(setting: Setting)}
  {#snippet choices()}{@render choicesOf(setting)}{/snippet}
  <Button material="none" label={short(setting)} menu={choices} />
{/snippet}

<Dock at="bottom" wide {shown}>
  <Swap id={which} what={which}>{#snippet children(which)}<Stack center><Group>
    {#if which === 'for-you'}<Segmented label="What it is about" options={[{ value: 'for-you', label: 'For You' }, { value: 'discover', label: 'Discover' }, { value: 'later', label: 'Later' }, { value: 'guide', label: 'Guide' }]} bind:value={() => core.at.page, (to) => core.go({ page: to as 'guide' })} />{#if core.at.page === 'guide' && core.away}<Button icon="clock" label="Now" onclick={() => core.toNow()} />{/if}
    {:else if which === 'progress'}<Segmented label="Progress" options={core.parts} bind:value={() => core.partNow, (to) => { core.part = to as View; }} />
    {:else if which === 'whole'}
      <Segmented label="See it as" options={[{ value: 'rows', label: 'Rows' }, { value: 'all', label: 'All' }]} bind:value={() => core.wholeNow, (to) => flip(to as 'all')} />
    {:else if which === 'cast'}<Segmented label="Who" options={[{ value: 'cast', label: 'Cast' }, { value: 'crew', label: 'Crew' }]} bind:value={core.crew} />
    {:else if which === 'lists'}<Button icon="plus" label="New list" onclick={() => {}} />
    {:else if which === 'list'}{@render shuffle()}
    {:else if which === 'order'}<Segmented label="Order" options={ordersHere} bind:value={() => core.saidNow.order, (to) => { core.say({ order: to as 'title' }); scrollTo({ top: 0, behavior: 'instant' }); }} />{@render shuffle()}
    {:else if which === 'types'}<Segmented label="Library" options={[{ value: 'movies', label: 'Movies' }, { value: 'shows', label: 'Shows' }, { value: 'music', label: 'Music' }, { value: 'books', label: 'Books' }, { value: 'comics', label: 'Comics' }, { value: 'games', label: 'Games' }]} bind:value={() => core.at.page, (to) => core.go({ page: to as 'movies' })} />{#if core.medium}<Button bare icon={core.wholeNow === 'all' ? 'home' : 'library'} label={core.wholeNow === 'all' ? 'Show as rows' : 'Show all of them'} onclick={() => flip(core.wholeNow === 'all' ? 'rows' : 'all')} />{:else}{@render shuffle()}{/if}
    {:else if which === 'sentence'}<Surface material="glass" shape="round" fit>{#each core.settings.filter(({ key }) => core.atFoot.includes(key)) as setting (setting.key)}{@render word(setting)}{/each}</Surface>{@render shuffle()}{/if}
    {@render filter()}
  </Group></Stack>{/snippet}</Swap>
</Dock>
