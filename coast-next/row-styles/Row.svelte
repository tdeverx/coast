<!-- One row design, in one of its uses, as the page it stands on draws it. How each is written is in the docs of `Section`. -->
<script lang="ts">
  import type { ComponentProps, Snippet } from 'svelte';
  import { About, Bubble, Button, Card, Cell, Cells, Cutout, Deck, Group, Guide, Heads, Hero, Kept, Mosaic, Quote, Rank, Rating, Rows, Section, Segmented, Stack, Strip, Stub, Swap, Text, World, screen as device, type FactContent } from '../../coastal';
  import Title from '../card/Title.svelte';
  import type { Shown } from '../card/titles';
  import Progress from '../progress/Progress.svelte';
  import { goingOf } from '../progress/titles';
  import type { Title as Known } from '../search/brain/library';
  import { opens } from '../card/opens';
  import * as pool from './pool';
  import type { PlaceId } from './styles';
  type Channel = ComponentProps<typeof Guide>['channels'][number];
  let { of, look, on }: { of: string; look: string; /** The page it is on. One that is not used has none. */ on?: PlaceId } = $props();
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

  const seeds = wides(0, 3);
  const genre = pool.ofGenre('Animation', 0, 10).filter(({ wide }) => wide), from = pool.houses[0]!, theirs = pick(from.ids, 10);
  const lit = $derived((list: Known[]) => list.find(({ id }) => id === over) ?? list.find(({ wide }) => wide) ?? list[0]!);
  const wholes = [{ name: 'For rainy days', titles: pick(['practical-magic', 'lake-house', 'heartstopper', 'the-gilded-age', 'ratatouille', 'stardust', 'casper', 'two-weeks']) }];
  const lead = $derived((titles: Known[]) => wideOf(titles.find(({ wide }) => wide) ?? titles[0]!));

  let until = $state(23 * 60), stars = $state(5);
  const later = () => { until = until >= 25 * 60 ? 21 * 60 : until + 30; };
  const inTime = (end: number) => pool.movies.filter(({ minutes }) => minutes && minutes > 60 && minutes <= end - 20.5 * 60 - 20).slice(0, 10).map((title) => ({ title, line: `Over at ${clock(20 * 60 + 35 + title.minutes!)}` }));
  const starred = (many: number) => pool.screen.slice(many * 9, many * 9 + 2 + many * 2);
  const loved = pick(['coco', 'the-lego-movie', 'silo', 'white-lotus', 'fallout', 'heartstopper', 'kubo-and-the-two-strings', 'archer']).map((title, i) => ({ title, faces: pool.some(i * 3, 1 + (i % 3)) }));
  const lover = $derived(loved.find(({ title }) => title.id === over));
  const and = (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]);

  const set = $derived(pick(pool.set.ids)), next = $derived(look === 'season' ? one('lanterns', 2) : (set.at(-1) ?? seeds[0]!));
  const tonight: Channel[] = $derived(['HBO', 'AMC', 'Prime Video'].map((name, line) => { const shows = wides(line * 5 + 2, 3, pool.aired); return { name, art: wideOf(shows[0]!), href: '#guide', all: shows.map((title, i) => ({ id: `${line} ${title.id}`, name: title.name, line: `Season ${1 + ((line + i) % 4)}, episode ${2 + i * 3}`, art: wideOf(title), at: 19 * 60 + line * 30 + i * 60 + (i > 1 ? 30 : 0), minutes: i === 1 ? 90 : 60 })) }; }));
  const week: Channel[] = $derived([0, 1, 2, 4, 6].map((days, line) => ({ name: days < 2 ? near(days) : ahead(days).toLocaleDateString('en-GB', { weekday: 'long' }), all: (made ? pick(house.ids, 12).filter(({ wide }) => wide) : wides(line * 2 + 20, 2, pool.aired)).slice(made ? line % 3 : 0, made ? (line % 3) + 1 : 2 - (line % 2)).map((title, i) => ({ id: `${line} ${title.id}`, name: title.name, line: `Episode ${line + 3}`, art: wideOf(title), at: 20 * 60 + (line % 2) * 30 + i * 90, minutes: 60 })) })));

  let opened = $state<string | undefined>('1 2');
  /** Every episode, and how far someone is: three seasons in the row would be the same again. */
  const episodes = $derived(pool.seasons.flatMap((season, s) => season.episodes.map((episode, i) => { const at = s * 6 + i, seen = at < 8; return { ...episode, id: `${s} ${i}`, number: i + 1, season: i ? undefined : { place: s + 1, art: season.art }, seen, sealed: at > 8, left: at === 8 }; })));
  let part = $state('videos'), piece = $state<number>();
  /** What someone did, and on which of the last days. */
  const did = wides(10, 7, pool.aired).map((title, i) => ({ title, who: pool.some(i, 1)[0]!, did: ['Watched episode 4', 'Gave it 5 stars', 'Started it', 'Finished season 1'][i % 4]!, day: [0, 0, 1, 1, 3, 3, 4][i]!, first: [true, false, true, false, true, false, true][i]! }));
  const told = wides(14, 5).map((title, i) => ({ title, who: pool.some(i + 1, 1)[0]!, words: pool.said[i]!, stars: 5 - (i % 3) }));
  const facts: FactContent[] = [
    { icon: 'sparkle', label: 'Match', value: '92%', onclick: () => {} }, { icon: 'calendar', label: 'Released', value: '23 April 2015' }, { icon: 'globe', label: 'Language', value: 'English' },
    { icon: 'film', label: 'Studio', value: 'Marvel Studios', href: '#about' }, { icon: 'layers', label: 'Genre', value: 'Action', href: '#about' }, { icon: 'hd', label: 'Your copy', value: '4K' },
  ];
  /** A title as the feature row has it. */
  const featured = (title: Known) => ({ id: `across ${title.id}`, name: title.name, logo: title.logo ?? undefined, art: title.large ?? wideOf(title), tint: title.tint ?? undefined, story: title.story ?? undefined, facts: [pool.lengthOf(title), String(title.year ?? ''), ...title.genres.slice(0, 2)].filter(Boolean) });
  const press = () => {};
  /** Every record of the one artist who has a page here, newest first. */
  const records = pool.albums.filter(({ by }) => by === pool.albums[0]!.by).map((one, i) => ({ ...one, year: one.year ?? 2024 - i * 2 })).sort((a, b) => b.year - a.year);
  const fresh = pick(['hexed', 'the-super-mario-galaxy-movie', 'the-devil-wears-prada-2', 'hoppers', 'jumanji-open-world', 'send-help', 'the-cat-in-the-hat', 'toy-story-5', 'the-sheep-detectives', 'heartland']), rainy = pick(['practical-magic', 'lake-house', 'heartstopper', 'the-gilded-age', 'ratatouille', 'stardust', 'casper', 'two-weeks']), shows = pick(['lanterns', 'heartstopper', 'silo', 'white-lotus', 'fallout', 'archer', 'loki', 'the-gilded-age', 'succession']);
  const lists = [['For rainy days', 'practical-magic,ratatouille,stardust'], ['With popcorn', 'gladiator,speed,wonder-woman'], ['Best of the year', 'forgotten-island,wildwood,hexed'], ['To see again', 'casper,encanto,up']].map(([name, ids]) => ({ name: name!, ids: ids!.split(',') }));
  const mine = pool.inProgress((title) => goingOf(title).type);
</script>

{#snippet poster(title: Known, line?: string)}<Title title={card(title, line)} caption more={{ onpoint: point(title.id) }} />{/snippet}
{#snippet named(title: Known)}<Cutout text={title.name} art={wideOf(title)} onclick={() => opens.title?.(title.id)} />{/snippet}
{#snippet follows(text: string, list: Known[])}{@const title = lit(list)}<Swap id={title.id} what={wideOf(title)} fit>{#snippet children(art)}<Cutout {text} {art} onclick={() => {}} />{/snippet}</Swap>{/snippet}
{#snippet programme({ id }: { id: string }, picture: Snippet)}{@const title = one(id.slice(id.indexOf(' ') + 1))}<Title title={card(title)} wide more={{ picture }} />{/snippet}

{#snippet likeSays()}<Text role="title">More like</Text>{@render named(one('zootopia'))}{/snippet}
{#snippet meetsSays()}{@render named(one('practical-magic', 3))}<Text role="title" quiet>meets</Text>{@render named(one('agatha-all-along', 4))}{/snippet}
{#snippet becauseSays()}<Text role="title">Because you liked</Text>{@render named(one('the-hobbit-the-desolation-of-smaug', 1))}{/snippet}
{#snippet genreSays()}{@render follows('Animation', genre)}{/snippet}
{#snippet fromSays()}<Text role="title">From</Text>{@render follows(from.name, theirs)}{/snippet}
{#snippet beforeSays()}<Text role="title">Before</Text>{@render named(next)}{/snippet}
{#snippet beforeEnd()}<Text quiet>{look === 'season' ? '3 hr to go, in 9 days' : '9 hr 25 min to go, in 12 days'}</Text>{/snippet}
{#snippet timeSays()}<Text role="title">Over by</Text><Button icon="clock" label={clock(until)} onclick={later} />{/snippet}
{#snippet starsSay()}<Text role="title">You gave these</Text><Rating label="Which rating" bind:value={() => stars, (value) => { if (value) stars = value; }} />{/snippet}
{#snippet lovedSays()}<Swap id={lover?.title.id ?? ''} what={lover ? { faces: lover.faces, says: `${and(lover.faces.map(({ name }) => name))} loved this` } : { faces: pool.some(0, 5), says: 'Friends love these' }} fit>{#snippet children({ faces, says })}<Stack across gap="nest"><Heads {faces} /><Text role="title">{says}</Text></Stack>{/snippet}</Swap>{/snippet}

{#snippet slice(episode: (typeof episodes)[number])}
  {@const wide = opened === episode.id}{@const shown = { id: episode.id, name: episode.name, wide: episode.art, tall: episode.art, facts: episode.seen ? { watched: true } : episode.left ? { left: 24 } : {} } satisfies Shown}
  <Strip name={episode.name} line={`Episode ${episode.number}`} short={String(episode.number)} art={episode.art} open={wide} sealed={episode.sealed}>
    {#snippet children(picture)}<Title kind="episode" guide wide more={{ slim: !wide, picture, onpoint: (is) => { if (is && !episode.sealed) opened = episode.id; } }} title={shown} onopen={() => { opened = episode.id; }} />{/snippet}
  </Strip>
{/snippet}

{#snippet squares(all: typeof records, line: (one: (typeof records)[number]) => string)}{#each all as one (one.name)}<Card shape="square" caption name={one.name} line={line(one)} art={one.art} onclick={press} />{/each}{/snippet}
{#snippet work({ name, line, art }: pool.Work)}<Card caption {name} {line} {art} onclick={press} />{/snippet}
{#snippet posters(list: Known[], says: (title: Known, i: number) => string = pool.factsOf)}{#each list as title, i (title.id)}{@render poster(title, says(title, i))}{/each}{/snippet}
{#snippet video(art: string, i: number)}{@const name = ['Trailer', 'Final trailer', 'Teaser', 'Behind the scenes'][i % 4]!}<Card shape="wide" caption {name} {art} badges={i ? [] : [{ id: 'here', icon: 'eye', bare: true, label: 'Shown at the top' }]} corners={{ 'top-right': ['here'] }} action={{ icon: 'play', label: `Play ${name}`, onclick: press }} onclick={press} />{/snippet}
{#snippet mediaRow()}
  {#snippet choice()}<Segmented label="Which media" options={[{ value: 'videos', label: 'Videos' }, { value: 'images', label: 'Images' }]} bind:value={part} />{/snippet}
  <Section title="Media" end={choice} shown={part}>{#snippet children(which)}{#each pool.scenes as { art }, i (i)}{#if which === 'images'}<Card shape="wide" name={`Image ${i + 1}`} {art} onclick={press} />{:else if i < 4}{@render video(art, i)}{/if}{/each}{/snippet}</Section>
{/snippet}
{#snippet comments()}
  {#snippet says()}<Text role="title">Comments</Text><Heads faces={pool.some(0, 3)} /><Text quiet>2 wait until you finish it</Text>{/snippet}
  {#snippet write()}<Button icon="chat" label="Comment" onclick={press} />{/snippet}
  <Section title="Comments" {says} end={write}>{#each pool.said as words, i (i)}<Quote from={pool.some(i, 1)[0]!} over={['19 min', '42 min', '1 hr 4 min', 'The end', '58 min'][i]} {words} onclick={press} />{/each}</Section>
{/snippet}
{#snippet learn()}<Button material="clear" icon="info" label="Learn more" onclick={press} />{/snippet}
{#snippet lines(all: { name: string; line?: string; value?: string }[], icon: 'clock' | 'trophy' | 'headphones')}{#each all as { name, line, value } (name)}<Cell {icon} label={name} {line} {value} onclick={press} />{/each}{/snippet}

{#if of === 'progress'}<Progress titles={mine} profile={look === 'profile'} />
{:else if of === 'name'}
  {#if look === 'leads'}<Section title="Cast and crew" href="#name">{#each pool.castOf('lanterns') as { name, as, art } (name)}<Card shape="circle" caption {name} line={as} {art} onclick={press} />{/each}</Section>
  {:else}<Section title="New to you">{@render posters(fresh)}</Section>{/if}
{:else if of === 'beside'}
  {#if look === 'segment'}{@render mediaRow()}{:else if look === 'button'}{@render comments()}
  {:else}{#snippet end()}<Text quiet>8 titles, 3 seen</Text>{/snippet}<Section title="For rainy days" {end}>{@render posters(rainy)}</Section>{/if}
{:else if of === 'numbers'}
  {#if look === 'top' || look === 'best' || look === 'ranked'}<Section title={look === 'best' ? `Best of ${house.name}` : look === 'ranked' ? 'From 1 to 10' : 'Top 10 movies'}>{#each top as title, i (title.id)}<Rank place={i + 1} art={wideOf(title)}>{@render poster(title, pool.factsOf(title))}</Rank>{/each}</Section>
  {:else if look === 'week'}<Section title="Most watched among you this week">{#each wides(4, 6) as title, i (title.id)}{@const faces = pool.some(i, 5 - Math.min(3, i))}<Rank place={i + 1} art={wideOf(title)}><Title title={card(title, pool.factsOf(title))} wide={title.kind === 'show'} caption more={{ badges: [{ id: 'friends', faces, label: and(faces.map(({ name }) => name)) ?? '' }], corners: { 'top-left': ['friends'] } }} /></Rank>{/each}</Section>
  {:else if look === 'order'}<Section title={on === 'movie' ? pool.set.name : 'In order'} href={on === 'movie' ? '#numbers' : undefined}>{#each set as title, i (title.id)}<Rank place={i + 1} art={wideOf(title)}><Title title={card(title, undefined, i < 2 ? { watched: true } : {})} guide /></Rank>{/each}</Section>
  {:else if look === 'issues'}<Section title="In order">{#each pool.comics as one, i (one.id)}<Rank place={i + 1} art={one.art}>{@render work(one)}</Rank>{/each}</Section>
  {:else if look === 'years'}<Section title="Every record, newest first">{#each records as one, i (one.name)}{#snippet it()}<Card shape="square" caption name={one.name} line={`${9 + i} songs`} art={one.art} onclick={press} />{/snippet}<Rank place={`’${one.year % 100}`} art={one.art}>{@render it()}</Rank>{/each}</Section>
  {:else if look === 'days'}<Section title={on === 'later' ? 'Not out yet' : on === 'profile' ? 'Looking forward to' : 'Coming up'}>{#each coming as { title, days, first } (title.id)}{#if first}<Rank place={ahead(days).getDate()} label={near(days)} art={wideOf(title)}>{@render poster(title, title.kind === 'show' ? 'New season' : 'Comes out')}</Rank>{:else}{@render poster(title, title.kind === 'show' ? 'New season' : 'Comes out')}{/if}{/each}</Section>
  {:else if look === 'decades'}<Section title="Through the years">{#each decades as { decade, titles } (decade)}{#each titles as title, i (title.id)}{#snippet it()}{@render poster(title, [on === 'person' && roleOf(title.id), title.year].filter(Boolean).join(', '))}{/snippet}{#if i}{@render it()}{:else}<Rank place={`${String(decade).slice(2)}s`} art={wideOf(title)}>{@render it()}</Rank>{/if}{/each}{/each}</Section>
  {:else}<Section title="A movie, by how long you have">{#each lengths as { place, label, titles } (place)}{#each titles as title, i (title.id)}{#snippet it()}{@render poster(title, pool.long(title.minutes ?? 0))}{/snippet}{#if i}{@render it()}{:else}<Rank {place} {label} art={wideOf(title)}>{@render it()}</Rank>{/if}{/each}{/each}</Section>{/if}
{:else if of === 'top-first'}
  {#if look === 'games'}{@const [first, ...others] = pool.games}
    <Section title="Games" size="large" high={4}><Rank as="step" spans><Card size="large" shape="wide" name={first!.name} line={first!.line} art={first!.wide} leads={{ icon: 'info', label: 'Learn more' }} onclick={press} /></Rank>{#each others as one, i (one.id)}<Rank as="line" place={i + 2}><Card place="side" caption name={one.name} line={one.line} art={one.art} onclick={press} /></Rank>{/each}</Section>
  {:else}{@const [first, ...others] = look === 'shows' ? shows : top}
    <Section title={look === 'shows' ? 'Shows' : 'Movies'} size="large" high={4}>
      <Rank as="step" spans><Title title={card(first!)} large /></Rank>
      {#each others as title, i (title.id)}<Rank as="line" place={i + 2}><Title title={card(title, pool.factsOf(title))} more={{ place: 'side' }} caption /></Rank>{/each}
    </Section>{/if}
{:else if of === 'ranked'}<Section title="What you play most" high={4}>{#each pool.songs as name, i (name)}<Rank as="line" place={i + 1}><Card place="side" shape="square" caption icon="music" {name} line={`${48 - i * 5} plays`} art={pool.albums[i % pool.albums.length]!.art} onclick={press} /></Rank>{/each}</Section>
{:else if of === 'cutout'}
  {#if look === 'like'}<Section title="More like it" says={likeSays}>{#each pick(['puss-in-boots', 'elemental', 'monsters-inc', 'encanto', 'inside-out-2', 'turning-red', 'the-lego-movie', 'luca']) as title (title.id)}{@render poster(title, pool.factsOf(title))}{/each}</Section>
  {:else if look === 'meets'}<Section title="Between two you know" says={meetsSays}>{#each pick(['stardust', 'mayfair-witches', 'lake-house', 'casper', 'the-school-for-good-and-evil', 'encanto', 'two-weeks', 'wicker']) as title (title.id)}{@render poster(title, pool.factsOf(title))}{/each}</Section>
  {:else if look === 'because'}<Section title="Because of what you liked" says={becauseSays}>{#each pick(['game-of-thrones', 'gladiator', 'stardust', 'the-mummy-returns', 'the-lord-of-the-rings-the-fellowship-of-the-ring', 'wonder-woman', 'the-school-for-good-and-evil', 'raised-by-wolves']) as title (title.id)}{@render poster(title, pool.factsOf(title))}{/each}</Section>
  {:else if look === 'genre'}<Section title="Animation" says={genreSays}>{#each genre as title (title.id)}{@render poster(title, pool.lengthOf(title))}{/each}</Section>
  {:else if look === 'from'}<Section title={`From ${from.name}`} says={fromSays}>{#each theirs as title (title.id)}{@render poster(title, String(title.year))}{/each}</Section>
  {:else if look === 'whole'}
    {#each wholes as { name, titles } (name)}{#snippet says()}<Cutout large text={name} art={lead(titles)} href="#cutout" />{/snippet}{#snippet end()}<Text quiet>{titles.length} titles, 3 seen</Text>{/snippet}<Section title={name} {says} {end}>{#each titles as title (title.id)}{@render poster(title, pool.factsOf(title))}{/each}</Section>{/each}
  {:else if look === 'before' || look === 'season'}
  <Section title={`Before ${next.name}`} says={beforeSays} end={beforeEnd}>
    {#if look === 'season'}{#each pool.going.slice(4) as episode, i (i)}<Title kind="episode" guide wide caption title={{ id: `before ${i}`, name: episode.name, wide: episode.art, tall: episode.art, line: `Season 1, episode ${i + 5}`, facts: {} }} />{/each}
    {:else}{#each set.slice(0, -1) as title (title.id)}{@render poster(title, pool.lengthOf(title))}{/each}{/if}
    <Rank place={ahead(look === 'season' ? 9 : 12).getDate()} label={ahead(look === 'season' ? 9 : 12).toLocaleDateString('en-GB', { month: 'long' })} art={wideOf(next)}>{@render poster(next, look === 'season' ? 'New season' : 'Comes out')}</Rank>
  </Section>
  {/if}
{:else if of === 'in-time'}<Section title={`Over by ${clock(until)}`} says={timeSays} shown={String(until)}>{#snippet children(end)}{#each inTime(Number(end)) as { title, line } (title.id)}{@render poster(title, line)}{/each}{/snippet}</Section>
{:else if of === 'stars'}<Section title={`You gave these ${stars} stars`} says={starsSay} shown={String(stars)}>{#snippet children(many)}{#each starred(Number(many)) as title (title.id)}{@render poster(title, pool.factsOf(title))}{/each}{/snippet}</Section>
{:else if of === 'loved'}<Section title="Friends love these" says={lovedSays}>{#each loved as { title } (title.id)}<Title title={card(title, pool.factsOf(title))} caption more={{ onpoint: point(title.id, true) }} />{/each}</Section>
{:else if of === 'cards'}
  {#if look === 'larger'}<Section title="Don’t miss" size="large">{@render posters(pick(['wildwood', 'visionquest', 'forgotten-island', 'practical-magic-2', 'wicker', 'lanterns']))}</Section>
  {:else if look === 'friends'}<Section title="With friends">{@render posters(wides(40, 9))}</Section>
  {:else if look === 'later'}<Section title="Movies for later">{@render posters(wides(8, 9, pool.movies.filter(({ wide }) => wide)))}</Section>
  {:else if look === 'known'}<Section title="Known for">{#each pick(pool.roles.map(({ id }) => id), 12) as title (title.id)}<Title title={{ ...card(title, [title.name, title.year].filter(Boolean).join(', ')), name: roleOf(title.id) ?? title.name }} caption />{/each}</Section>
  {:else if look === 'love'}<Section title="You and Mira both love">{@render posters(rainy)}</Section>
  {:else if look === 'books'}<Section title={on === 'comic' ? 'More to read' : 'When this one is done'}>{#each pool.books.slice(1) as one (one.id)}{@render work(one)}{/each}</Section>
  {:else if look === 'games'}<Section title="More like it">{#each pool.games.slice(1) as one (one.id)}{@render work(one)}{/each}</Section>
  {:else if look === 'albums'}<Section title={`More from ${pool.albums[0]!.by}`} href="#cards">{@render squares(records.filter(({ name }) => name !== pool.albums[0]!.name), ({ year }) => String(year))}</Section>
  {:else if look === 'waiting'}<Section title="Waiting for you">{@render posters(wides(22, 6), (_, i) => (i % 2 ? '1 comment waits' : `${i + 2} comments wait`))}</Section>
  {:else}<Section title="New to you">{@render posters(fresh)}</Section>{/if}
{:else if of === 'wide'}
  <Section title={look === 'sent' ? 'Sent to you' : 'This week'}>{#each look === 'sent' ? did.slice(1, 5) : did as { title, who, did: what, day, first } (title.id)}
    {#snippet it()}<Title title={card(title, look === 'sent' ? '“You have to see this”' : `Season 1, episode ${day + 2}`)} wide caption more={{ by: { ...who, href: '#wide', did: look === 'sent' ? 'sent it to you' : what } }} />{/snippet}
    {#if first && look !== 'sent'}<Rank place={ahead(-day).getDate()} label={day === 0 ? 'Today' : day === 1 ? 'Yesterday' : ahead(-day).toLocaleDateString('en-GB', { weekday: 'long' })} art={wideOf(title)}>{@render it()}</Rank>{:else}{@render it()}{/if}{/each}</Section>
{:else if of === 'large'}
  <Section title={look === 'worth' ? 'Worth a look' : look === 'newest' ? 'Newest' : 'Top rated movies'} size="large">{#each look === 'sixth' ? wides(18, 5) : look === 'newest' ? pick(house.ids, 40).filter(({ wide }) => wide).slice(0, 6) : pick(['eternally-yours', 'visionquest', 'forgotten-island', 'wildwood']) as title (title.id)}<Title title={card(title, pool.factsOf(title))} large />{/each}</Section>
{:else if of === 'networks' && look === 'library'}
  <Section title="Library">{#each [['Movies', pool.movies.map(tallOf)], ['Shows', pool.shows.map(tallOf)], ['Books', pool.books.map(({ art }) => art)], ['Games', pool.games.map(({ art }) => art)], ['Genres', pool.screen.slice(60, 66).map(tallOf)]] as const as [name, arts], i (name)}<World as="wall" {name} line={`${412 - i * 61} ${name.toLowerCase()}`} arts={[...arts].slice(0, 6)} onclick={press} />{/each}</Section>
{:else if of === 'networks'}{@const [names, titles] = look === 'networks' ? [['HBO', 'Netflix', 'Prime Video', 'Disney+', 'Apple TV'], pool.shows] : [['Pixar', 'Walt Disney Pictures', 'Warner Bros.', 'Marvel Studios', 'A24'], pool.movies]}
  <Section title={look === 'networks' ? 'Networks' : 'Studios'}>{#each names as name, i (name)}<World as="wall" {name} logo={pool.logoOf(name)} line={`${31 - i * 5} ${look === 'networks' ? 'shows' : 'movies'}`} arts={(i ? titles.slice(i * 7, i * 7 + 6) : pick(pool.houses[look === 'networks' ? 0 : 1]!.ids, 6)).map(tallOf)} onclick={() => opens.place?.('studio', name)} />{/each}</Section>
{:else if of === 'worlds'}<Section title="Worlds" size="large">{#each pool.worlds as { name, ids }, i (name)}{@const titles = pick(ids, 6, i * 4)}<World {name} logo={pool.logoOf(name)} line={`${12 + i * 3} titles`} arts={[lead(titles), ...titles.map(tallOf)]} onclick={() => {}} />{/each}</Section>
{:else if of === 'collections'}
  <Section title={look === 'lists' ? 'Lists' : look === 'other' ? 'Other collections' : 'Collections'} foot>{#each look === 'other' ? pool.collections.slice(-2) : look === 'lists' ? lists : pool.collections as { name, ids }, i (name)}<Deck {name} line={look === 'lists' ? `${ids.length} titles, ${i + 1} seen` : `${ids.length} titles`} arts={pick(ids, 3, i * 3).map(tallOf)} onclick={() => opens.place?.('collection', name)} />{/each}</Section>
{:else if of === 'albums'}<Section title={{ lately: 'Played a lot lately', repeat: 'On repeat this week', after: 'Goes well after it', music: 'Music' }[look] ?? ''} foot>{#each pool.albums.slice(['lately', 'repeat', 'after', 'music'].indexOf(look) * 2) as { name, by, art }, i (name)}<Deck as="record" {name} line={look === 'lately' ? `${31 - i * 2} plays` : by} arts={[art]} onclick={() => opens.place?.('album', name)} />{/each}</Section>
{:else if of === 'tickets'}
  {@const nights = look === 'nights'}
  {#snippet plan()}<Button icon="calendar" label="Plan a night" onclick={press} />{/snippet}
  <Section title={nights ? 'Nights with friends' : 'Planned together'} end={nights || on === 'profile' ? undefined : plan}>{#each pick(nights ? ['lanterns', 'gladiator', 'other-mommy', 'eternally-yours', 'speed', 'encanto'] : ['forgotten-island', 'zootopia', 'wildwood']) as title, i (title.id)}{@const at = 20 * 60 + (i % 4) * 30}{@const faces = pool.some(i * 3, 2 + (i % 3))}
    <Stub day={`${spoken(ahead(nights ? -3 - i * 9 : 2 + i * 5))}, ${clock(at)}`} line={nights ? `With ${and(faces.map(({ name }) => name))}` : `Over at ${clock(at + (title.minutes ?? 110))}`} {faces} art={wideOf(title)} onclick={() => opens.title?.(title.id)}><Card shape="wide" caption="inside" art={wideOf(title)} name={title.name} line={pool.lengthOf(title)} onclick={() => opens.title?.(title.id)} /></Stub>{/each}</Section>
{:else if of === 'guide'}
  {#if look === 'tonight'}<Section title="On tonight"><Guide channels={tonight} start={19 * 60} now={20 * 60 + 22} says={clock} onopen={() => {}}>{#snippet children(slot, picture)}{@render programme(slot, picture)}{/snippet}</Guide></Section>
  {:else}
    <Section title={made ? 'This week' : 'Your week'}>
      <!-- An hour is too wide for it to say anything on a phone, so each says its own day and time there. -->
      {#if device.phone && !made}{#each week as { name, all } (name)}{#each all as slot (slot.id)}<Title wide caption title={card(one(slot.id.slice(2)), `${name}, ${clock(slot.at)}`)} />{/each}{/each}
      {:else}<Guide channels={week} start={20 * 60} says={clock}>{#snippet children(slot, picture)}{@render programme(slot, picture)}{/snippet}</Guide>{/if}
    </Section>
  {/if}
{:else if of === 'episodes'}<Section title="Episodes" at={7}>{#each episodes as episode (episode.id)}{#if episode.season}<Rank {...episode.season}>{@render slice(episode)}</Rank>{:else}{@render slice(episode)}{/if}{/each}</Section>
{:else if of === 'people'}
  {@const who = look === 'cast' ? pool.castOf(on === 'movie' ? 'avengers-age-of-ultron' : 'lanterns') : look === 'friends' ? pool.faces.map((face, i) => ({ ...face, as: ['On Zootopia', 'Online', 'Seen today', 'Away', 'Offline'][i % 5] })) : pool.artists.slice(look === 'alike' ? 1 : 0).map(({ name, art }) => ({ name, art, as: undefined }))}
  <Section title={{ cast: 'Cast and crew', friends: 'Friends', play: 'Who you play' }[look] ?? 'If you like them'} href={look === 'cast' && on !== 'game' ? '#people' : undefined}>{#each who as { name, as, art } (name)}<Card shape="circle" caption icon="user" {name} line={as} {art} onclick={press} />{/each}</Section>
{:else if of === 'media'}
  {#if look === 'posters' || look === 'logos'}<Section title={look === 'posters' ? 'Posters' : 'Logos'} size={look === 'logos' ? 'large' : 'normal'}>{#if look === 'posters'}{#each wides(0, 8) as title, i (title.id)}<Card name={`Poster ${i + 1}`} art={tallOf(title)} onclick={press} />{/each}{:else}{#each pool.screen.filter(({ logo, wide }) => logo && wide).slice(0, 5) as title, i (title.id)}<Card shape="wide" size="large" name={`Logo ${i + 1}`} logo={title.logo!} art={wideOf(title)} onclick={press} />{/each}{/if}</Section>
  {:else}<Section title={on === 'pictures' ? 'Images' : 'Media'}>{#each look === 'images' ? pool.scenes : pool.scenes.slice(0, 4) as { art }, i (i)}{#if look === 'images'}<Card shape="wide" name={`Image ${i + 1}`} {art} onclick={press} />{:else}{@render video(art, i)}{/if}{/each}</Section>{/if}
{:else if of === 'lines'}
  {#if look === 'songs'}<Section title="Songs" list>{#each [0, 4] as from (from)}<Cells label="Songs">{#each pool.songs.slice(from, from + 4) as name, i (name)}<Cell number={from + i + 1} label={name} line={pool.albums[0]!.by} value={`${3 + (i % 2)}:${pad(12 + i * 9)}`} onclick={press} />{/each}</Cells>{/each}</Section>
  {:else if look === 'chapters'}<Section title="To listen to" list><Cells label="Chapters">{@render lines(['Chapter 1', 'Chapter 2', 'Chapter 3', 'Chapter 4', 'Chapter 5'].map((name, i) => ({ name, value: `${24 + i * 3} min` })), 'headphones')}</Cells></Section>
  {:else if look === 'takes'}<Section title="How long it takes" list><Cells label="How long it takes">{@render lines([{ name: 'The story', value: '12 hr' }, { name: 'With extras', value: '18 hr' }, { name: 'Everything', value: '37 hr' }], 'clock')}</Cells></Section>
  {:else}<Section title={look === 'last' ? 'The last ones you got' : 'Still to get'} list>{@render lines(pool.prizes.filter(({ done }) => done === (look === 'last')).slice(0, 6), 'trophy')}</Section>{/if}
{:else if of === 'mosaic'}{@const got = pool.prizes.filter(({ done }) => done).length}{@const now = pool.prizes[piece ?? -1]}
  <Section title={`${got} of ${pool.prizes.length} achievements`} href={on === 'game' ? '#mosaic' : undefined} list="whole"><Stack><Mosaic art={pool.games.find(({ wide }) => wide)!.wide!} pieces={pool.prizes} bind:at={piece} onpick={press} /><Stack center gap="tight"><Text role="title">{now?.name ?? 'Every one you get shows a piece'}</Text><Text quiet>{now ? `${now.done ? 'You have it' : 'Not yet'}. ${now.line}` : `${pool.prizes.length - got} to go`}</Text></Stack></Stack></Section>
{:else if of === 'about'}{@const title = one('avengers-age-of-ultron')}
  <Section title="About" list="whole"><About id="about" story={title.story ?? pool.set.story} said={['A match because you love ', { text: 'action', href: '#about' }, ' and like ', { text: 'science fiction', href: '#about' }, '.']} {facts} art={title.large ?? wideOf(title)} /></Section>
{:else if of === 'gave'}<Section title="Friends" list>{#each pool.some(0, 4) as face, i (face.name)}{@const says = i === 2 ? `${face.name} has seen it` : `${face.name} gave it ${5 - i}`}<Rows label={says} notes={[{ id: face.name, title: says, faces: [face], art: wideOf(one('avengers-age-of-ultron')), open: press }]} />{/each}</Section>
{:else if of === 'quotes'}
  {#if look === 'comments'}{@render comments()}
  {:else}{#snippet write()}<Button icon="star" label="Review" onclick={press} />{/snippet}
    <Section title="Reviews" end={write}><Quote from={{ name: 'Friends' }} score="4.2" art={wideOf(one('avengers-age-of-ultron'))} line="5 reviews" />{#each pool.said as words, i (i)}<Quote from={pool.some(i + 2, 1)[0]!} stars={5 - (i % 3)} {words} onclick={press} />{/each}</Section>{/if}
{:else if of === 'watching'}
  {#snippet party()}<Button icon="party" label="Start a party" onclick={press} />{/snippet}
  <Section title="Watching now" end={on === 'profile' ? undefined : party}>{#each wides(2, on === 'profile' ? 1 : 5) as title, i (title.id)}{@const who = pool.some(i, 1)[0]!}<Card shape="wide" caption name={title.name} line={on === 'profile' ? undefined : who.name} art={wideOf(title)} badges={[{ id: 'who', faces: [who], label: who.name }]} corners={{ 'top-left': ['who'] }} action={{ icon: 'party', label: `Watch with ${who.name}`, onclick: press }} onclick={press} />{/each}</Section>
{:else if of === 'words'}
  <Section title={look === 'comments' ? 'Comments' : 'Reviews'}>{#each told as { title, who, words, stars }, i (title.id)}{@const reviews = look === 'reviews'}
    {#snippet spoken()}<Bubble line={{ id: title.id, text: words, from: who }} lines={3} onclick={press} />{/snippet}
    <Title title={card(title, reviews ? [on === 'profile' ? '' : who.name, `${stars} stars`].filter(Boolean).join(' · ') : `Season 1, episode ${i + 1}`)} wide caption more={{ badges: [...(on === 'profile' ? [] : [{ id: 'who', faces: [who], label: who.name }]), ...(reviews ? [{ id: 'stars', icon: 'star' as const, on: true, label: String(stars) }] : [])], corners: { 'top-left': ['who'], 'top-right': ['stars'] }, nest: spoken, action: undefined }} />{/each}</Section>
{:else if of === 'round'}{@const title = one('zootopia')}
  {#snippet says()}<Cutout text={title.name} art={wideOf(title)} onclick={press} /><Heads faces={pool.some(0, 3)} />{/snippet}
  {#snippet end()}<Button icon="chat" label="Comment" onclick={press} />{/snippet}
  {#snippet nest(above: boolean)}<Stack gap="nest" end={!above}><Text quiet>The end</Text><Group down end={!above} gap="nest">{#each pool.said.slice(0, above ? 1 : 3) as text, i (i)}<Bubble line={{ id: `${i}`, text, from: pool.some(i, 1)[0]! }} at={above ? 'left' : 'right'} lines={above ? 3 : 2} onclick={press} />{/each}</Group></Stack>{/snippet}
  <Section title={title.name} {says} {end} list="whole"><Card across name={title.name} shape="wide" size="large" logo={title.logo ?? undefined} art={title.large ?? wideOf(title)} leads={{ icon: 'info', label: 'Learn more' }} onclick={press} {nest} /></Section>
{:else if of === 'feature'}
  {#if look === 'collection'}
    {#snippet inside()}<Section title="In this collection" at={2}>{@render posters(set)}</Section>{/snippet}
    <Hero place="across" titles={[{ ...featured(one('avengers-endgame', 4)), id: 'across set', name: pool.set.name, logo: undefined, story: pool.set.story, facts: ['Collection', `${set.length} titles`] }]} onopen={press} row={inside} actions={learn} />
  {:else if look === 'prompt'}
    {#snippet ask()}<Button material="clear" icon="star" label="Review" onclick={press} /><Button bare material="none" icon="info" label="Learn more" onclick={press} />{/snippet}
    <Hero place="across" titles={[{ ...featured(one('zootopia')), note: 'You watched it', story: 'Your friends see your stars at once, and your words once they have finished it.' }]} onopen={press} actions={ask} />
  {:else}<Hero place="across" titles={[featured(one('wildwood', 5))]} onopen={press} actions={learn} />{/if}
{:else if of === 'kept'}
  {@const arts = wides(6, 4)}
  <Section title="What you keep up" foot>
    <Kept many={9} name="Nights in a row" line="In November" art={wideOf(arts[0]!)} />
    <Kept many={14} name="Movie Sundays" line="With Mira and Joss" art={wideOf(arts[1]!)} faces={pool.some(0, 2)} />
    <Kept many={6} name="Parties together" line="Since the summer" art={wideOf(arts[2]!)} faces={pool.some(3, 3)} />
  </Section>
{:else if of === 'tuck'}<Section title="Top 10 this week">{#each top as title (title.id)}<Rank as="tuck"><Title title={card(title)} /></Rank>{/each}</Section>
{:else if of === 'votes'}<Section title="Your friends’ top 10" foot>{#each top.slice(0, 8) as title, i (title.id)}<Rank as="votes" size={1 - i * 0.06} faces={pool.some(i, Math.max(1, 5 - i))}><Title title={card(title)} /></Rank>{/each}</Section>
{:else if of === 'joined'}<Section title="One leads to the next">{#each wides(3, 7) as title, i (title.id)}{@const both = pool.castOf('lanterns')[i % 5]!}<Rank as="joined" faces={i < 6 ? [{ name: both.name, art: both.art }] : []} label={both.name}><Title title={card(title)} /></Rank>{/each}</Section>
{:else if of === 'stack'}<Section title="What is left" foot>{#each wides(6, 6, pool.aired) as title, i (title.id)}{@const many = [12, 8, 5, 3, 2, 1][i]!}<Deck as="stack" name={title.name} line={`${many} ${many === 1 ? 'episode' : 'episodes'} left`} {many} arts={[tallOf(title)]} onclick={press} />{/each}</Section>
{:else if of === 'pair'}{@const films = wides(12, 8, pool.movies.filter(({ wide }) => wide))}<Section title="A full evening" foot>{#each [0, 2, 4, 6] as i (i)}{@const [a, b] = [films[i]!, films[i + 1]!]}<Deck as="pair" name={`${a.name} + ${b.name}`} line={`${pool.long((a.minutes ?? 100) + (b.minutes ?? 100))} together`} arts={[wideOf(a), wideOf(b)]} onclick={press} />{/each}</Section>
{:else if of === 'leans'}<Section title="People you keep watching" foot>{#each pool.castOf('avengers-age-of-ultron').filter(({ art }) => art).slice(0, 6) as { name, art }, i (name)}<Deck as="person" {name} line={`${9 - i} titles`} arts={[art!, ...pick(pool.set.ids, 2, i).map(tallOf)]} onclick={press} />{/each}</Section>
{:else if of === 'meet'}<Section title="Where they meet" size="large">{#each [0, 1, 2] as i (i)}{@const title = wides(30 + i * 3, 1)[0]!}<World as="meet" name={title.name} line={`${pool.worlds[i % pool.worlds.length]!.name} and ${pool.worlds[(i + 1) % pool.worlds.length]!.name}`} arts={[tallOf(title), ...[i, i + 1].map((at) => lead(pick(pool.worlds[at % pool.worlds.length]!.ids, 6, at * 4)))]} onclick={press} />{/each}</Section>
{:else if of === 'double'}<Section title="Bricks" high={2}>{#each wides(24, 14) as title (title.id)}<Title title={card(title)} wide />{/each}</Section>{/if}
