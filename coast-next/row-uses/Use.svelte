<!-- One of the new uses, in one of its looks, as the page it stands on would draw it. Its small number is only for speaking of it. -->
<script lang="ts">
  import { Button, Card, Deck, Heads, Hero, Rank, Section, Stack, Swap, Text, World, Cutout, type Featured } from '../../coastal';
  import { opens } from '../card/opens';
  import Title from '../card/Title.svelte';
  import * as pool from '../row-styles/pool';
  import type { Title as Known } from '../search/brain/library';
  import * as from from './pages';
  import Row from './Row.svelte';
  import { use, type Design, type PlaceId } from './uses';
  let { of, look, on, row = 'cards' }: { of: string; look: string; on: PlaceId; /** What stands at the foot of a feature. */ row?: Design } = $props();
  const { wideOf, tallOf, factsOf } = pool;
  const n = $derived(use(of).n), feature = $derived(!!use(of).looks.find(({ id }) => id === look)?.across), href = $derived(`#${n}-${look}${feature ? `-${row}` : ''}`);
  /** The one pointed at. It stays after the pointer has left, so what it brought up can be read and pressed. */
  let over = $state<string>();
  /** What stands behind a feature is always something that is there to play: the one pointed at, or else the first. */
  const lit = (titles: Known[]) => { const here = titles.filter(({ here }) => here); return here.find(({ id }) => id === over) ?? here.find(({ large }) => large) ?? here.find(({ wide }) => wide) ?? here[0] ?? titles[0]!; };
  const behind = (title: Known) => title.large ?? wideOf(title);
  const posters = (titles: Known[]) => { const here = titles.filter(({ here }) => here), all = (here.length > 5 ? here : titles).map(tallOf); return Array.from({ length: Math.max(18, all.length) }, (_, i) => all[i % all.length]!); }; // by hand: as many as a leaning wall takes
  const year = ({ year }: { year?: number | null }) => String(year ?? '');
  const someone = $derived(from.someoneOn(on, look)), list = $derived(from.listOn(on)), house = $derived(from.houseOn(on, look)), world = $derived(from.worldOn(on, look));
  const artist = $derived(from.artistOn(look)), author = $derived(from.authorOn(look)), meets = $derived(from.meetsOn(on)), chain = $derived(from.chainOn(on));

  /** The feature itself, without its row. */
  const featured = $derived.by((): Featured & { does?: string; icon?: 'play' | 'book' } => {
    const pictured = (title: Known) => ({ art: behind(title), tint: title.tint ?? undefined });
    if (of === 'ranked') { const title = lit(list.titles), place = list.titles.indexOf(title) + 1, { facts = [], ...rest } = from.featured(title); return { ...rest, facts: [`Number ${place}`, ...facts], number: row === 'numbers' || row === 'large' ? undefined : { place }, does: 'Learn more' }; }
    if (of === 'maker') return { id: house.name, name: house.name, wall: posters(house.titles), facts: [house.kind, `${house.titles.length} in your library`], story: house.story };
    if (of === 'world') return { id: world.name, name: world.name, ...pictured(lit(world.titles)), facts: world.facts, story: world.story, does: 'Go on', icon: 'play' };
    if (of === 'decade' && look === 'genre') { const { name, story, titles } = from.genreOn; return { id: name, name, ...pictured(lit(titles)), facts: ['Genre', '64 in your library'], story }; }
    if (of === 'decade') { const { name, place, story, titles } = from.timeOn(on); return { id: name, name, wall: posters(titles), facts: [`${titles.length} in your library`], story, number: { place, art: tallOf(titles.find(({ id }) => id === over) ?? titles[0]!) } }; }
    if (of === 'friend') { const { face, titles } = from.friendOn(on); return { id: face.name, name: face.name, face, ...pictured(lit(titles)), facts: ['82% the same taste'], story: 'You two agree on almost everything, except horror.', does: 'See their favourites' }; }
    if (of === 'artist' && look === 'wall') return { id: artist.name, name: artist.name, face: artist.face, wall: Array.from({ length: 18 }, (_, i) => artist.albums[i % artist.albums.length]!.art), facts: ['Artist', `${artist.albums.length} records`], story: 'You played them on 41 days this year.', does: 'Play', icon: 'play' };
    if (of === 'artist') { const album = artist.albums.find(({ name }) => name === over) ?? artist.albums[0]!; return { id: album.name, name: artist.name, face: artist.face, cover: { art: album.art, as: 'record' }, facts: [album.name, year(album)], does: 'Play', icon: 'play' }; }
    if (of === 'author') { const book = author.books.find(({ name }) => name === over) ?? author.books[0]!; return { id: book.name, name: author.name, cover: { art: book.art, as: 'book' }, facts: [book.name, year(book)], story: 'You gave the first one five stars. The second is waiting.', does: 'Read', icon: 'book' }; }
    if (look === 'wall') return { id: someone.name, name: someone.name, face: someone.face, wall: posters(someone.titles), facts: ['You rate them 4.6 on average'], story: someone.story };
    const title = lit(someone.titles);
    return { id: someone.name, name: someone.name, face: someone.face, ...pictured(title), facts: [`In ${title.name}`, year(title)] };
  });
</script>

{#snippet inside()}{@const { title, items, people } = from.footOf(of, look, on)}<Swap id={row} what={row}>{#snippet children(as)}<Row {title} {as} {items} {people} {n} {href} within onpoint={(id) => { over = id; }} />{/snippet}</Swap>{/snippet}
{#snippet one(title: Known, line?: string)}{@const [item] = from.items([title], () => line ?? factsOf(title))}<Title away={!title.here} title={item!.shown} caption />{/snippet}
{#snippet castSays()}<Stack across gap="nest"><Heads faces={from.castOn(on).slice(0, 5).map(({ name, face }) => ({ name, art: face }))} /><Text role="title">People you keep seeing</Text></Stack>{/snippet}
{#snippet lovedSays()}<Stack across gap="nest"><Heads faces={pool.some(0, 5)} /><Text role="title">Friends love these</Text></Stack>{/snippet}
{#snippet meetsSays()}<Cutout text={meets.who} art={behind(pool.one(meets.arts[0]!))} {href} /><Text role="title" quiet>meets</Text><Cutout text={meets.what} art={behind(pool.one(meets.arts[1]!))} {href} />{/snippet}
{#snippet chainSays()}{@const first = chain[0]!.title}{@const end = chain.at(-1)!.title}<Text role="title">From</Text><Cutout text={first.name} art={behind(first)} {href} /><Text role="title">to</Text><Cutout text={end.name} art={behind(end)} {href} />{/snippet}

{#if feature}
  {@const { does = 'See everything', icon, ...title } = featured}
  <Hero place="across" titles={[title]} onopen={() => {}} row={inside}>{#snippet actions()}<Button material="clear" icon={icon ?? 'info'} label={does} onclick={() => {}} />{/snippet}</Hero>
{:else if of === 'someone'}
  {#if look === 'roles'}<Row title={['As played by', someone.name]} items={from.items(someone.titles.slice(0, 12), (title) => `${title.name}, ${year(title)}`, (title) => from.roleOf(title.id) ?? title.name)} {n} {href} />
  {:else}<Row title={[look === 'tucked' ? 'Everything with' : 'Best of', someone.name]} as={look as Design} items={from.items(someone.titles.slice(0, look === 'tucked' ? undefined : 10), year)} {n} {href} />{/if}
{:else if of === 'ranked'}
  {#if on === 'music' || on === 'books'}{@const { name, kind, made } = from.topOf(on)}<Row title={name} as={look as Design} items={from.things(made.slice(0, 10), kind)} {n} {href} />
  {:else}<Row title={list.name} as={look as Design} items={from.items(list.titles)} {n} {href} />{/if}
{:else if of === 'maker'}<Row title={['Best of', house.name]} as="numbers" items={from.items(house.titles.slice(0, 10), year)} {n} {href} />
{:else if of === 'world'}<Row title={['The order of', world.name]} as={look as Design} items={from.items(world.titles)} {n} {href} />
{:else if of === 'decade'}<Section title="Decades and genres you like" mark={String(n)} {href}>{#each from.walls as { name, titles } (name)}<World as="wall" {name} line="{titles.length * 7} titles" arts={titles.map(tallOf)} onclick={() => {}} />{/each}</Section>
{:else if of === 'friend' && look === 'loved'}<Section title="Friends love these" says={lovedSays} mark={String(n)} {href}>{#each from.voted as title, i (title.id)}{@render one(title, i > 3 ? '1 friend' : `${5 - i} friends`)}{/each}</Section>
{:else if of === 'friend'}<Row title="Your friends voted" as="votes" items={from.items(from.voted)} {n} {href} />
{:else if of === 'artist'}<Row title={[look === 'numbers' ? 'Most played of' : 'Records by', artist.name]} as={look as Design} items={from.things(artist.albums, 'album', (_, i) => `${412 - i * 37} plays`)} {n} {href} />
{:else if of === 'author'}<Row title={[look !== 'tucked' ? 'In order, by' : 'Everything by', author.name]} as={look as Design} items={from.things(author.books, 'book', year)} {n} {href} />
{:else if of === 'cast'}
  {#snippet people()}{#each from.castOn(on) as { name, face, titles } (name)}{@const line = titles.map(({ name }) => name).join(' and ')}{@const onclick = () => opens.place?.('person', name)}{#if look === 'circles'}<Card shape="circle" caption {name} {line} art={face} {onclick} />{:else}<Deck as="person" {name} {line} arts={[face, ...titles.map(tallOf)]} {onclick} />{/if}{/each}{/snippet}
  {#if on === 'movie'}<Row title={['Elsewhere, the cast of', pool.one('avengers-age-of-ultron').name]} items={from.items([pool.one('avengers-age-of-ultron')])} foot={look === 'person'} {n} {href}>{@render people()}</Row>
  {:else}<Section title="People you keep seeing" says={castSays} mark={String(n)} {href} foot={look === 'person'}>{@render people()}</Section>{/if}
{:else if of === 'chain'}<Section title={`From ${chain[0]!.title.name} to ${chain.at(-1)!.title.name}`} says={chainSays} mark={String(n)} {href}>{#each chain as { title, who }, i (title.id)}{#if look === 'joined'}<Rank as="joined" faces={who ? [who] : []} label={who?.name}>{@render one(title)}</Rank>{:else}{@render one(title, i ? `With ${chain[i - 1]!.who?.name}` : 'You loved this')}{/if}{/each}</Section>
{:else if of === 'evening'}{@const evenings = from.eveningsOn(on)}<Row title={on === 'person' ? ['An evening with', pool.person.name] : 'Two for one evening'} items={from.items(evenings.flatMap(({ titles }) => titles))} foot {n} {href}>{#each evenings as { name, titles } (name)}<Deck as={look === 'pair' ? 'pair' : 'pile'} {name} line={pool.long(titles.reduce((sum, { minutes }) => sum + (minutes || 110), 0))} arts={titles.map(tallOf)} onclick={() => {}} />{/each}</Row>
{:else if of === 'left'}{@const lefts = from.lefts(on)}<Row title={on === 'studio' ? ['How much is left from', 'HBO'] : 'How much is left'} items={from.items(lefts.map(({ title }) => title))} foot={look === 'stack'} {n} {href}>{#each lefts as { title, many } (title.id)}{@const line = `${many} episodes left`}{#if look === 'stack'}<Deck as="stack" {many} name={title.name} {line} arts={[tallOf(title), ...(title.wide ? [title.wide] : [])]} onclick={() => opens.title?.(title.id)} />{:else}{@render one(title, line)}{/if}{/each}</Row>
{:else if of === 'days'}{@const days = from.daysOn(on)}<Row title={on === 'person' ? ['This month, years ago, with', pool.person.name] : 'This month, years ago'} items={from.items(days.map(({ title }) => title))} {n} {href}>{#each days as { title, day, first } (title.id)}{@const line = `${new Date().getFullYear() - (title.year ?? 2000)} years ago`}{#if first}<Rank place={day} label="December" art={wideOf(title)}>{@render one(title, line)}</Rank>{:else}{@render one(title, line)}{/if}{/each}</Row>
{:else}<Section title={`${meets.who} meets ${meets.what}`} says={meetsSays} mark={String(n)} {href}>{#each meets.titles as title (title.id)}{@render one(title)}{/each}</Section>{/if}
