<!-- The page of a game, and everything there is to get in it: its picture, with a piece for each. -->
<script lang="ts">
  import { Button, Card, Cell, Cells, Hero, Mosaic, Page, Section, Stack, Text } from '../../coastal';
  import { friends } from '../friends/who';
  import { useCore } from './core.svelte';
  import { gameHero } from './heroes';
  import { gameOf, games, genreOf, hours, prizesOf, since, workGame } from './media';
  import Work from './Work.svelte';
  let { as, id }: { as: 'game' | 'prizes'; id?: string } = $props();
  const core = useCore(), game = $derived(gameOf(id)), prizes = $derived(prizesOf(game)), have = $derived(prizes.filter(({ done }) => done)), open = $derived(prizes.filter(({ done }) => !done));
  const mine = $derived([...(game.hours ? [{ icon: 'clock' as const, label: 'Played', value: hours(game.hours) }, { icon: 'calendar' as const, label: 'Last played', value: since(game.days) }] : []), { icon: 'gamepad' as const, label: game.hours ? 'Still to go, about' : 'Takes about', value: hours(game.left) }]);
  const like = $derived([...games].filter((one) => one.id !== game.id).sort((one, other) => Number(genreOf(games, other.id) === genreOf(games, game.id)) - Number(genreOf(games, one.id) === genreOf(games, game.id))).slice(0, 10));
  /** The one that was pressed stays, until another is pressed. What a pointer goes over is only looked at. */
  let picked = $state<number>(), near = $state<number>(), page = $state<ReturnType<typeof Page>>();
  const says = $derived(prizes[near ?? picked ?? -1]);
  const pick = (id: string) => { picked = Number(id); near = undefined; page?.top(); };
</script>

{#snippet actions()}<Button material="clear" icon="gamepad" label="Play on Steam" onclick={() => {}} /><Button bare material="none" icon="bookmark" label="Later" onclick={() => {}} />{/snippet}
{#snippet hero()}<Hero {actions} titles={[gameHero(game)]} />{/snippet}

{#if as === 'game'}
  <Page {hero}>
    <Section title="Your time in it" list><Cells label="Your time in it">{#each mine as { icon, label, value } (label)}<Cell {icon} {label} {value} />{/each}</Cells></Section>
    <Section title={`${have.length} of ${prizes.length} achievements`} href={`#prizes-${game.id}`} list="whole"><Mosaic art={game.wide} pieces={prizes} onpick={() => core.go({ page: 'prizes', id: game.id })} /></Section>
    <Section title="Friends who play it" steps>{#each friends.slice(0, 6) as { name, art }, i (name)}<Card shape="circle" caption {name} {art} line={['Playing now', '41 hours', '22 hours', 'Finished it', '6 hours', '1 hour'][i]} onclick={() => {}} />{/each}</Section>
    <Section title="More like it" steps>{#each like as one (one.id)}<Work work={workGame(one, String(one.year))} />{/each}</Section>
  </Page>
{:else}
  {#snippet row(one: (typeof prizes)[number])}<Cell icon={one.done ? 'trophy' : 'key'} label={one.name} line={one.line} pressed={Number(one.id) === picked} onclick={() => pick(one.id)} />{/snippet}
  <Page bind:this={page}>
    <Section title={`${have.length} of ${prizes.length} in ${game.name}`} alone list="whole"><Stack>
      <Mosaic art={game.wide} pieces={prizes} bind:at={near} onpick={(to) => { picked = to; }} />
      <Stack center gap="tight"><Text role="title">{says?.name ?? `${have.length} of ${prizes.length} in`}</Text><Text quiet>{says ? `${says.done ? 'You have it' : 'Not yet'}. ${says.line}` : 'Every one you get shows a piece'}</Text></Stack>
    </Stack></Section>
    {#if open.length}<Section title="Still to get" list>{#each open as one (one.id)}{@render row(one)}{/each}</Section>{/if}
    {#if have.length}<Section title="You have these" list>{#each have as one (one.id)}{@render row(one)}{/each}</Section>{/if}
  </Page>
{/if}
