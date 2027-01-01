<!-- What is in the mix and how it goes, in the sidebar. -->
<script lang="ts">
  import { Button, Card, Cell, Cells, Picker, Section, Stack, Switch } from '../../coastal';
  import { clock, type Kept, type Mix } from './mix.svelte';
  import type { Often } from '../../src/lib/mix/order';
  let { mix, onadd, onplay }: { mix: Mix; onadd: () => void; onplay: () => void } = $props();
  const many = (of: number, one: string) => `${of} ${one}${of === 1 ? '' : 's'}`;
  const line = ({ kind, waits, parts }: Kept) => (kind === 'movie' ? 'Movie' : waits ? `Season ${waits} later` : many(new Set(parts.map(({ season }) => season)).size, 'season'));
  const often = [{ value: 'never', label: 'Never' }, { value: 'sometimes', label: 'Now and then' }, { value: 'often', label: 'Often' }];
</script>

{#snippet shuffle()}<Button bare icon="shuffle" label="Shuffle what comes next" onclick={mix.shuffle} />{/snippet}
{#snippet add()}<Button bare icon="plus" label="Add to your mix" onclick={onadd} />{/snippet}
<Stack>
  <Section title="Up next" end={shuffle}>{#each mix.times.slice(0, 6) as { one, from }, i (one.id)}<Card shape="wide" caption name={one.name} art={one.art} line={i ? (mix.way === 'live' ? `${clock(from, mix.now)}, ${one.which.split('  ')[0]}` : one.which) : 'Where you left off'} onclick={i ? undefined : onplay} />{/each}</Section>
  <Cells title="How it goes" message={mix.tells ? 'Anywhere else, this can move what you are watching back to an old episode. In Coast it never does.' : 'Counts as watched in Coast. Your progress stays where it is.'} state={mix.tells ? 'wrong' : undefined}>
    <Picker icon="film" label="Movies in between" options={often} bind:value={() => mix.often, (to) => mix.set(to as Often)} />
    <Cell icon="link" label="Tell Trakt and Jellyfin too"><Switch label="Tell Trakt and Jellyfin too" bind:on={mix.tells} /></Cell>
  </Cells>
  <Section title="In your mix" list="cards" end={add}>{#each mix.kept as one (one.id)}<Card caption name={one.name} art={one.tall} line={line(one)}>{#snippet menu()}{#if one.waits}<Cell icon="clock" label={`Season ${one.waits} joins once you finish it`} disabled />{/if}<Cell icon="close" label="Take out of your mix" disabled={mix.kept.length < 2} onclick={() => mix.flip(one.id)} />{/snippet}</Card>{/each}</Section>
</Stack>
