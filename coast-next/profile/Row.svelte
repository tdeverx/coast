<!--
  One part of someone's page, as one of the approved rows. What they don't share, or what has nothing of the kind asked for, isn't there.
-->
<script lang="ts" module>
  import { both, shows, type Kind, type Part, type Person, type Shares, type Thing } from './data';
  export type RowId = 'watching' | 'ten' | 'loves' | 'again' | 'stars' | 'lately' | 'lists' | 'nights' | 'kept' | 'years' | 'worlds' | 'actors' | 'albums' | 'reading' | 'playing' | 'waits' | 'friends' | 'stats' | 'fresh' | 'loved' | 'apart' | 'same' | 'both';
  /** Rows that say nearly the same are one plain row: what is in it comes in turns, and its line says why it is there. */
  const mixed: Partial<Record<RowId, RowId[]>> = { both: ['fresh', 'same', 'loved', 'apart'] };
  /** Which part of what someone shares a row belongs to. What is between you two is seen by both anyway. */
  const partOf: Partial<Record<RowId, Part>> = { watching: 'progress', reading: 'progress', playing: 'progress', albums: 'activity', lately: 'activity', stars: 'ratings', ten: 'favourites', loves: 'favourites', again: 'favourites', years: 'favourites', worlds: 'favourites', actors: 'favourites', lists: 'lists', waits: 'lists', kept: 'together', nights: 'together', fresh: 'favourites', loved: 'favourites', apart: 'ratings', same: 'progress', stats: 'insights' };
  export const kindOf: Partial<Record<RowId, Kind>> = { watching: 'screen', stars: 'screen', years: 'screen', worlds: 'screen', actors: 'screen', waits: 'screen', nights: 'screen', kept: 'screen', apart: 'screen', same: 'screen', again: 'screen', albums: 'music', reading: 'book', playing: 'game' };
  const what: Partial<Record<RowId, (who: Person) => Thing[]>> = { ten: (who) => who.ten, loves: (who) => who.loves, lately: (who) => who.lately.flatMap(({ did }) => did.map(({ what }) => what)), lists: (who) => who.lists.flatMap(({ of }) => of), fresh: () => both.fresh, loved: () => both.loved };
  /** Whether there is anything in it: they share it, and it has something of that kind. */
  export const filled = (of: RowId, who: Person, kind: Kind, shares: Shares): boolean => {
    if (mixed[of]) return mixed[of].some((one) => filled(one, who, kind, shares));
    if (shares !== 'all' && partOf[of] && !shows(partOf[of], shares)) return false;
    if (kind === 'all') return true;
    const list = what[of]?.(who).filter((one) => one.kind === kind);
    return list ? list.length >= (of === 'ten' ? 5 : 1) : !kindOf[of] || kindOf[of] === kind;
  };
</script>
<script lang="ts">
  import { Card, Cutout, Deck, Empty, Heads, Kept, Rank, Rating, Section, Stack, Stub, Surface, Swap, Text, World } from '../../coastal';
  import Title from '../card/Title.svelte';
  import Progress from '../progress/Progress.svelte';
  import * as pool from '../row-styles/pool';
  import { around, artists, inside, thing, type Of } from './data';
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
  /** One of each in turn, until all are there, and nothing twice. */
  const turns = (lots: Thing[][]) => { const seen = new Set<string>(); return Array.from({ length: Math.max(...lots.map(({ length }) => length)) }, (_, i) => lots.flatMap((lot) => lot[i] ?? [])).flat().filter(({ id }) => !seen.has(id) && seen.add(id)); };
  const said = $derived<Partial<Record<RowId, Thing[]>>>({
    fresh: both.fresh.map((one) => ({ ...one, line: 'New to you' })), loved: both.loved.map((one) => ({ ...one, line: 'You both love it' })),
    same: both.same.map(({ title, line }) => thing(title, line)), apart: both.apart.map(({ title, line }) => thing(title, line)),
  });
  const blend = $derived(mixed[of] ? turns(mixed[of].filter((one) => filled(one, who, kind, shares)).map((one) => ofKind(said[one] ?? []))) : []);

  const today = new Date(), ahead = (days: number) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + days);
  const near = (days: number) => (days === 0 ? 'Today' : days === -1 ? 'Yesterday' : days === 1 ? 'Tomorrow' : ahead(days).toLocaleDateString('en-GB', Math.abs(days) < 7 ? { weekday: 'long' } : { month: 'long' }));
  const spoken = (date: Date) => date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  const and = (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]);

  let stars = $state(5);
  /** The one pointed at, and who of your friends loves each. */
  let over = $state<string>();
  const facesOf = (at: number) => pool.some(at * 3, 1 + (at % 3)), lover = $derived(ofKind(both.loved).findIndex(({ id }) => id === over));
  /** What shows through a title that leads to all of it. Each takes another one, so no two look the same. */
  const through = (list: Thing[], turn: number) => { const wide = list.filter(({ title }) => title?.wide); return wide.length ? wide[turn % wide.length]!.wide : list[0]?.art; };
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
{#snippet starsSay()}<Text role="title">{you ? 'You gave these' : `${who.name} gave these`}</Text><Rating label="Which rating" bind:value={() => stars, (value) => { if (value) stars = value; }} />{/snippet}
{#snippet lovedSays()}<Swap id={lover < 0 ? '' : over!} what={lover < 0 ? { faces: pool.some(0, 5), says: 'Friends love these' } : { faces: facesOf(lover), says: `${and(facesOf(lover).map(({ name }) => name))} loved this` }} fit>{#snippet children({ faces, says })}<Stack across gap="nest"><Heads {faces} /><Text role="title">{says}</Text></Stack>{/snippet}</Swap>{/snippet}
{#snippet lovesSays()}<Cutout large text="Favourites" art={through(who.loves, 0)} href={all('favourites')} />{/snippet}
{#snippet lovesEnd()}<Text quiet>{inside(who, 'favourites').length} in all</Text>{/snippet}
{#snippet latelySays()}<Cutout large text="Lately" art={through(inside(who, 'lately'), you ? 1 : 3)} href={all('lately')} />{/snippet}
{#snippet latelyEnd()}<Text quiet>{lately.reduce((many, { did }) => many + did.length, 0)} in {(lately.at(-1)?.days ?? 0) + 1} days</Text>{/snippet}
{#snippet listsSays()}<Cutout large text="Lists" art={through(inside(who, 'lists'), 2)} href={all('lists')} />{/snippet}
{#snippet listsEnd()}<Text quiet>{lists.reduce((many, { of }, i) => many + of.length * 3 + i, 0)} titles</Text>{/snippet}

{#if there}
  {#if blend.length}<Section title={`You and ${who.name}`} steps>{#each blend as one (one.id)}<One {one} />{/each}</Section>
  {:else if of === 'watching'}<Progress titles={who.watching} href={all('finished')} profile />
  {:else if of === 'ten' && ten.length > 4}
    {@const [first, ...others] = ten}
    <Section title="Top 10" size="large" high={4} steps>
      <Rank as="step" spans><One one={first!} large /></Rank>
      {#each others as one, i (one.id)}<Rank as="line" place={i + 2}><One {one} side /></Rank>{/each}
    </Section>
  {:else if of === 'loves' && loves.length}<Section title="Favourites" says={lovesSays} end={lovesEnd} steps>{@render cards(of)}</Section>
  {:else if of === 'again'}<Section title="Again and again" size="large" steps>{#each who.again as title (title.id)}<Title title={card(title, pool.factsOf(title))} large />{/each}</Section>
  {:else if of === 'stars'}<Section title={`${you ? 'You' : who.name} gave these ${stars} stars`} says={starsSay} shown={String(stars)} steps>{#snippet children(many)}{#each who.stars[Number(many)]! as title (title.id)}<One one={thing(title)} />{/each}{/snippet}</Section>
  {:else if of === 'lately' && lately.length}
    <Section title="Lately" says={latelySays} end={latelyEnd} steps>{@render cards(of)}</Section>
  {:else if of === 'lists' && lists.length}<Section title="Lists" says={listsSays} end={listsEnd} foot steps>{#each lists as { name, of }, i (name)}<Deck {name} line={`${of.length * 3 + i} titles`} arts={of.slice(0, 3).map(({ art }) => art)} onclick={() => {}} />{/each}</Section>
  {:else if of === 'nights'}
    <Section title={you ? 'Nights with friends' : 'Nights together'} steps>{#each nights as { title, at, faces } (title.id)}
      <Stub day={at} line={`With ${and(faces.map(({ name }) => name))}`} {faces} art={wideOf(title)} onclick={() => {}}><Card shape="wide" caption="inside" art={wideOf(title)} name={title.name} line={pool.lengthOf(title)} onclick={() => {}} /></Stub>{/each}</Section>
  {:else if of === 'kept'}<Section title={you ? 'What you keep up' : `What ${who.name} keeps up`} foot steps>{#each who.kept as { many, name, line, with: at }, i (name)}<Kept {many} {name} {line} art={wideOf(pool.wides(6 + i + (you ? 0 : 5), 1)[0]!)} faces={at === undefined ? [] : pool.some(at, 2)} marks={false} />{/each}</Section>
  {:else if of === 'years'}<Section title="Through the years" steps>{@render cards(of)}</Section>
  {:else if of === 'worlds'}<Section title="Worlds" size="large" steps>{#each pool.worlds.filter(({ name }) => who.worlds.includes(name)) as { name, ids }, i (name)}{@const titles = pick(ids, 6, i * 4)}<World {name} logo={pool.logoOf(name)} line={`${9 + i * 3} seen`} arts={[wideOf(titles.find(({ wide }) => wide) ?? titles[0]!), ...titles.map(tallOf)]} onclick={() => {}} />{/each}</Section>
  {:else if of === 'actors'}<Section title="People" steps>{#each [...who.actors, ...(kind === 'screen' ? [] : artists.slice(you ? 0 : 5, you ? 3 : 8))] as { name, art } (name)}<Card shape="circle" caption {name} {art} onclick={() => {}} />{/each}</Section>
  {:else if of === 'albums'}<Section title="Music" foot steps>{@render cards(of)}</Section>
  {:else if of === 'reading'}<Section title="Books" steps>{@render cards(of)}</Section>
  {:else if of === 'playing'}<Section title="Games" steps>{@render cards(of)}</Section>
  {:else if of === 'waits'}<Section title="Looking forward to" steps>{@render cards(of)}</Section>
  {:else if of === 'friends'}<Section title={you ? 'Friends' : 'Friends you share'} steps>{#each around.filter(({ name }) => name !== who.name).slice(0, you ? undefined : 4) as { name, art, match } (name)}<Card shape="circle" caption {name} line={you ? `${match}% alike` : undefined} {art} onclick={() => name === 'Mira' && onfriend?.()} />{/each}</Section>
  {:else if of === 'stats'}<Section title="Stats" list="whole"><Surface size="panel"><Empty icon="rising" title="Stats go here" line="Left open on purpose." /></Surface></Section>
  {:else if of === 'fresh' && ofKind(both.fresh).length}{#snippet says()}<Text role="title">{who.name} loves these, new to you</Text>{/snippet}<Section title={`${who.name} loves these, new to you`} {says} steps>{@render cards(of)}</Section>
  {:else if of === 'loved' && ofKind(both.loved).length}{#if you}<Section title="Friends love these" says={lovedSays} steps>{#each ofKind(both.loved) as one (one.id)}<One {one} onpoint={(is) => { if (is) over = one.id; else if (over === one.id) over = undefined; }} />{/each}</Section>
    {:else}<Section title="You both love" steps>{@render cards(of)}</Section>{/if}
  {:else if of === 'apart'}<Section title="Where you disagree" steps>{@render cards(of)}</Section>
  {:else if of === 'same'}<Section title="Both in the middle of" size="large" steps>{#each both.same as { title, line } (title.id)}<Title title={card(title, line)} kind="series" large />{/each}</Section>
  {/if}
{/if}
