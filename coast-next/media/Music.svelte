<!-- Music. `crate`: records to go through. `album` and `record`: one of them. `artist`: who made them. `radio`: stations to tune to. -->
<script lang="ts">
  import { Button, Card, Cell, Cells, Crate, Deck, Dial, Hero, Page, Rank, Section, Segmented, Stack, Text, Vinyl } from '../../coastal';
  import { clock } from '../../coastal';
  import { album, albumLong, albums, artists, full, lead, long, songs, stations, tracks, type Album } from './data';
  import type { Does, Song } from './ideas';
  let { as, does, covered = false, now }: { as: 'crate' | 'album' | 'record' | 'artist' | 'radio'; does: Does; covered?: boolean; /** What plays, and where that is. */ now?: { id: string; at: number; paused?: boolean } } = $props();
  const none = () => {};
  const song = (i: number, of = album): Song => ({ id: `${of.id} ${i}`, name: tracks[i]!.name, by: of.by, art: of.art, length: tracks[i]!.length });
  const on = $derived(now?.id.startsWith(`${album.id} `) ? Number(now.id.split(' ').at(-1)) : undefined);
  let at = $state(0), tuned = $state(1), order = $state('new');
  const crates = [{ value: 'new', label: 'New here' }, { value: 'often', label: 'Played most' }, { value: 'dusty', label: 'Dusty' }];
  const inCrate = $derived(order === 'new' ? full : order === 'often' ? [...full].sort((one, other) => one.name.length - other.name.length) : [...full].reverse());
  $effect(() => { void order; at = 0; });
  const theirs = albums.filter(({ by }) => by === lead), face = artists.find(({ name }) => name === lead), years = [...theirs].sort((one, other) => other.year - one.year);
  const sides = (() => { let sum = 0; const half = tracks.reduce((all, { length }) => all + length, 0) / 2, turn = tracks.findIndex(({ length }) => (sum += length) >= half) + 1; return [{ name: 'Side A', from: 0, list: tracks.slice(0, turn) }, { name: 'Side B', from: turn, list: tracks.slice(turn) }]; })();
</script>

{#snippet covers(list: Album[], line: (one: Album) => string)}{#each list as one (one.id)}<Card shape="square" caption name={one.name} line={line(one)} art={one.art} onclick={() => does.go(10)} />{/each}{/snippet}

{#if as === 'crate'}
  {#snippet choose()}<Segmented label="Which crate" options={crates} bind:value={order} />{/snippet}
  <Page>
    <Section title="Your records" list="whole" end={choose}>
      <Crate label="Your records" sleeves={inCrate.map(({ id, name, by, year, art }) => ({ id, name, line: `${by}, ${year}`, art }))} bind:at onopen={() => does.go(10)}>
        {#snippet children(sleeve)}<Button material="clear" icon="play" label="Play" onclick={() => does.hear({ id: sleeve.id, name: sleeve.name, by: sleeve.line ?? '', art: sleeve.art, length: 212 })} /><Button bare material="none" icon="shuffle" label="Shuffle" onclick={none} /><Button bare material="none" icon="list" label="Its songs" onclick={() => does.go(10)} />{/snippet}
      </Crate>
    </Section>
    <Section title="On repeat this week" foot steps>{#each full.slice(1, 8) as one (one.id)}<Deck as="record" name={one.name} line={one.by} arts={[one.art]} onclick={() => does.go(11)} />{/each}</Section>
    <Section title="Who you play" steps>{#each artists as { name, art } (name)}<Card shape="circle" caption {name} {art} onclick={() => does.go(12)} />{/each}</Section>
    <Section title="One song only" steps>{@render covers(albums.filter(({ single }) => single), ({ by }) => by)}</Section>
  </Page>
{:else if as === 'album'}
  {#snippet actions()}<Button material="clear" icon="play" label="Play" onclick={() => does.hear(song(0))} /><Button bare material="none" icon="shuffle" label="Shuffle" onclick={() => does.hear(song(6))} /><Button bare material="none" icon="heart" label="Love it" onclick={none} /><Button bare material="none" icon="more" label="More" onclick={none} />{/snippet}
  {#snippet hero()}<Hero {covered} {actions} titles={[{ id: album.id, name: album.name, cover: { art: album.art, as: 'record' }, tint: album.tint, path: album.by, facts: [String(album.year), `${tracks.length} songs`, long(albumLong)], note: 'Played 31 times, last on Friday' }]} />{/snippet}
  <Page {hero}>
    <Section title="Songs" list>{#each sides as { name, from, list } (name)}<Cells title={name}>{#each list as track, i (track.name)}<Cell label={track.name} value={clock(track.length)} pressed={on === from + i} onclick={() => does.hear(song(from + i))} />{/each}</Cells>{/each}</Section>
    <Section title={`More from ${album.by}`} steps>{@render covers(albums.filter((one) => one.by === album.by && one.id !== album.id), ({ year }) => String(year))}</Section>
    <Section title="Goes well after it" foot steps>{#each full.filter(({ by }) => by !== album.by).slice(3, 10) as one (one.id)}<Deck as="record" name={one.name} line={one.by} arts={[one.art]} onclick={none} />{/each}</Section>
  </Page>
{:else if as === 'record'}
  {#snippet says()}<Stack gap="tight"><Text role="long">{album.name}</Text><Text quiet>{`${album.by}, ${album.year}`}</Text></Stack>{/snippet}
  <Page><Section title={album.name} {says} list="whole"><Vinyl name={album.name} art={album.art} {tracks} {on} at={now?.at ?? 0} turns={on !== undefined && !now?.paused} onpick={(i) => does.hear(song(i))} /></Section></Page>
{:else if as === 'artist'}
  {#snippet actions()}<Button material="clear" icon="play" label="Play" onclick={() => does.hear({ id: 'artist', name: songs[0][0], by: lead, art: theirs[0]!.art, length: 204 })} /><Button bare material="none" icon="broadcast" label="Radio" onclick={() => does.go(14)} /><Button bare material="none" icon="bell" label="Follow" onclick={none} />{/snippet}
  {#snippet hero()}<Hero {covered} {actions} titles={[{ id: lead, name: lead, face: { name: lead, art: face?.art }, wall: theirs.map(({ art }) => art), facts: [`${theirs.length} records`, 'You since 2014'], note: 'Your most played this year' }]} />{/snippet}
  <Page {hero}>
    <Section title="What you play most" high={4} steps>
      {#each songs as [name, plays], i (name)}<Rank as="line" place={i + 1}><Card place="side" shape="square" {name} caption line={`${plays} plays`} art={theirs[i % theirs.length]!.art} onclick={() => does.hear({ id: name, name, by: lead, art: theirs[i % theirs.length]!.art, length: 204 })} /></Rank>{/each}
    </Section>
    <Section title="Every record, newest first" steps>{#each years as one, i (one.id)}{#snippet card()}{@render covers([one], ({ single }) => (single ? 'Single' : 'Album'))}{/snippet}{#if one.year !== years[i - 1]?.year}<Rank place={`’${String(one.year).slice(2)}`} art={one.art}>{@render card()}</Rank>{:else}{@render card()}{/if}{/each}</Section>
    <Section title="If you like them" steps>{#each artists.filter(({ name }) => name !== lead) as { name, art } (name)}<Card shape="circle" caption {name} {art} onclick={none} />{/each}</Section>
  </Page>
{:else}
  {@const station = stations[tuned]!}
  {@const list = full.slice(tuned, tuned + 7)}
  <Page>
    <Section title="Radio" list="whole"><Stack center>
      <Dial label="Radio" {stations} bind:at={tuned} onpick={() => does.hear({ id: station.id, name: station.name, by: 'Radio', art: station.art, length: 233 })} />
      <Stack across center><Button material="clear" icon="play" label="Listen" onclick={() => does.hear({ id: station.id, name: station.name, by: 'Radio', art: station.art, length: 233 })} /><Button bare material="none" icon="save" label="Keep as a playlist" onclick={none} /></Stack>
    </Stack></Section>
    <Section title="Coming up on it" steps shown={station.id}>{#snippet children()}{@render covers(list, ({ by }) => by)}{/snippet}</Section>
  </Page>
{/if}
