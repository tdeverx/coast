<!-- Games. `evening`: all of them, by how much time there is. `game`: the page of one. `picture`: what there is still to get. `draw`: which one tonight. -->
<script lang="ts">
  import { Button, Card, Cell, Cutout, Deck, Hero, Kept, Mosaic, Page, Section, Segmented, Stack, Strip, Swap, Text } from '../../coastal';
  import { friends } from '../friends/who';
  import { evening, game, games, going, nearest, never, prizes, since, type Game } from './data';
  import type { Does } from './ideas';
  let { as, does, covered = false }: { as: 'evening' | 'game' | 'picture' | 'draw'; does: Does; covered?: boolean } = $props();
  const none = () => {};
  const done = prizes.filter(({ done }) => done).length, got = prizes.map((one, i) => ({ ...one, i })).filter(({ done }) => done).slice(-6).reverse();
  const hours = (many: number) => (many === 1 ? '1 hour' : `${many} hours`);
  let at = $state<number>(), time = $state('evening'), hand = $state(0);
  const fits = (which: string) => games.filter(({ left, hours }) => (which === 'hour' ? left <= 3 : which === 'evening' ? left > 1 && left <= 6 : left > 8 || hours > 3));
  const why = (one: Game) => (one.hours ? `${since(one.days)}, ${hours(one.left)} to go` : one.left <= 3 ? `Never started, done in ${hours(one.left)}` : `Never started, ${hours(one.left)}`);
  const drawn = $derived.by(() => { const all = fits(time); return Array.from({ length: Math.min(3, all.length) }, (_, i) => all[(hand * 3 + i) % all.length]!); });
  const says = $derived(at === undefined ? undefined : prizes[at]);
</script>

{#snippet wide(one: Game, line: string)}<Card shape="wide" caption name={one.name} {line} art={one.wide} onclick={() => does.go(16)} />{/snippet}

{#if as === 'evening'}
  {#snippet actions()}<Button material="clear" icon="play" label="Play on Steam" onclick={none} /><Button bare material="none" icon="info" label="Learn more" onclick={() => does.go(16)} />{/snippet}
  {#snippet hero()}<Hero {covered} {actions} titles={going.slice(0, 4).map((one) => ({ id: one.id, name: one.name, logo: one.logo, art: one.wide, tint: one.tint, facts: [String(one.year), `${hours(one.hours)} played`], note: `${since(one.days)}, about ${hours(one.left)} to go` }))} />{/snippet}
  <Page {hero}>
    <Section title="Still going" steps>{#each going as one (one.id)}{@render wide(one, `${hours(one.left)} to go`)}{/each}</Section>
    <Section title="Start and finish it tonight" steps>{#each evening as one (one.id)}<Strip as="length" name={one.name} line={hours(one.left)} art={one.wide} part={Math.max(0.42, one.left / 5)}>{#snippet children(picture)}<Card shape="wide" name={one.name} {picture} onclick={() => does.go(16)} />{/snippet}</Strip>{/each}</Section>
    <Section title="Friends are in these" steps>{#each friends.filter(({ how }) => how !== 'offline').slice(0, 6) as { name, art }, i (name)}<Card name={games[(i + 2) % games.length]!.name} art={games[(i + 2) % games.length]!.tall} badges={[{ id: 'who', label: name, faces: [{ name, art }] }]} corners={{ 'top-left': ['who'] }} onclick={() => does.go(16)} />{/each}</Section>
    <Section title="Can’t choose?" foot steps><Deck as="stack" name="Draw three" line={`Out of ${never.length} you never started`} many={never.length} arts={never.map(({ tall }) => tall)} onclick={() => does.go(18)} />{#each never as one (one.id)}<Card name={one.name} art={one.tall} onclick={() => does.go(16)} />{/each}</Section>
  </Page>
{:else if as === 'game'}
  {#snippet actions()}<Button material="clear" icon="play" label="Play on Steam" onclick={none} /><Button bare material="none" icon="bookmark" label="Save" onclick={none} /><Button bare material="none" icon="more" label="More" onclick={none} />{/snippet}
  {#snippet hero()}<Hero {covered} {actions} titles={[{ id: game.id, name: game.name, logo: game.logo, art: game.wide, tint: game.tint, facts: [String(game.year), 'Installed', 'Controller'], note: `${since(game.days)}, about ${hours(game.left)} to go` }]} />{/snippet}
  {#snippet head()}<Text role="title">{`${done} of ${prizes.length} achievements`}</Text>{/snippet}
  <Page {hero}>
    <Section title="Your time in it" foot steps><Kept many={game.hours} name="Hours" line="In three weeks" art={game.wide} /><Kept many={7} name="Evenings" line="The longest was Saturday" art={game.wide} /><Kept many={done} name="Achievements" line={`Of ${prizes.length}`} art={game.wide} /></Section>
    <Section title="Nearly there" list>{#each nearest as one (one.name)}<Cell icon="star" label={one.name} line={`${one.of - one.at} to go`} value={`${one.at} of ${one.of}`} onclick={() => does.go(17)} />{/each}</Section>
    <Section title={`${done} of ${prizes.length} achievements`} says={head} list="whole" end={all}><Mosaic art={game.wide} pieces={prizes} bind:at onpick={() => does.go(17)} /></Section>
    <Section title="Friends who play it" steps>{#each friends.slice(0, 7) as { name, art }, i (name)}<Card shape="circle" caption {name} {art} line={[`Playing now`, '41 hours', '22 hours', 'Finished it', '6 hours', '3 hours', '1 hour'][i]} onclick={none} />{/each}</Section>
    <Section title="More like it" steps>{#each games.slice(1, 9) as one (one.id)}<Card name={one.name} art={one.tall} onclick={none} />{/each}</Section>
  </Page>
{:else if as === 'picture'}
  {#snippet head()}<Text role="title">{`${done} of ${prizes.length} in`}</Text><Cutout text={game.name} art={game.wide} onclick={() => does.go(16)} />{/snippet}
  <Page>
    <Section title={`${done} of ${prizes.length} in ${game.name}`} says={head} list="whole"><Stack>
      <Mosaic art={game.wide} pieces={prizes} bind:at />
      <Stack center gap="tight"><Text role="title">{says?.name ?? 'Every one you get shows a piece'}</Text><Text quiet>{says ? `${says.done ? 'You have it' : 'Not yet'}, ${says.line}` : `${prizes.length - done} pieces to go`}</Text></Stack>
    </Stack></Section>
    <Section title="Nearly there" list>{#each nearest as one (one.name)}<Cell icon="star" label={one.name} line={`${one.of - one.at} to go`} value={`${one.at} of ${one.of}`} onclick={() => (at = prizes.findIndex(({ name }) => name === one.name))} />{/each}</Section>
    <Section title="The last ones you got" list>{#each got as one (one.name)}<Cell icon="check" tone="success" label={one.name} line={one.line} onclick={() => (at = one.i)} />{/each}</Section>
  </Page>
{:else}
  {#snippet long()}<Segmented label="How long" options={[{ value: 'hour', label: 'An hour or two' }, { value: 'evening', label: 'An evening' }, { value: 'weeks', label: 'Something big' }]} bind:value={time} onchange={() => (hand = 0)} />{/snippet}
  <Page>
    <Section title="Tonight" end={long} size="large" steps shown={`${time} ${hand}`}>{#snippet children()}{#each drawn as one (one.id)}<Card size="large" shape="wide" name={one.name} logo={one.logo} art={one.wide} line={why(one)} leads={{ icon: 'play', label: 'Play on Steam' }} onclick={() => does.go(16)} />{/each}{/snippet}</Section>
    <Section title="Not these?" foot steps><Deck as="stack" name="Draw again" line={`${fits(time).length} fit`} many={fits(time).length} arts={fits(time).map(({ tall }) => tall)} onclick={() => { hand++; scrollTo({ top: 0, behavior: 'smooth' }); }} />{#each fits(time) as one (one.id)}<Card name={one.name} art={one.tall} onclick={() => does.go(16)} />{/each}</Section>
  </Page>
{/if}
{#snippet all()}<Button material="none" label="All of them" icon="arrow" onclick={() => does.go(17)} />{/snippet}
