<!-- What stands in the sidebar beside each game: how it goes, how far you are, and your friends. -->
<script lang="ts">
  import { Cell, Cells, Rows, Segmented, Stack, Switch, Text, type NoteContent } from '../../coastal';
  import { Builder, Detective, Explorer, Raider, face, type Game } from './games.svelte';
  import { byId } from './titles';
  import { kinds, type Kind } from './world/cinema';
  let { on, game }: { on: string; game: Game } = $props();
  const shop = Object.keys(kinds) as Kind[], bridges = (n: number) => `${n} ${n === 1 ? 'bridge' : 'bridges'}`;
  const way = (one: Detective): NoteContent[] => [{ id: `from-${one.start}`, title: byId(one.start).name, line: 'You start here', art: byId(one.start).wide }, ...one.route.map(({ who, to }, i) => ({ id: `${i}-${to}`, title: byId(to).name, line: `Over ${who}`, art: byId(to).wide })), ...(one.done ? [] : [{ id: `to-${one.goal}`, title: byId(one.goal).name, line: 'Get here', art: byId(one.goal).wide, sign: 'flag' as const }])];
</script>

{#if on === 'explorer' && game instanceof Explorer}
  <Stack>
    <Text role="read" as="p">What you watch clears the country it comes from. Its genre grows there, and its decade lights a lamp on the quay.</Text>
    <Cells label="How far you are">
      <Cell icon="globe" label="Countries" value={`${game.countries.size} of ${game.all.countries}`} />
      <Cell icon="history" label="Decades" value={`${game.decades.size} of ${game.all.decades}`} />
      <Cell icon="puzzle" label="Genres" value={`${game.genres.size} of ${game.all.genres}`} />
    </Cells>
    {#if game.picked}<Cells title={game.picked}><Cell icon={game.countries.has(game.picked) ? 'check' : 'eyeOff'} label={game.countries.has(game.picked) ? 'You have been here' : 'Still in the fog'} line={`Up next: ${game.up.name}`} /></Cells>{/if}
    <Cells title="Where friends have been" message="Their flags stand on the map.">
      {#each Object.keys(Explorer.been) as who (who)}<Cell art={face(who)} label={who} line={game.new(who) ? `${game.new(who)} you haven’t been to` : 'Nothing new for you'}><Switch on={!!game.shown[who]} onchange={() => game.friend(who)} /></Cell>{/each}
    </Cells>
  </Stack>
{:else if on === 'raider' && game instanceof Raider}
  <Stack>
    <Text role="read" as="p">A show too long to start. Every episode is a shot, every season takes an arm. Press the beast to choose where it lands.</Text>
    <Segmented label="Who is in it" options={[{ value: 'alone', label: 'Alone', icon: 'user' }, { value: 'friends', label: 'With friends', icon: 'friends' }]} bind:value={() => game.along, (value) => game.go(value)} />
    <Cells title="In the boats" message={game.along === 'friends' ? 'It has as many episodes as all of you together. Nobody has to keep up.' : undefined}>
      {#each game.who as who (who)}<Cell icon={who === 'you' ? 'user' : undefined} art={who === 'you' ? undefined : face(who)} label={who === 'you' ? 'You' : who} line={game.at(game.seen[who]!)} />{/each}
    </Cells>
    <Cells title="Try it">
      {#if game.won}<Cell icon="retry" label="Start again" onclick={game.again} />
      {:else}
        {#if game.along === 'friends'}<Cell icon="party" label="Watch one together" line="Everyone shoots at once" disabled={game.busy} onclick={game.together} />{/if}
        <Cell icon="skip" label="Finish the season" line="The rest of it in one go" disabled={game.busy} onclick={game.season} />
        <Cell icon="moon" label={game.asleep ? 'Wake it' : 'Take a week off'} line={game.asleep ? 'Or watch something' : 'It never heals'} disabled={game.busy} onclick={game.rest} />
        <Cell icon="flag" label="Jump to the last episode" line="To see how it ends" disabled={game.busy} onclick={game.nearly} />
      {/if}
    </Cells>
  </Stack>
{:else if on === 'builder' && game instanceof Builder}
  <Stack>
    <Text role="read" as="p">{game.visiting ? 'This is Mira’s. Watch something here and you sit beside her.' : 'What you watch pays coins, and coins furnish your cinema. Friends come and sit when something is on.'}</Text>
    <Cells label="Yours">
      {#if !game.visiting}<Cell icon="ticket" label="Coins" value={`${game.coins}`} /><Cell icon="friends" label="Seats" value={`${game.seats}`} />{/if}
      <Cell art={game.visiting ? undefined : face('Mira')} icon={game.visiting ? 'home' : undefined} label={game.visiting ? 'Back to yours' : 'Visit Mira’s cinema'} disabled={game.busy} opens={!game.visiting} onclick={game.visit} />
    </Cells>
    {#if !game.visiting}
      {#if game.holding}<Cells title={kinds[game.holding].name} message={game.fits ? 'Press the floor to put it down.' : 'It doesn’t fit there.'} state={game.fits ? undefined : 'wrong'}><Cell icon="undo" label="Never mind" onclick={game.drop} /></Cells>
      {:else if game.chosen}<Cells title={kinds[game.chosen.kind].name}><Cell icon="right" label="Move it" onclick={() => game.move()} /><Cell icon="collection" label="Put it in your box" onclick={() => game.away()} /></Cells>{/if}
      {#if game.box.length}<Cells title="In your box">{#each [...new Set(game.box)] as kind (kind)}<Cell label={kinds[kind].name} icon="collection" line="Yours already" pressed={game.holding === kind || undefined} disabled={game.busy} onclick={() => game.take(kind)} />{/each}</Cells>{/if}
      <Cells title="Shop">{#each shop.filter((kind) => !game.box.includes(kind)) as kind (kind)}<Cell label={kinds[kind].name} line={kinds[kind].line} value={`${kinds[kind].price}`} disabled={game.busy || kinds[kind].price > game.coins} pressed={game.holding === kind || undefined} onclick={() => game.take(kind)} />{/each}</Cells>
    {/if}
  </Stack>
{:else if on === 'detective' && game instanceof Detective}
  <Stack>
    <Text role="read" as="p">Get from one title to the other over the people they share. Press someone on your island to see where else they are, then press that island.</Text>
    <Rows label="Your way" notes={way(game)} />
    {#if game.done}
      <Cells label="What now"><Cell icon="right" label="Another pair" onclick={game.another} /><Cell icon="retry" label="Try for a shorter way" onclick={game.again} /></Cells>
    {:else}
      <Cells title={`In ${byId(game.here).name}`}>{#each game.people as who (who)}<Cell icon="user" label={who} line={game.who === who ? game.also(who).map((id) => byId(id).name).join(', ') || 'Nothing else' : undefined} pressed={game.who === who} disabled={game.busy} onclick={() => game.ask(who)} />{/each}</Cells>
    {/if}
    <Cells title="Same pair, everyone" message="Watch what is in the fog and new ways open.">
      <Cell icon="user" label="You" value={game.route.length ? bridges(game.route.length) : 'Not yet'} />
      <Cell art={face('Mira')} label="Mira" value={bridges(4)} />
      <Cell art={face('Joss')} label="Joss" value={bridges(3)} />
      {#if !game.done && game.route.length}<Cell icon="undo" label="Start over" disabled={game.busy} onclick={game.again} />{/if}
    </Cells>
  </Stack>
{/if}
