<!-- One of the new uses, in one of its looks, as the page it stands on would draw it. Its small number is only for speaking of it. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Button, Cutout, Deck, Heads, Hero, Rank, Section, Stack, Text, World, type Featured } from '../../coastal';
  import { opens } from '../card/opens';
  import Title from '../card/Title.svelte';
  import * as pool from '../row-styles/pool';
  import type { Title as Known } from '../search/brain/library';
  import * as from from './pages';
  import { use, type PlaceId } from './uses';
  let { of, look, on }: { of: string; look: string; on: PlaceId } = $props();
  const { card, wideOf, tallOf, factsOf } = pool;
  const n = $derived(String(use(of).n)), href = $derived(`#${n}-${look}`);
  /** The one pointed at. It stays after the pointer has left, so what it brought up can be read and pressed. */
  let over = $state<string>();
  const point = (id: string) => (is: boolean) => { if (is) over = id; };
  /** What stands behind a feature is always something that is there to play: the one pointed at, or else the first. */
  const lit = (titles: Known[]) => { const here = titles.filter(({ here }) => here); return here.find(({ id }) => id === over) ?? here.find(({ large }) => large) ?? here.find(({ wide }) => wide) ?? here[0] ?? titles[0]!; };
  const behind = (title: Known) => title.large ?? wideOf(title);
  const posters = (titles: Known[]) => { const here = titles.filter(({ here }) => here), all = (here.length > 5 ? here : titles).map(tallOf); return Array.from({ length: Math.max(18, all.length) }, (_, i) => all[i % all.length]!); }; // by hand: as many as a leaning wall takes
  const someone = $derived(from.someoneOn(on, look)), list = $derived(from.listOn(on)), house = $derived(from.houseOn(on, look)), world = $derived(from.worldOn(on, look));
  const time = $derived(from.timeOn(on)), friend = $derived(from.friendOn(on)), artist = $derived(from.artistOn(look)), author = $derived(from.authorOn(look)), meets = $derived(from.meetsOn(on));
  const counted = $derived(list.titles.indexOf(lit(list.titles)));
  const album = $derived(artist.albums.find(({ name }) => name === over) ?? artist.albums[0]!), book = $derived(author.books.find(({ name }) => name === over) ?? author.books[0]!);
</script>

{#snippet poster(title: Known, line = factsOf(title), name = title.name)}<Title away={!title.here} title={{ ...card(title, line), name }} caption more={{ onpoint: point(title.id) }} />{/snippet}
{#snippet thing(made: from.Made, kind: 'album' | 'book', line?: string)}<Title {kind} caption title={from.cardOf(made, line)} more={{ onpoint: point(made.name) }} />{/snippet}
{#snippet feature(title: Featured, label: string, row: Snippet, icon: 'info' | 'play' = 'info')}
  <Hero place="across" titles={[title]} onopen={() => {}} {row}>{#snippet actions()}<Button material="clear" {icon} {label} onclick={() => {}} />{/snippet}</Hero>
{/snippet}
{#snippet numbered(name: string, titles: Known[])}<Section title={name} mark={n} {href}>{#each titles as title, i (title.id)}<Rank place={i + 1} art={wideOf(title)}>{@render poster(title, String(title.year))}</Rank>{/each}</Section>{/snippet}
{#snippet first(name: string, titles: Known[])}
  {@const lead = lit(titles.filter(({ large, wide }) => large || wide).slice(0, 1))}
  <Section title={name} mark={n} {href} size="large" high={4}>
    <Rank as="step" spans><Title title={card(lead)} large /></Rank>
    {#each titles.filter(({ id }) => id !== lead.id).slice(0, 11) as title, i (title.id)}<Rank as="line" place={i + 2}><Title title={card(title, factsOf(title))} more={{ place: 'side' }} caption /></Rank>{/each}
  </Section>
{/snippet}
{#snippet tucked(name: string, titles: Known[])}<Section title={name} mark={n} {href}>{#each titles as title (title.id)}<Rank as="tuck"><Title title={card(title)} more={{ onpoint: point(title.id) }} /></Rank>{/each}</Section>{/snippet}

{#snippet theirs()}<Section title="What they are in" mark={n} {href}>{#each someone.titles as title (title.id)}{@render poster(title, String(title.year))}{/each}</Section>{/snippet}
{#snippet counting()}<Section title={list.name} mark={n} {href}>{#each list.titles as title, i (title.id)}{@render poster(title, `Number ${i + 1}`)}{/each}</Section>{/snippet}
{#snippet housed()}<Section title={`Best of ${house.name}`} mark={n} {href}>{#each house.titles as title (title.id)}{@render poster(title, String(title.year))}{/each}</Section>{/snippet}
{#snippet ordered()}<Section title="In order" mark={n} {href}>{#each world.titles as title, i (title.id)}<Rank place={i + 1} art={wideOf(title)}>{@render poster(title, title.kind === 'show' ? 'Show' : String(title.year))}</Rank>{/each}{#each world.books as made, i (made.name)}<Rank place={world.titles.length + i + 1} art={made.art}>{@render thing(made, 'book', 'Book')}</Rank>{/each}</Section>{/snippet}
{#snippet timely()}<Section title="Begin with these" mark={n} {href}>{#each time.titles as title (title.id)}{@render poster(title, String(title.year))}{/each}</Section>{/snippet}
{#snippet generic()}<Section title="Begin with these" mark={n} {href}>{#each from.genreOn.titles as title (title.id)}{@render poster(title, String(title.year))}{/each}</Section>{/snippet}
{#snippet befriended()}<Section title="Five stars from them" mark={n} {href}>{#each friend.titles as title (title.id)}{@render poster(title)}{/each}</Section>{/snippet}
{#snippet played()}<Section title="Albums" mark={n} {href}>{#each artist.albums as made (made.name)}{@render thing(made, 'album', String(made.year ?? ''))}{/each}</Section>{/snippet}
{#snippet written()}<Section title="In order" mark={n} {href}>{#each author.books as made (made.name)}{@render thing(made, 'book', String(made.year ?? ''))}{/each}</Section>{/snippet}
{#snippet meetsSays()}<Cutout text={meets.who} art={behind(pool.one(meets.arts[0]!))} onclick={() => {}} /><Text role="title" quiet>meets</Text><Cutout text={meets.what} art={behind(pool.one(meets.arts[1]!))} onclick={() => {}} />{/snippet}
{#snippet castSays()}<Stack across gap="nest"><Heads faces={from.castOn(on).slice(0, 5).map(({ name, face }) => ({ name, art: face }))} /><Text role="title">{on === 'movie' ? 'The cast, elsewhere' : 'People you keep seeing'}</Text></Stack>{/snippet}

{#if of === 'someone'}
  {#if look === 'wall'}{@render feature({ id: someone.name, name: someone.name, face: someone.face, wall: posters(someone.titles), facts: ['You rate them 4.6 on average'], story: someone.story }, 'See everything', theirs)}
  {:else if look === 'best'}{@const title = lit(someone.titles)}{@render feature({ id: someone.name, name: someone.name, face: someone.face, art: behind(title), tint: title.tint ?? undefined, facts: [`In ${title.name}`, String(title.year)] }, 'See everything', theirs)}
  {:else if look === 'numbers'}{@render numbered(`Best of ${someone.name}`, someone.titles.slice(0, 10))}
  {:else if look === 'first'}{@render first(`Best of ${someone.name}`, someone.titles)}
  {:else if look === 'tucked'}{@render tucked(`Everything with ${someone.name}`, someone.titles)}
  {:else}<Section title={`${someone.name} as`} mark={n} {href}>{#each someone.titles.slice(0, 12) as title (title.id)}{@render poster(title, `${title.name}, ${title.year}`, from.roleOf(title.id))}{/each}</Section>{/if}
{:else if of === 'ranked'}
  {#if on === 'music' || on === 'books'}
    {@const { name, kind, made } = from.topOf(on)}
    {#if look === 'numbers'}<Section title={name} mark={n} {href}>{#each made.slice(0, 10) as one, i (one.name)}<Rank place={i + 1} art={one.art}>{@render thing(one, kind)}</Rank>{/each}</Section>
    {:else}<Section title={name} mark={n} {href} high={4}><Rank as="step" spans>{@render thing(made[0]!, kind)}</Rank>{#each made.slice(1, 13) as one, i (one.name)}<Rank as="line" place={i + 2}><Title {kind} caption title={from.cardOf(one)} more={{ place: 'side' }} /></Rank>{/each}</Section>{/if}
  {:else if look === 'count'}{@const title = list.titles[counted]!}{@const { facts = [], ...rest } = from.featured(title)}{@render feature({ ...rest, facts: [`Number ${counted + 1}`, ...facts], number: { place: counted + 1 } }, 'Learn more', counting)}
  {:else if look === 'first'}{@render first(list.name, list.titles)}
  {:else}{@render numbered(list.name, list.titles)}{/if}
{:else if of === 'maker'}
  {#if look === 'numbers'}{@render numbered(`Best of ${house.name}`, house.titles.slice(0, 10))}
  {:else}{@render feature({ id: house.name, name: house.name, wall: posters(house.titles), facts: [house.kind, `${house.titles.length} in your library`], story: house.story }, 'See everything', housed)}{/if}
{:else if of === 'world'}
  {#if look === 'tucked'}{@render tucked(`${world.name}, in order`, world.titles)}
  {:else}{@const title = lit(world.titles)}{@render feature({ id: world.name, name: world.name, art: behind(title), tint: title.tint ?? undefined, facts: world.facts, story: world.story }, 'Go on', ordered, 'play')}{/if}
{:else if of === 'decade'}
  {#if look === 'walls'}<Section title="Decades and genres you like" mark={n} {href}>{#each from.walls as { name, titles } (name)}<World as="wall" {name} line="{titles.length * 7} titles" arts={titles.map(tallOf)} onclick={() => {}} />{/each}</Section>
  {:else if look === 'decade'}{@const title = time.titles.find(({ id }) => id === over) ?? time.titles[0]!}{@render feature({ id: time.name, name: time.name, wall: posters(time.titles), facts: [`${time.titles.length} in your library`], story: time.story, number: { place: time.place, art: tallOf(title) } }, 'See everything', timely)}
  {:else}{@const title = lit(from.genreOn.titles)}{@render feature({ id: from.genreOn.name, name: from.genreOn.name, art: behind(title), tint: title.tint ?? undefined, facts: ['Genre', '64 in your library'], story: from.genreOn.story }, 'See everything', generic)}{/if}
{:else if of === 'friend'}
  {#if look === 'feature'}{@const title = lit(friend.titles)}{@render feature({ id: friend.face.name, name: friend.face.name, face: friend.face, art: behind(title), tint: title.tint ?? undefined, facts: ['82% the same taste'], story: 'You two agree on almost everything, except horror.' }, 'See their favourites', befriended)}
  {:else}<Section title="Your friends voted" mark={n} {href} foot>{#each from.voted as { title, faces, size } (title.id)}<Rank as="votes" {faces} {size}>{@render poster(title, `${faces.length} ${faces.length > 1 ? 'votes' : 'vote'}`)}</Rank>{/each}</Section>{/if}
{:else if of === 'artist'}
  {#if look === 'record'}{@render feature({ id: album.name, name: artist.name, face: artist.face, cover: { art: album.art, as: 'record' }, facts: [album.name, String(album.year ?? '')] }, 'Play', played, 'play')}
  {:else if look === 'wall'}{@render feature({ id: artist.name, name: artist.name, face: artist.face, wall: Array.from({ length: 18 }, (_, i) => artist.albums[i % artist.albums.length]!.art), facts: ['Artist', `${artist.albums.length} records`], story: 'You played them on 41 days this year.' }, 'Play', played, 'play')}
  {:else if look === 'numbers'}<Section title={`Most played of ${artist.name}`} mark={n} {href}>{#each artist.albums as made, i (made.name)}<Rank place={i + 1} art={made.art}>{@render thing(made, 'album', `${412 - i * 37} plays`)}</Rank>{/each}</Section>
  {:else}<Section title={`Everything of ${artist.name}`} mark={n} {href}>{#each artist.albums as made (made.name)}<Rank as="tuck"><Title kind="album" title={from.cardOf(made)} /></Rank>{/each}</Section>{/if}
{:else if of === 'author'}
  {#if look === 'book'}{@render feature({ id: book.name, name: author.name, cover: { art: book.art, as: 'book' }, facts: [book.name, String(book.year ?? '')], story: 'You gave the first one five stars. The second is waiting.' }, 'Read', written, 'play')}
  {:else if look === 'numbers'}<Section title={`${author.name}, in order`} mark={n} {href}>{#each author.books as made, i (made.name)}<Rank place={i + 1} art={made.art}>{@render thing(made, 'book', String(made.year ?? ''))}</Rank>{/each}</Section>
  {:else}<Section title={`Everything by ${author.name}`} mark={n} {href}>{#each author.books as made (made.name)}<Rank as="tuck"><Title kind="book" title={from.cardOf(made)} /></Rank>{/each}</Section>{/if}
{:else if of === 'cast'}<Section title="The cast, and where else they are" says={castSays} mark={n} {href} foot>{#each from.castOn(on) as { name, face, titles } (name)}<Deck as="person" {name} line={titles.map(({ name }) => name).join(' and ')} arts={[face, ...titles.map(tallOf)]} onclick={() => opens.place?.('person', name)} />{/each}</Section>
{:else if of === 'chain'}<Section title="From one to the next" mark={n} {href}>{#each from.chainOn(on) as { title, who } (title.id)}<Rank as="joined" faces={who ? [who] : []} label={who?.name}>{@render poster(title)}</Rank>{/each}</Section>
{:else if of === 'evening'}<Section title="Two for one evening" mark={n} {href} foot>{#each from.eveningsOn(on) as { name, titles } (name)}<Deck as="pair" {name} line={pool.long(titles.reduce((sum, { minutes }) => sum + (minutes || 110), 0))} arts={titles.map(tallOf)} onclick={() => {}} />{/each}</Section>
{:else if of === 'left'}<Section title="How much is left" mark={n} {href} foot>{#each from.lefts(on) as { title, many } (title.id)}<Deck as="stack" {many} name={title.name} line={`${many} episodes left`} arts={[tallOf(title), ...(title.wide ? [title.wide] : [])]} onclick={() => {}} />{/each}</Section>
{:else if of === 'days'}<Section title="This month, years ago" mark={n} {href}>{#each from.daysOn(on) as { title, day, first } (title.id)}{@const line = `${new Date().getFullYear() - (title.year ?? 2000)} years ago`}{#if first}<Rank place={day} label="December" art={wideOf(title)}>{@render poster(title, line)}</Rank>{:else}{@render poster(title, line)}{/if}{/each}</Section>
{:else}<Section title={`${meets.who} meets ${meets.what}`} says={meetsSays} mark={n} {href}>{#each meets.titles as title (title.id)}{@render poster(title)}{/each}</Section>{/if}
