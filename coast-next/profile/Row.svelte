<!--
  One part of someone's page, as one of the approved rows. What they don't share, or what has nothing of the kind asked for, isn't there.
  Rows that say nearly the same are one, with segments between them like the row of what someone is watching. With one part left there are no segments, and it has the name of that part.
-->
<script lang="ts" module>
  import { both, shows, type Kind, type Part, type Person, type Shares, type Thing } from './data';
  export type RowId = 'watching' | 'ten' | 'loves' | 'again' | 'stars' | 'lately' | 'lists' | 'nights' | 'kept' | 'years' | 'worlds' | 'actors' | 'albums' | 'reading' | 'playing' | 'waits' | 'friends' | 'stats' | 'fresh' | 'loved' | 'apart' | 'same' | 'both' | 'taste' | 'days' | 'also';
  type Several = { title: (who: Person) => string; parts: { of: RowId; label: string; /** Only on your own page. */ own?: boolean }[] };
  export const several: Partial<Record<RowId, Several>> = {
    both: { title: (who) => `You and ${who.name}`, parts: [{ of: 'fresh', label: 'New to you' }, { of: 'same', label: 'Both watching' }, { of: 'loved', label: 'Both love' }, { of: 'apart', label: 'Disagree' }] },
    taste: { title: () => 'Favourites', parts: [{ of: 'loves', label: 'All' }, { of: 'again', label: 'Again and again' }, { of: 'years', label: 'By year' }, { of: 'loved', label: 'Friends love too', own: true }] },
    days: { title: () => 'Day by day', parts: [{ of: 'lately', label: 'Lately' }, { of: 'waits', label: 'Looking forward to' }] },
    also: { title: () => 'More than movies', parts: [{ of: 'albums', label: 'Music' }, { of: 'reading', label: 'Books' }, { of: 'playing', label: 'Games' }] },
  };
  const partsIn = (of: RowId, who: Person, kind: Kind, shares: Shares) => several[of]!.parts.filter((part) => (!part.own || who.id === 'you') && filled(part.of, who, kind, shares));
  /** Which part of what someone shares a row belongs to. What is between you two is seen by both anyway. */
  const partOf: Partial<Record<RowId, Part>> = { watching: 'progress', reading: 'progress', playing: 'progress', albums: 'activity', lately: 'activity', stars: 'ratings', ten: 'favourites', loves: 'favourites', again: 'favourites', years: 'favourites', worlds: 'favourites', actors: 'favourites', lists: 'lists', waits: 'lists', kept: 'together', nights: 'together', fresh: 'favourites', loved: 'favourites', apart: 'ratings', same: 'progress', stats: 'insights' };
  export const kindOf: Partial<Record<RowId, Kind>> = { watching: 'screen', stars: 'screen', years: 'screen', worlds: 'screen', actors: 'screen', waits: 'screen', nights: 'screen', kept: 'screen', apart: 'screen', same: 'screen', again: 'screen', albums: 'music', reading: 'book', playing: 'game' };
  const what: Partial<Record<RowId, (who: Person) => Thing[]>> = { ten: (who) => who.ten, loves: (who) => who.loves, lately: (who) => who.lately.flatMap(({ did }) => did.map(({ what }) => what)), lists: (who) => who.lists.flatMap(({ of }) => of), fresh: () => both.fresh, loved: () => both.loved };
  /** Whether there is anything in it: they share it, and it has something of that kind. */
  export const filled = (of: RowId, who: Person, kind: Kind, shares: Shares): boolean => {
    if (several[of]) return partsIn(of, who, kind, shares).length > 0;
    if (shares !== 'all' && partOf[of] && !shows(partOf[of], shares)) return false;
    if (kind === 'all') return true;
    const list = what[of]?.(who).filter((one) => one.kind === kind);
    return list ? list.length >= (of === 'ten' ? 5 : 1) : !kindOf[of] || kindOf[of] === kind;
  };
</script>
<script lang="ts">
  import { Button, Card, Deck, Empty, Kept, Rank, Rating, Section, Segmented, Stub, Surface, Text, World } from '../../coastal';
  import Title from '../card/Title.svelte';
  import Progress from '../progress/Progress.svelte';
  import * as pool from '../row-styles/pool';
  import { around, artists, thing, type Of } from './data';
  import One from './One.svelte';
  let { of, who, kind = 'all', shares = 'all', all = () => undefined, onfriend }: {
    of: RowId; who: Person; kind?: Kind; shares?: Shares;
    /** Where the whole of a part is. */
    all?: (of: Of) => string | undefined;
    onfriend?: () => void;
  } = $props();
  const { card, wideOf, tallOf, pick, long } = pool;
  const you = $derived(who.id === 'you');
  const ofKind = (list: Thing[]) => list.filter((one) => kind === 'all' || one.kind === kind);
  const there = $derived(filled(of, who, kind, shares));
  /** Of several in one row: which can be chosen, and which is. */
  const parts = $derived(several[of] ? partsIn(of, who, kind, shares) : []);
  let part = $state<string>();
  const now = $derived((parts.find(({ of }) => of === part) ?? parts[0])?.of);
  const names: Partial<Record<RowId, string>> = { loves: 'Favourites', years: 'Through the years', albums: 'Played a lot lately', reading: 'Books', playing: 'Games', lately: 'Lately', waits: 'Looking forward to', again: 'Again and again' };
  const leads: Partial<Record<RowId, Of>> = { loves: 'favourites', lately: 'lately' };

  const today = new Date(), ahead = (days: number) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + days);
  const near = (days: number) => (days === 0 ? 'Today' : days === -1 ? 'Yesterday' : days === 1 ? 'Tomorrow' : ahead(days).toLocaleDateString('en-GB', Math.abs(days) < 7 ? { weekday: 'long' } : { month: 'long' }));
  const spoken = (date: Date) => date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  const and = (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]);

  let stars = $state(5);
  const ten = $derived(ofKind(who.ten)), loves = $derived(ofKind(who.loves));
  const lately = $derived(who.lately.map(({ days, did }) => ({ days, did: did.filter(({ what }) => kind === 'all' || what.kind === kind) })).filter(({ did }) => did.length));
  const lists = $derived(who.lists.filter(({ of }) => ofKind(of).length));
  const nights = $derived(pick(you ? ['lanterns', 'gladiator', 'other-mommy', 'eternally-yours', 'speed', 'encanto'] : ['eternally-yours', 'zootopia', 'the-mummy-returns', 'casper']).map((title, i) => ({ title, at: `${spoken(ahead(-3 - i * 9))}, ${20 + (i % 2)}:${i % 3 ? '30' : '00'}`, faces: you ? pool.some(i * 3, 2 + (i % 3)) : [who.face, ...pool.some(i + 1, i % 3)].filter(({ name }, at, list) => list.findIndex((one) => one.name === name) === at) })));
  const years = $derived([...Map.groupBy([...who.loves, ...who.ten, ...Object.values(who.stars).flat().map((title) => thing(title))].flatMap(({ title }) => (title?.year ? [title] : [])), ({ year }) => Math.floor(year! / 10) * 10)].sort(([a], [b]) => b - a).map(([decade, titles]) => ({ decade, titles: [...new Set(titles)].slice(0, 5) })).filter(({ titles }) => titles.length > 1));
</script>

{#snippet cards(of: RowId)}
  {#if of === 'loves'}{#each loves as one (one.id)}<One {one} />{/each}
  {:else if of === 'again'}{#each who.again as title (title.id)}<One one={thing(title)} />{/each}
  {:else if of === 'years'}{#each years as { decade, titles } (decade)}{#each titles as title, i (title.id)}{#if i}<One one={thing(title, String(title.year))} />{:else}<Rank place={`${String(decade).slice(2)}s`} art={wideOf(title)}><One one={thing(title, String(title.year))} /></Rank>{/if}{/each}{/each}
  {:else if of === 'lately'}{#each lately as { days, did } (days)}{#each did as { what, line }, i (what.id)}{#if i}<One one={what} {line} />{:else}<Rank place={ahead(-days).getDate()} label={near(-days)} art={what.wide ?? what.art}><One one={what} {line} /></Rank>{/if}{/each}{/each}
  {:else if of === 'waits'}{#each who.waits as { title, days } (title.id)}<Rank place={ahead(days).getDate()} label={near(days)} art={wideOf(title)}><One one={thing(title, title.kind === 'show' ? 'New season' : 'Comes out')} /></Rank>{/each}
  {:else if of === 'albums'}{#each who.played as { id, name, line, art } (id)}<Deck as="record" {name} {line} arts={[art]} onclick={() => {}} />{/each}
  {:else if of === 'reading'}{#each who.reading as one, i (one.id)}<One {one} line={i < 3 ? `${[38, 64, 12][i]}% read` : 'Finished'} />{/each}
  {:else if of === 'playing'}{#each who.playing as one (one.id)}<One {one} line={`${one.left ?? 6} hr to go`} />{/each}
  {:else if of === 'fresh'}{#each ofKind(both.fresh) as one (one.id)}<One {one} />{/each}
  {:else if of === 'loved'}{#each ofKind(both.loved) as one (one.id)}<One {one} />{/each}
  {:else if of === 'apart'}{#each both.apart as { title, line } (title.id)}<One one={thing(title, line)} />{/each}
  {:else if of === 'same'}{#each both.same as { title, line } (title.id)}<One one={thing(title, line)} />{/each}{/if}
{/snippet}
{#snippet choose()}<Segmented label={several[of]!.title(who)} options={parts.map(({ of, label }) => ({ value: of, label }))} bind:value={() => now!, (to) => (part = to)} />{/snippet}
{#snippet starsSay()}<Text role="title">{you ? 'You gave these' : `${who.name} gave these`}</Text><Rating label="Which rating" bind:value={() => stars, (value) => { if (value) stars = value; }} />{/snippet}
{#snippet more()}<Button bare icon="right" label="See all" href={all('rated')} />{/snippet}


{#if there}
  {#if now}<Section title={parts.length > 1 ? several[of]!.title(who) : names[now] ?? several[of]!.title(who)} href={leads[now] && all(leads[now])} end={parts.length > 1 ? choose : undefined} shown={now} foot={of === 'also'} steps={parts.length < 2}>{#snippet children(which)}{@render cards(which as RowId)}{/snippet}</Section>
  {:else if of === 'watching'}<Progress titles={who.watching} href={all('finished')} profile />
  {:else if of === 'ten' && ten.length > 4}
    {@const [first, ...others] = ten}
    <Section title="Top 10" size="large" high={4} steps>
      <Rank as="step" spans><One one={first!} large /></Rank>
      {#each others as one, i (one.id)}<Rank as="line" place={i + 2}><One {one} side /></Rank>{/each}
    </Section>
  {:else if of === 'loves' && loves.length}<Section title="Favourites" href={all('favourites')} steps>{@render cards(of)}</Section>
  {:else if of === 'again'}<Section title="Again and again" size="large" steps>{#each who.again as title (title.id)}<Title title={card(title, pool.factsOf(title))} large />{/each}</Section>
  {:else if of === 'stars'}<Section title={`${you ? 'You' : who.name} gave these ${stars} stars`} says={starsSay} end={more} shown={String(stars)} steps>{#snippet children(many)}{#each who.stars[Number(many)]! as title (title.id)}<One one={thing(title)} />{/each}{/snippet}</Section>
  {:else if of === 'lately' && lately.length}
    <Section title="Lately" href={all('lately')} steps>{@render cards(of)}</Section>
  {:else if of === 'lists' && lists.length}<Section title="Lists" href={all('lists')} foot steps>{#each lists as { name, of }, i (name)}<Deck {name} line={`${of.length * 3 + i} titles`} arts={of.slice(0, 3).map(({ art }) => art)} onclick={() => {}} />{/each}</Section>
  {:else if of === 'nights'}
    <Section title={you ? 'Nights with friends' : 'Nights together'} steps>{#each nights as { title, at, faces } (title.id)}
      <Stub day={at} line={`With ${and(faces.map(({ name }) => name))}`} {faces} art={wideOf(title)} onclick={() => {}}><Card shape="wide" caption="inside" art={wideOf(title)} name={title.name} line={pool.lengthOf(title)} onclick={() => {}} /></Stub>{/each}</Section>
  {:else if of === 'kept'}<Section title={you ? 'What you keep up' : `What ${who.name} keeps up`} foot steps>{#each who.kept as { many, name, line, with: at }, i (name)}<Kept {many} {name} {line} art={wideOf(pool.wides(6 + i + (you ? 0 : 5), 1)[0]!)} faces={at === undefined ? [] : pool.some(at, 2)} marks={false} />{/each}</Section>
  {:else if of === 'years'}<Section title="Through the years" steps>{@render cards(of)}</Section>
  {:else if of === 'worlds'}<Section title="Worlds" size="large" steps>{#each pool.worlds.filter(({ name }) => who.worlds.includes(name)) as { name, ids }, i (name)}{@const titles = pick(ids, 6, i * 4)}<World {name} logo={pool.logoOf(name)} line={`${9 + i * 3} seen`} arts={[wideOf(titles.find(({ wide }) => wide) ?? titles[0]!), ...titles.map(tallOf)]} onclick={() => {}} />{/each}</Section>
  {:else if of === 'actors'}<Section title="People" steps>{#each [...who.actors, ...(kind === 'screen' ? [] : artists.slice(you ? 0 : 5, you ? 3 : 8))] as { name, art } (name)}<Card shape="circle" caption {name} {art} onclick={() => {}} />{/each}</Section>
  {:else if of === 'albums'}<Section title="Played a lot lately" foot steps>{@render cards(of)}</Section>
  {:else if of === 'reading'}<Section title="Books" steps>{@render cards(of)}</Section>
  {:else if of === 'playing'}<Section title="Games" steps>{@render cards(of)}</Section>
  {:else if of === 'waits'}<Section title="Looking forward to" steps>{@render cards(of)}</Section>
  {:else if of === 'friends'}<Section title={you ? 'Friends' : 'Friends you share'} steps>{#each around.filter(({ name }) => name !== who.name).slice(0, you ? undefined : 4) as { name, art, match } (name)}<Card shape="circle" caption {name} line={you ? `${match}% alike` : undefined} {art} onclick={() => name === 'Mira' && onfriend?.()} />{/each}</Section>
  {:else if of === 'stats'}<Section title="Stats" list="whole"><Surface size="panel"><Empty icon="rising" title="Stats go here" line="Left open on purpose." /></Surface></Section>
  {:else if of === 'fresh' && ofKind(both.fresh).length}{#snippet says()}<Text role="title">{who.name} loves these, new to you</Text>{/snippet}<Section title={`${who.name} loves these, new to you`} {says} steps>{@render cards(of)}</Section>
  {:else if of === 'loved' && ofKind(both.loved).length}<Section title={you ? 'You and your friends love' : 'You both love'} steps>{@render cards(of)}</Section>
  {:else if of === 'apart'}<Section title="Where you disagree" steps>{@render cards(of)}</Section>
  {:else if of === 'same'}<Section title="Both in the middle of" size="large" steps>{#each both.same as { title, line } (title.id)}<Title title={card(title, line)} kind="series" large />{/each}</Section>
  {/if}
{/if}
