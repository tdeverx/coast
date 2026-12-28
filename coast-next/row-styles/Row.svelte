<!-- One of the approved rows, in one of its looks, as the page it stands on draws it. How each is written is in the docs of `Section`. -->
<script lang="ts">
  import type { ComponentProps, Snippet } from 'svelte';
  import { Button, Card, Cutout, Deck, Guide, Heads, Kept, Rank, Rating, Section, Stack, Strip, Stub, Swap, Text, World, screen as device } from '../../coastal';
  import Title from '../card/Title.svelte';
  import type { Shown } from '../card/titles';
  import Progress from '../progress/Progress.svelte';
  import { goingOf } from '../progress/titles';
  import type { Title as Known } from '../search/brain/library';
  import * as pool from './pool';
  import type { PlaceId } from './styles';
  type Channel = ComponentProps<typeof Guide>['channels'][number];
  let { of, look, on }: { of: string; look: string; on: PlaceId } = $props();
  const { card, wideOf, tallOf, pick, one, wides } = pool;
  const house = $derived(pool.houses[on === 'studio' ? 1 : 0]!), made = $derived(on === 'network' || on === 'studio');

  /** The one pointed at. It stays after the pointer has left, so it can get to the name in the title and press that. */
  let over = $state<string>();
  const point = (id: string, back = false) => (is: boolean) => { if (is) over = id; else if (back && over === id) over = undefined; };
  const now = new Date(), ahead = (days: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
  const pad = (much: number) => String(much).padStart(2, '0'), clock = (minutes: number) => `${pad(Math.floor(minutes / 60) % 24)}:${pad(minutes % 60)}`;
  const spoken = (date: Date) => date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  /** What stands over the number of a day: how near it is, or else its weekday or its month. */
  const near = (days: number) => (days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : ahead(days).toLocaleDateString('en-GB', days < 7 ? { weekday: 'long' } : { month: 'long' }));

  const top = $derived(made ? pick(house.ids, 10) : pick(['zootopia', 'gladiator', 'encanto', 'the-mummy-returns', 'stardust', 'wonder-woman', 'practical-magic', 'inside-out-2', 'casper', 'speed']));
  const COMING = [0, 1, 1, 4, 12, 12, 26];
  const coming = $derived(pick(['forgotten-island', 'lanterns', 'the-simpsons', 'wildwood', 'practical-magic-2', 'visionquest', 'avatar-seven-havens']).map((title, i) => ({ title, days: COMING[i]!, first: COMING[i] !== COMING[i - 1] })));
  const decades = $derived.by(() => {
    const from = made ? pick(house.ids, 40) : on === 'person' ? pick(pool.roles.map(({ id }) => id), 40) : pool.screen, by = Map.groupBy(from.filter(({ year }) => year), ({ year }) => Math.floor(year! / 10) * 10);
    return [...by].sort(([a], [b]) => b - a).slice(0, 5).map(([decade, titles]) => ({ decade, titles: titles.slice(0, 5) }));
  });
  /** By how much time people say they have, the shortest first. */
  const TIMES = [{ place: 90, label: 'Minutes', to: 100 }, { place: 2, label: 'Hours', to: 130 }, { place: 3, label: 'Hours', to: Infinity }];
  const lengths = TIMES.map((time, i) => ({ ...time, titles: pool.movies.filter(({ minutes }) => minutes && minutes > 60 && minutes < time.to && minutes >= (TIMES[i - 1]?.to ?? 0)).slice(i * 2, i * 2 + 4) }));
  const roleOf = (id: string) => pool.roles.find((role) => role.id === id)?.as;

  const seeds = wides(0, 3), because = $derived(pool.pick(['puss-in-boots', 'encanto', 'monsters-inc', 'game-of-thrones', 'gladiator', 'the-hobbit-the-desolation-of-smaug', 'killjoys', 'raised-by-wolves', 'black-mirror']).map((title, i) => ({ title, seed: [one('zootopia'), one('the-lord-of-the-rings-the-rings-of-power', 1), one('lanterns', 2)][Math.floor(i / 3)] ?? seeds[0]! })));
  const genre = pool.ofGenre('Animation', 0, 10).filter(({ wide }) => wide), from = pool.houses[0]!, theirs = pick(from.ids, 10);
  const lit = $derived((list: Known[]) => list.find(({ id }) => id === over) ?? list.find(({ wide }) => wide) ?? list[0]!);
  const wholes = $derived(on === 'genres' ? [{ name: 'Fantasy', titles: pool.ofGenre('Fantasy', 0, 12) }] : [{ name: 'For rainy days', titles: pick(['practical-magic', 'lake-house', 'heartstopper', 'the-gilded-age', 'ratatouille', 'stardust', 'casper', 'two-weeks']) }]);
  const lead = $derived((titles: Known[]) => wideOf(titles.find(({ wide }) => wide) ?? titles[0]!));

  let until = $state(23 * 60), stars = $state(5);
  const later = () => { until = until >= 25 * 60 ? 21 * 60 : until + 30; };
  const inTime = (end: number) => pool.movies.filter(({ minutes }) => minutes && minutes > 60 && minutes <= end - 20.5 * 60 - 20).slice(0, 10).map((title) => ({ title, line: `Over at ${clock(20 * 60 + 35 + title.minutes!)}` }));
  const starred = (many: number) => pool.screen.slice(many * 9, many * 9 + 2 + many * 2);
  const loved = pick(['coco', 'the-lego-movie', 'silo', 'white-lotus', 'fallout', 'heartstopper', 'kubo-and-the-two-strings', 'archer']).map((title, i) => ({ title, faces: pool.some(i * 3, 1 + (i % 3)) }));
  const lover = $derived(loved.find(({ title }) => title.id === over));
  const and = (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]);

  const set = $derived(pick(pool.set.ids)), next = $derived(look === 'episodes' ? one('lanterns', 2) : (set.at(-1) ?? seeds[0]!));
  const tonight: Channel[] = $derived(['HBO', 'AMC', 'Fox'].map((name, line) => ({ name, all: wides(line * 5 + 2, 3, pool.aired).map((title, i) => ({ id: `${line} ${title.id}`, name: title.name, line: `Season ${1 + ((line + i) % 4)}, episode ${2 + i * 3}`, art: wideOf(title), at: 19 * 60 + line * 30 + i * 60 + (i > 1 ? 30 : 0), minutes: i === 1 ? 90 : 60 })) })));
  const week: Channel[] = $derived([0, 1, 2, 4, 6].map((days, line) => ({ name: days < 2 ? near(days) : ahead(days).toLocaleDateString('en-GB', { weekday: 'long' }), all: (made ? pick(house.ids, 12).filter(({ wide }) => wide) : wides(line * 2 + 20, 2, pool.aired)).slice(made ? line % 3 : 0, made ? (line % 3) + 1 : 2 - (line % 2)).map((title, i) => ({ id: `${line} ${title.id}`, name: title.name, line: `Episode ${line + 3}`, art: wideOf(title), at: 20 * 60 + (line % 2) * 30 + i * 90, minutes: 60 })) })));

  let opened = $state<string>();
  /** Every episode, and how far someone is: three seasons in the row would be the same again. */
  const episodes = $derived(pool.seasons.flatMap((season, s) => season.episodes.map((episode, i) => { const at = s * 6 + i, seen = look === 'middle' && at < 8; return { ...episode, id: `${s} ${i}`, number: i + 1, season: i ? undefined : { place: s + 1, art: season.art }, seen, sealed: !seen && !(look === 'middle' && at === 8), left: look === 'middle' && at === 8 }; })));
  $effect(() => { opened = look === 'middle' ? '1 2' : undefined; });
  const slices = $derived(look === 'middle' ? 7 : 0);
  const mine = pool.inProgress((title) => goingOf(title).type);
</script>

{#snippet poster(title: Known, line?: string)}<Title title={card(title, line)} caption more={{ onpoint: point(title.id) }} />{/snippet}
{#snippet named(title: Known)}<Cutout text={title.name} art={wideOf(title)} onclick={() => {}} />{/snippet}
{#snippet follows(text: string, list: Known[])}{@const title = lit(list)}<Swap id={title.id} what={wideOf(title)} fit>{#snippet children(art)}<Cutout {text} {art} />{/snippet}</Swap>{/snippet}
{#snippet programme({ id }: { id: string }, picture: Snippet)}{@const title = one(id.slice(id.indexOf(' ') + 1))}<Title title={card(title)} wide more={{ picture }} />{/snippet}

{#snippet leftSays()}{@render named(one('lanterns', 2))}{/snippet}
{#snippet likeSays()}<Text role="title">More like</Text>{@render named(one('zootopia'))}{/snippet}
{#snippet meetsSays()}{@render named(one('practical-magic', 3))}<Text role="title" quiet>meets</Text>{@render named(one('agatha-all-along', 4))}{/snippet}
{#snippet becauseSays()}{@const seed = (because.find(({ title }) => title.id === over) ?? because[0]!).seed}<Text role="title">Because you liked</Text><Swap id={seed.id} what={seed} fit>{#snippet children(title)}{@render named(title)}{/snippet}</Swap>{/snippet}
{#snippet genreSays()}{@render follows('Animation', genre)}{/snippet}
{#snippet fromSays()}<Text role="title">From</Text>{@render follows(from.name, theirs)}{/snippet}
{#snippet beforeSays()}<Text role="title">Before</Text>{@render named(next)}{/snippet}
{#snippet beforeEnd()}<Text quiet>{look === 'episodes' ? '3 hr to go, in 9 days' : '9 hr 25 min to go, in 12 days'}</Text>{/snippet}
{#snippet timeSays()}<Text role="title">Over by</Text><Button icon="clock" label={clock(until)} onclick={later} />{/snippet}
{#snippet starsSay()}<Text role="title">You gave these</Text><Rating label="Which rating" bind:value={() => stars, (value) => { if (value) stars = value; }} />{/snippet}
{#snippet lovedSays()}<Swap id={lover?.title.id ?? ''} what={lover ? { faces: lover.faces, says: `${and(lover.faces.map(({ name }) => name))} loved this` } : { faces: pool.some(0, 5), says: 'Friends love these' }} fit>{#snippet children({ faces, says })}<Stack across gap="nest"><Heads {faces} /><Text role="title">{says}</Text></Stack>{/snippet}</Swap>{/snippet}

{#snippet slice(episode: (typeof episodes)[number])}
  {@const wide = opened === episode.id}{@const shown = { id: episode.id, name: episode.name, wide: episode.art, tall: episode.art, facts: episode.seen ? { watched: true } : episode.left ? { left: 24 } : {} } satisfies Shown}
  <Strip name={episode.name} line={`Episode ${episode.number}`} short={String(episode.number)} art={episode.art} open={wide} sealed={episode.sealed}>
    {#snippet children(picture)}<Title kind="episode" guide wide more={{ slim: !wide, picture, onpoint: (is) => { if (is && !episode.sealed) opened = episode.id; } }} title={shown} onopen={() => { opened = episode.id; }} />{/snippet}
  </Strip>
{/snippet}

{#if of === 'progress'}<Progress titles={mine} profile={look === 'profile'} />
{:else if of === 'left-off'}
  <Section title="Where you left off" says={leftSays} at={2} steps>{#each pool.going as episode, i (i)}<Title kind="episode" guide wide caption title={{ id: `going ${i}`, name: episode.name, wide: episode.art, tall: episode.art, line: `Season 1, episode ${i + 1}`, facts: i < 2 ? { watched: true } : i === 2 ? { left: 31 } : {} }} />{/each}</Section>
{:else if of === 'numbers'}
  {#if look === 'top'}<Section title={made ? `Best of ${house.name}` : 'Top 10 movies'} foot={made} steps>{#each top as title, i (title.id)}<Rank place={i + 1} art={wideOf(title)}><Title title={card(title, `${41 - i * 3} plays`)} caption={!made} /></Rank>{/each}</Section>
  {:else if look === 'days'}<Section title={on === 'later' ? 'Not out yet' : 'Coming up'} steps>{#each coming as { title, days, first } (title.id)}{#if first}<Rank place={ahead(days).getDate()} label={near(days)} art={wideOf(title)}>{@render poster(title, title.kind === 'show' ? 'New season' : 'Comes out')}</Rank>{:else}{@render poster(title, title.kind === 'show' ? 'New season' : 'Comes out')}{/if}{/each}</Section>
  {:else if look === 'decades'}<Section title="Through the years" steps>{#each decades as { decade, titles } (decade)}{#each titles as title, i (title.id)}{#snippet it()}{@render poster(title, [on === 'person' && roleOf(title.id), title.year].filter(Boolean).join(', '))}{/snippet}{#if i}{@render it()}{:else}<Rank place={`${String(decade).slice(2)}s`} art={wideOf(title)}>{@render it()}</Rank>{/if}{/each}{/each}</Section>
  {:else}<Section title="A movie, by how long you have" steps>{#each lengths as { place, label, titles } (place)}{#each titles as title, i (title.id)}{#snippet it()}{@render poster(title, pool.long(title.minutes ?? 0))}{/snippet}{#if i}{@render it()}{:else}<Rank {place} {label} art={wideOf(title)}>{@render it()}</Rank>{/if}{/each}{/each}</Section>{/if}
{:else if of === 'top-first'}
  {@const [first, ...others] = top}
  <Section title="Top 10 movies" size="large" high={4} steps>
    <Rank as="step" spans><Title title={card(first!)} large /></Rank>
    {#each others as title, i (title.id)}<Rank as="line" place={i + 2}><Title title={card(title, pool.factsOf(title))} more={{ place: 'side' }} caption /></Rank>{/each}
  </Section>
{:else if of === 'cutout'}
  {#if look === 'like'}<Section title="More like it" says={likeSays} steps>{#each pick(['puss-in-boots', 'elemental', 'monsters-inc', 'encanto', 'inside-out-2', 'turning-red', 'the-lego-movie', 'luca']) as title (title.id)}{@render poster(title, pool.factsOf(title))}{/each}</Section>
  {:else if look === 'meets'}<Section title="Between two you know" says={meetsSays} steps>{#each pick(['stardust', 'mayfair-witches', 'lake-house', 'casper', 'the-school-for-good-and-evil', 'encanto', 'two-weeks', 'wicker']) as title (title.id)}{@render poster(title, pool.factsOf(title))}{/each}</Section>
  {:else if look === 'because'}<Section title="Because of what you liked" says={becauseSays} steps>{#each because as { title } (title.id)}{@render poster(title, pool.factsOf(title))}{/each}</Section>
  {:else if look === 'genre'}<Section title="Animation" says={genreSays} steps>{#each genre as title (title.id)}{@render poster(title, pool.lengthOf(title))}{/each}</Section>
  {:else if look === 'from'}<Section title={`From ${from.name}`} says={fromSays} steps>{#each theirs as title (title.id)}{@render poster(title, String(title.year))}{/each}</Section>
  {:else if look === 'whole'}
    {#each wholes as { name, titles } (name)}{#snippet says()}<Cutout large text={name} art={lead(titles)} href="#cutout" />{/snippet}{#snippet end()}<Text quiet>{titles.length} titles, 3 seen</Text>{/snippet}<Section title={name} {says} {end} steps>{#each titles as title (title.id)}<Title title={card(title)} />{/each}</Section>{/each}
  {:else}{@const titles = set.slice(0, 4)}{#snippet says()}<Cutout large text="Start here" art={lead(titles)} />{/snippet}{#snippet end()}<Text quiet>9 hr 36 min</Text>{/snippet}<Section title="Start here" {says} {end} size="large" steps>{#each titles as title (title.id)}<Title title={card(title)} large />{/each}</Section>{/if}
{:else if of === 'before'}
  <Section title={`Before ${next.name}`} says={beforeSays} end={beforeEnd} steps>
    {#if look === 'episodes'}{#each pool.going.slice(4) as episode, i (i)}<Title kind="episode" guide wide caption title={{ id: `before ${i}`, name: episode.name, wide: episode.art, tall: episode.art, line: `Season 1, episode ${i + 5}`, facts: {} }} />{/each}
    {:else}{#each set.slice(0, -1) as title (title.id)}{@render poster(title, pool.lengthOf(title))}{/each}{/if}
    <Rank place={ahead(look === 'episodes' ? 9 : 12).getDate()} label={ahead(look === 'episodes' ? 9 : 12).toLocaleDateString('en-GB', { month: 'long' })} art={wideOf(next)}>{@render poster(next, look === 'episodes' ? 'New season' : 'Comes out')}</Rank>
  </Section>
{:else if of === 'in-time'}<Section title={`Over by ${clock(until)}`} says={timeSays} shown={String(until)} steps>{#snippet children(end)}{#each inTime(Number(end)) as { title, line } (title.id)}{@render poster(title, line)}{/each}{/snippet}</Section>
{:else if of === 'stars'}<Section title={`You gave these ${stars} stars`} says={starsSay} shown={String(stars)} steps>{#snippet children(many)}{#each starred(Number(many)) as title (title.id)}{@render poster(title, pool.factsOf(title))}{/each}{/snippet}</Section>
{:else if of === 'loved'}<Section title="Friends love these" says={lovedSays} steps>{#each loved as { title } (title.id)}<Title title={card(title, pool.factsOf(title))} caption more={{ onpoint: point(title.id, true) }} />{/each}</Section>
{:else if of === 'dont-miss'}<Section title="Don’t miss" size="large" steps>{#each pick(['wildwood', 'visionquest', 'forgotten-island', 'practical-magic-2', 'wicker', 'lanterns']) as title (title.id)}{@render poster(title, pool.factsOf(title))}{/each}</Section>
{:else if of === 'large'}
  <Section title={look === 'worth' ? 'Worth a look' : look === 'newest' ? 'Newest' : 'What comes next'} size={look === 'worth' ? 'normal' : 'large'} steps={look !== 'worth'}>{#each look === 'next' ? set.slice(2) : look === 'newest' ? pick(house.ids, 40).filter(({ wide }) => wide).slice(0, 6) : pick(['eternally-yours', 'visionquest', 'forgotten-island', 'wildwood']) as title (title.id)}<Title title={card(title, pool.factsOf(title))} large />{/each}</Section>
{:else if of === 'plain'}
  {#if look === 'posters'}<Section title={on === 'collection' ? 'In this collection' : 'New to you'}>{#each on === 'collection' ? set : pick(['hexed', 'the-super-mario-galaxy-movie', 'the-devil-wears-prada-2', 'hoppers', 'jumanji-open-world', 'send-help', 'the-cat-in-the-hat', 'toy-story-5', 'the-sheep-detectives', 'heartland']) as title (title.id)}<Title title={card(title)} />{/each}</Section>
  {:else if look === 'line'}<Section title="Known for" steps>{#each pick(pool.roles.map(({ id }) => id), 12) as title (title.id)}<Title title={{ ...card(title, [title.name, title.year].filter(Boolean).join(', ')), name: roleOf(title.id) ?? title.name }} caption />{/each}</Section>
  {:else}<Section title={pool.set.name} href="#plain">{#each set as title, i (title.id)}<Title title={card(title)} here={i === 1} />{/each}</Section>{/if}
{:else if of === 'networks'}{@const [names, titles] = look === 'networks' ? [['HBO', 'Netflix', 'Prime Video', 'Disney+', 'Apple TV'], pool.shows] : [['Pixar', 'DreamWorks', 'A24', 'Lucasfilm', 'Ghibli'], pool.movies]}
  <Section title={look === 'networks' ? 'Networks' : 'Studios'} steps>{#each names as name, i (name)}<World as="wall" {name} line={`${31 - i * 5} ${look === 'networks' ? 'shows' : 'movies'}`} arts={(i ? titles.slice(i * 7, i * 7 + 6) : pick(pool.houses[look === 'networks' ? 0 : 1]!.ids, 6)).map(tallOf)} onclick={() => {}} />{/each}</Section>
{:else if of === 'worlds'}<Section title="Worlds" size="large" steps>{#each pool.worlds as { name, ids }, i (name)}{@const titles = pick(ids, 6, i * 4)}<World {name} line={`${12 + i * 3} titles`} arts={[lead(titles), ...titles.map(tallOf)]} onclick={() => {}} />{/each}</Section>
{:else if of === 'collections'}
  <Section title="Collections" foot steps><Deck name={pool.set.name} line={`${set.length} movies`} arts={set.slice(0, 3).map(tallOf)} onclick={() => {}} />{#each [['Toy boxes', 'toy-story,cars,bugs-life'], ['Pandora’s garage', 'wall-e,up,ratatouille'], ['Monster nights', 'monsters-inc,hotel-transylvania,casper'], ['Undercover', 'congeniality,heat,oceans-8'], ['Long roads', 'speed,lost-city,bullet-train']] as [name, ids], i (name)}<Deck name={name!} line={`${3 + i} movies`} arts={pick(ids!.split(','), 3, i * 3).map(tallOf)} onclick={() => {}} />{/each}</Section>
{:else if of === 'albums'}<Section title="Played a lot lately" foot steps>{#each pool.albums as { name, by, art } (name)}<Deck as="record" {name} line={by} arts={[art]} onclick={() => {}} />{/each}</Section>
{:else if of === 'tickets'}
  {#if look === 'nights'}<Section title="Nights with friends" steps>{#each pick(['encanto', 'gladiator', 'the-lego-movie', 'practical-magic', 'monsters-inc', 'speed', 'coco']) as title, i (title.id)}<Stub day={spoken(ahead(-3 - i * 9))} line={clock(20 * 60 + (i % 4) * 25)} faces={pool.some(i * 2, 2 + (i % 3))} art={tallOf(title)}><Title title={card(title)} /></Stub>{/each}</Section>
  {:else}<Section title="Parties">{#each pick(['forgotten-island', 'zootopia', 'wildwood']) as title, i (title.id)}<Stub day={`${spoken(ahead(2 + i * 5))}, ${clock(20 * 60 + i * 30)}`} line={`Over at ${clock(20 * 60 + i * 30 + (title.minutes ?? 110))}`} faces={pool.some(i * 3, 3 + i)} art={wideOf(title)} tone={look === 'colour' ? (['info', 'success', 'warning'] as const)[i] : undefined} onclick={() => {}}><Card shape="wide" caption="inside" art={wideOf(title)} name={title.name} line={pool.lengthOf(title)} onclick={() => {}} /></Stub>{/each}</Section>{/if}
{:else if of === 'guide'}
  {#if look === 'tonight'}<Section title="On tonight" steps><Guide channels={tonight} start={19 * 60} now={20 * 60 + 22} says={clock}>{#snippet children(slot, picture)}{@render programme(slot, picture)}{/snippet}</Guide></Section>
  {:else}
    <Section title={made ? 'This week' : 'Your week'} steps={!made}>
      <!-- An hour is too wide for it to say anything on a phone, so each says its own day and time there. -->
      {#if device.phone && !made}{#each week as { name, all } (name)}{#each all as slot (slot.id)}<Title wide caption title={card(one(slot.id.slice(2)), `${name}, ${clock(slot.at)}`)} />{/each}{/each}
      {:else}<Guide channels={week} start={20 * 60} says={clock}>{#snippet children(slot, picture)}{@render programme(slot, picture)}{/snippet}</Guide>{/if}
    </Section>
  {/if}
{:else if of === 'episodes'}<Section title="Episodes" at={slices} steps>{#each episodes as episode (episode.id)}{#if episode.season}<Rank {...episode.season}>{@render slice(episode)}</Rank>{:else}{@render slice(episode)}{/if}{/each}</Section>
{:else if of === 'cast'}<Section title="Cast and crew" href="#cast">{#each pool.castOf(on === 'show' ? 'lanterns' : 'avengers-age-of-ultron') as { name, as, art } (name)}<Card shape="circle" caption {name} line={as} {art} onclick={() => {}} />{/each}</Section>
{:else if of === 'trailers'}<Section title="Trailers">{#each pool.scenes.slice(0, 4) as { art }, i (i)}{@const name = ['Trailer', 'Final trailer', 'Teaser', 'Behind the scenes'][i]!}<Card shape="wide" caption {name} {art} badges={i ? [] : [{ id: 'here', icon: 'eye', bare: true, label: 'Shown at the top' }]} corners={{ 'top-right': ['here'] }} action={{ icon: 'play', label: `Play ${name}`, onclick: () => {} }} onclick={() => {}} />{/each}</Section>
{:else}
  {@const arts = wides(6, 4)}
  <Section title="What you keep up" foot steps>
    <Kept many={9} name="Nights in a row" line="In November" art={wideOf(arts[0]!)} marks={look === 'marks'} />
    <Kept many={14} name="Movie Sundays" line="With Mira and Joss" art={wideOf(arts[1]!)} faces={pool.some(0, 2)} marks={look === 'marks'} />
    <Kept many={6} name="Parties together" line="Since the summer" art={wideOf(arts[2]!)} faces={pool.some(3, 3)} marks={look === 'marks'} />
  </Section>
{/if}
