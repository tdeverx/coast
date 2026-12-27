<!-- For You with every idea for a row on it, among the rows it has today, as if all of them were in. Each has its number after its title, and the button at the foot of the left side goes to any of them. -->
<script lang="ts">
  import { onDestroy, onMount, type ComponentProps, type Snippet } from 'svelte';
  import { Avatar, Button, Card, Cell, Cutout, Deck, Dock, Heads, Pad, Rank, Rating, Section, Segmented, Sign, Slider, Stack, Strip, Swap, Text, Tracker, type CardBadge, type Corners } from '../../coastal';
  import Titled from '../card/Title.svelte';
  import ForYou, { type Does } from '../for-you/ForYou.svelte';
  import { review } from '../for-you/review/state.svelte';
  import Poster from '../title/Poster.svelte';
  import { begun, cast, chart, clock, colours, days, decades, episodes, evenings, faceOf, fits, ideas, lasts, lefts, markOf, movedOf, movies, next, numberOf, pages, pairs, parts, people, piles, rated, records, reword, rowOf, shows, titleOf, twins, type Made, type Said, type Title } from './rows';

  review.rate = false;
  type Extra = ComponentProps<typeof Card>;
  /** The one pointed at, for the titles that go along. Every row lets the rest step back by itself. */
  let over = $state<Made>(), where = $state('');
  const point = (row: string, one: Made) => (is: boolean) => { if (is) { over = one; where = row; if (row === 'seed') reason = one; } else if (over === one && where === row) over = undefined; };
  /** Stays after the pointer has left the card, so it can get to the name in the title and press that. */
  let reason = $state<Made>();
  const at = (row: string) => (where === row ? over : undefined);
  const none = () => {};
  const go = (number: number) => document.getElementById(rowOf(number))?.scrollIntoView();
  const linked = () => { const number = Number(location.hash.slice(1)); if (number) go(number); };
  onMount(() => { const timer = setTimeout(linked, 300); return () => clearTimeout(timer); }); // by hand: once every row has its height

  // As long as it takes: what does not fit steps back.
  let room = $state(120), slice = $state(chart[0]!.id), hue = $state(colours[3]!.id);
  // Someone's row.
  let whose = $state(people[4]!.id);
  const who = $derived(people.find(({ id }) => id === whose)!);
  const theirs = $derived(chart.filter(({ who: all }) => all.some(({ id }) => id === whose)));
  // Picks one: the light runs along the row, slower and slower, and stays on one.
  let lit = $state(''), picking = $state(false), won = $state(''), row = $state<Section>(), timer: ReturnType<typeof setTimeout>;
  const pick = () => {
    if (picking) return;
    picking = true; won = '';
    const end = Math.floor(Math.random() * chart.length), steps = chart.length + end;
    const go = (step: number) => {
      const place = step % chart.length;
      lit = chart[place]!.id;
      row?.show(place);
      if (step === steps) { picking = false; won = lit; return; }
      timer = setTimeout(() => go(step + 1), 90 + 260 * (step / steps) ** 3);
    };
    go(0);
  };
  onDestroy(() => clearTimeout(timer));
  // What they share.
  const shared = ['At sea', 'Slow', 'One night', 'Lonely places'];
  let trait = $state('At sea');
  const like = $derived(reason ? chart[(reason.place * 2) % 3]! : chart[0]!);
  const match = $derived(at('match')?.match ?? 92);
  const ferry = chart[0]!, sun = chart[5]!;

  // Where you left off: the row and the line under it go along with each other.
  let shelf = $state<Section>(), seen = $state(next);
  const show = (to: number) => shelf?.show(Math.max(0, Math.min(episodes.length - 1, Math.round(to))), true);
  const episode = (to: number) => { const place = Math.max(0, Math.min(episodes.length - 1, Math.round(to))), one = episodes[place]!; return { id: one.id, name: one.name, line: one.line, art: one.art, at: `${place + 1} of ${episodes.length}`, rest: `${episodes.length - place - 1} left` }; };
  // A page a day: what is torn off joins the row.
  let day = $state(2);
  // This or that: the one you press stays, and another one takes the place of the other.
  let pair = $state([0, 1]), asked = $state(2);
  const choose = (side: number) => {
    if (asked > chart.length) { pair = [0, 1]; asked = 2; return; }
    if (asked < chart.length) pair = pair.with(1 - side, asked); else pair = [pair[side]!, pair[side]!];
    asked += 1;
  };
  const done = $derived(asked > chart.length);
  // An evening that is full.
  const from = 20 * 60;
  let ends = $state(from + 210), way = $state(0);
  const ways = $derived(evenings(ends - from)), evening = $derived((ways[way % Math.max(1, ways.length)] ?? []).map((one, i, all) => ({ ...one, at: from + all.slice(0, i).reduce((sum, { minutes }) => sum + minutes, 0) })));
  // A sentence someone finishes, and stars that say which row it is.
  let said = $state<Said>({ kind: 'mystery', who: 'June', under: 120 }), stars = $state(5);
  const starred = $derived(chart.filter((_, i) => !stars || (i * 3) % 5 === Math.ceil(stars) - 1 || i % 5 === Math.ceil(stars) - 1));

  /** Without badges, for a card with no room for them. */
  const bare: Corners = { 'top-left': [], 'top-right': [], 'bottom-left': [], 'bottom-right': [] };
  const numbered = (one: { place: number }): Partial<Extra> => ({ badges: numberOf(one), corners: { 'top-left': ['place'] } });
  /** Only the number, for a card that is small or half covered. */
  const only = (one: { place: number }): Partial<Extra> => ({ badges: numberOf(one), corners: { ...bare, 'top-left': ['place'] } });
</script>

{#snippet jump()}
  {#each ideas as group (group.name)}
    {#snippet all()}{#each group.all as one (one.number)}<Cell label={`${one.number}. ${one.name}`} icon={one.mine ? 'star' : undefined} onclick={() => go(one.number)} />{/each}{/snippet}
    <Cell label={group.name} value={group.line} menu={all} />
  {/each}
{/snippet}
{#snippet panel()}<Dock at="left"><Button bare icon="layers" label="Every idea" menu={jump} /></Dock>{/snippet}

{#snippet words(text: string)}<Text role="title">{text}</Text>{/snippet}

{#snippet rows(does: Does, across: Snippet)}
  <!-- The same card as everywhere, with its badges, its menu and what a press does. A row only says what it changes. -->
  {#snippet card(title: Title, extra: Partial<Extra> = {}, wide = false, large = false)}<Poster {title} {wide} {large} card={extra} owner={does.owner} saved={does.saved(title.id)} onopen={does.open} onplay={({ id }, start) => does.play(id, start)} onsave={does.keep} />{/snippet}
  <!-- What the title of the row says is not said again on every card. -->
  {#snippet posters(all: Made[], row = '', corners: Corners = {})}{#each all as one (one.id)}{@render card(one.title, { corners, onpoint: point(row, one) })}{/each}{/snippet}

  {#snippet matchSays()}<Sign as="fill" icon="heart" size="large" value={match / 100} />{@render words('For you')}<Swap what={`${match}%`} fit>{#snippet children(much)}<Text role="title" counts quiet>{much}</Text>{/snippet}</Swap>{/snippet}
  <Section title="For you" mark={markOf(16)} says={matchSays} steps>{@render posters(chart, 'match', { 'bottom-left': ['rating'] })}</Section>

  <Section title="Top 10 this week" mark={markOf(1)} steps>{#each chart as one (one.id)}<Rank place={one.place} art={one.wide}>{@render card(one.title)}</Rank>{/each}</Section>

  <!-- A title named in the title of a row is cut out of its own artwork, and opens it. -->
  {#snippet named(one: { id: string; name: string; wide?: string | null })}<Cutout text={one.name} art={one.wide ?? undefined} onclick={() => does.open(one.id)} />{/snippet}
  {#snippet likeSays()}{@render words('More like')}{@render named(ferry)}{/snippet}
  <Section title="More like Night Ferry" mark={markOf(17)} says={likeSays} steps>{@render posters(chart.slice(1))}</Section>

  <Section title="Quiet and strange" mark={markOf(7)} steps>{#each chart as one (one.id)}<Strip name={one.name} line={lasts(one.minutes)} art={one.wide!} open={slice === one.id}>{#snippet children(picture)}{@render card(one.title, { picture, shape: 'wide', corners: slice === one.id ? {} : bare, onpoint: (is) => { if (is) slice = one.id; }, onclick: () => { if (slice === one.id) does.open(one.id); else slice = one.id; } })}{/snippet}</Strip>{/each}</Section>

  {#snippet friendSays()}{@const all = at('friend')?.who ?? people}<Swap id={all.map(({ id }) => id).join()} what={all} fit>{#snippet children(some)}<Stack across gap="nest"><Heads faces={some.map(faceOf)} /><Text role="title">{some.length === people.length ? 'Friends love these' : some.length > 2 ? `${some.length} friends loved this` : some.length === 2 ? `${some[0]!.name} and ${some[1]!.name} loved this` : `${some[0]!.name} loved this`}</Text></Stack>{/snippet}</Swap>{/snippet}
  <Section title="Friends love these" mark={markOf(20)} says={friendSays} steps>{@render posters(chart.toReversed(), 'friend', { 'bottom-right': [] })}</Section>

  <Section title="One for every day" mark={markOf(30)} steps><Pad {pages} bind:at={day} onclick={({ id }) => does.open(id)} />{#each pages.slice(0, day).toReversed() as one (one.id)}{@render card(titleOf(one.id), { badges: [{ id: 'day', label: `${one.when} ${one.day}` }], corners: { 'top-left': ['day'] } })}{/each}</Section>

  <Section title="Collections" mark={markOf(8)} foot steps>{#each piles as one (one.name)}<Deck {...one} onclick={none} />{/each}</Section>

  {@render across()}

  <Section title="Carry on" mark={markOf(28)} steps>{#each begun as one (one.id)}<Strip as="length" name={one.name} line={one.left} art={one.wide!} part={one.minutes / 150} done={one.done}>{#snippet children(picture)}{@render card(one.title, { picture, shape: 'wide', corners: { 'top-left': [] } })}{/snippet}</Strip>{/each}</Section>

  <Section title="Your friends’ top 10" mark={markOf(2)} foot steps>{#each chart as one (one.id)}<Rank as="votes" faces={one.faces}>{@render card(one.title, { corners: { 'bottom-right': [] } })}</Rank>{/each}</Section>

  {#snippet roomEnd()}<Stack across gap="nest"><Sign as="clock" value={20 + room / 60} /><Text counts>{lasts(room)}</Text><Slider label="How long you have" min={80} max={170} step={5} says={lasts} bind:value={room} /></Stack>{/snippet}
  <Section title="Tonight" mark={markOf(9)} end={roomEnd} steps>{#each chart as one (one.id)}<Strip as="length" name={one.name} line={lasts(one.minutes)} art={one.wide!} part={one.minutes / 150}>{#snippet children(picture)}{@render card(one.title, { picture, shape: 'wide', aside: one.minutes > room, corners: { 'top-left': [] } })}{/snippet}</Strip>{/each}</Section>

  <Section title="How you rate" mark={markOf(36)} foot steps>{#each rated as { stars, ...one } (stars)}<Deck as="stack" {...one} onclick={none} />{/each}</Section>

  <Section title="Worth a look" mark={markOf(26)} href="#26" steps>{#each movies.toReversed() as one (one.id)}{@render card(one.title)}{/each}</Section>

  {#snippet thatEnd()}<Text quiet counts>{done ? 'That one' : `${asked - 1} of ${chart.length - 1}`}</Text>{/snippet}
  <Section title="This or that?" mark={markOf(31)} end={thatEnd}>{#each done ? pair.slice(0, 1) : pair as place, side (side)}<Swap id={chart[place]!.id} what={chart[place]!} fit>{#snippet children(one)}<Card size="large" shape="wide" name={one.name} line={lasts(one.minutes)} art={one.wide} leads={{ icon: done ? 'shuffle' : 'check', label: done ? 'Again' : 'This one' }} onclick={() => choose(side)} />{/snippet}</Swap>{/each}</Section>

  {#snippet play()}<Button bare icon="play" label="Play on" onclick={() => does.play('saltglass')} />{/snippet}
  {#snippet line()}<Tracker label="Saltglass" at={next} look={seen} length={episodes.length} chapters={parts} what={episode} onlook={(to) => { if (to !== undefined) show(to); }} onback={seen > 0 ? () => show(seen - 1) : undefined} onnext={seen < episodes.length - 1 ? () => show(seen + 1) : undefined} start={play} />{/snippet}
  <Stack>
    {#snippet showSays()}{@render named(titleOf('saltglass'))}{/snippet}
    <Section title="Saltglass" says={showSays} mark={markOf(29)} at={next} steps bind:seen bind:this={shelf}>{#each episodes as one, i (one.id)}<Titled guide kind="episode" caption owner={does.owner} title={{ id: one.id, name: one.name, wide: one.art, tall: '', line: one.line, facts: i < next ? { watched: true } : i === next ? { left: 24 } : {} }} onopen={() => does.open('saltglass')} onplay={(start) => does.play('saltglass', start)} />{/each}</Section>
    <Section title="All of Saltglass" list="whole" alone end={nothing}>{@render line()}</Section>
  </Stack>

  {#snippet sentence()}{@render words('A')}<Button label={said.kind} onclick={() => (said = reword(said, 'kind'))} /><Button label={said.who} onclick={() => (said = reword(said, 'who'))} />{@render words('loved, under')}<Button label={lasts(said.under)} onclick={() => (said = reword(said, 'under'))} />{/snippet}
  <Section title={`A ${said.kind} ${said.who} loved, under ${lasts(said.under)}`} mark={markOf(38)} says={sentence} shown={fits(said).map(({ id }) => id).join()} steps>{#snippet children()}{@render posters(fits(said))}{/snippet}</Section>

  <Section title="New this week" mark={markOf(14)} size="large" high={2} steps>{#each [...shows, ...movies].slice(0, 15) as one, i (one.id)}{#if i % 5 === 0}<Rank as="step" spans>{@render card(one.title, {}, false, true)}</Rank>{:else}{@render card(one.title, { corners: { 'bottom-right': [] } })}{/if}{/each}</Section>

  <Section title="Played a lot lately" mark={markOf(12)} foot steps>{#each records as { id, ...one } (id)}<Deck as="record" {...one} onclick={() => does.open(id)} />{/each}</Section>

  <Section title="Top 10 movies" mark={markOf(3)} size="large" high={4} steps>
    <Rank as="step" spans>{@render card(movies[0]!.title, { ...numbered(movies[0]!), line: 'Number one, three weeks in a row' }, false, true)}</Rank>
    {#each movies.slice(1) as one (one.id)}<Rank as="line" place={one.place}>{@render card(one.title, { place: 'side', line: lasts(chart[one.place - 1]!.minutes), badges: movedOf(one), corners: { ...bare, 'top-left': ['moved'] } })}</Rank>{/each}
  </Section>

  {#snippet pickEnd()}<Button icon="shuffle" label={picking ? 'Picking' : won ? 'Again' : 'Pick for me'} busy={picking} onclick={pick} />{/snippet}
  <Section title="Can’t choose?" mark={markOf(10)} end={pickEnd} steps bind:this={row}>{#each chart as one (one.id)}{@render card(one.title, { as: lit === one.id ? 'near' : undefined, aside: !!lit && lit !== one.id })}{/each}</Section>

  <Section title="Don’t miss" mark={markOf(27)} size="large" steps>{#each movies as one (one.id)}{@render card(one.title)}{/each}</Section>

  {#snippet artSays()}<Swap id={(at('art') ?? chart[2]!).id} what={at('art') ?? chart[2]!} fit>{#snippet children(one)}<Cutout text="Pink skies" art={one.wide} href="#22" />{/snippet}</Swap>{/snippet}
  <Section title="Pink skies" mark={markOf(22)} says={artSays} steps>{@render posters(chart, 'art')}</Section>

  <Section title="Coming up" mark={markOf(13)} steps>{#each days as one (one.id)}<Rank place={one.day} label={one.when} art={one.art}>{@render card(one.title, { corners: { 'top-left': [], 'bottom-left': [] } })}</Rank>{/each}</Section>

  <Section title="People you keep watching" mark={markOf(37)} foot steps>{#each cast as one (one.name)}<Deck as="person" {...one} onclick={none} />{/each}</Section>

  {#snippet seedSays()}{@render words('Because you liked')}<Swap id={like.id} what={like} fit>{#snippet children(one)}{@render named(one)}{/snippet}</Swap>{/snippet}
  <Section title="Because of what you liked" mark={markOf(18)} says={seedSays} steps>{@render posters(chart.slice(3), 'seed')}</Section>

  <Section title="Top 10 shows" mark={markOf(5)} foot size="large" steps>{#each shows as one (one.id)}<Rank as="step" size={1 - 0.055 * (one.place - 1)}>{@render card(one.title, numbered(one))}</Rank>{/each}</Section>

  <Section title="Nearly there" mark={markOf(35)} foot steps>{#each lefts as one (one.name)}<Deck as="stack" {...one} onclick={none} />{/each}</Section>

  {#snippet meetSays()}{@render named(ferry)}<Text role="title" quiet>meets</Text>{@render named(sun)}{/snippet}
  <Section title="Night Ferry meets Low Sun" mark={markOf(19)} says={meetSays} steps>{@render posters(chart.filter((one) => one !== ferry && one !== sun).toReversed())}</Section>

  {#snippet eveningEnd()}<Stack across gap="nest"><Sign as="clock" value={ends / 60} /><Text counts>Until {clock(ends)}</Text><Slider label="When the evening ends" min={from + 120} max={from + 300} step={10} says={clock} bind:value={ends} /><Button bare icon="shuffle" label="Another evening" onclick={() => (way += 1)} /></Stack>{/snippet}
  <Section title="A full evening" mark={markOf(32)} end={eveningEnd} shown={evening.map(({ id }) => id).join()} steps>{#snippet children()}{#each evening as one, i (i)}<Strip as="length" name={one.name} line={`${clock(one.at)} to ${clock(one.at + one.minutes)}`} art={one.art} part={one.minutes / 120}>{#snippet children(picture)}{@render card(titleOf(one.id), { name: one.name, picture, shape: 'wide', corners: bare })}{/snippet}</Strip>{/each}{/snippet}</Section>

  <Section title="Two for tonight" mark={markOf(11)} foot steps>{#each pairs as one (one.name)}<Deck as="pair" {...one} onclick={none} />{/each}</Section>

  {#snippet whoSays()}<Swap id={whose} what={who} fit>{#snippet children(one)}<Stack across gap="nest"><Heads faces={[faceOf(one)]} />{@render words(`${one.name} loves`)}</Stack>{/snippet}</Swap>{/snippet}
  {#snippet whoEnd()}<Stack across gap="nest">{#each people.filter(({ id }) => id !== whose) as one (one.id)}<Avatar name={one.name} art={one.face} label={`What ${one.name} loves`} onclick={() => (whose = one.id)} />{/each}</Stack>{/snippet}
  <Section title={`${who.name} loves`} mark={markOf(15)} says={whoSays} end={whoEnd} shown={whose} steps>{#snippet children()}{@render posters(theirs, '', { 'bottom-right': [] })}{/snippet}</Section>

  <Section title="Most played this month" mark={markOf(4)} foot size="large" steps>{#each chart as one (one.id)}<Strip as="bar" name={one.name} art={one.tall} part={one.plays / ferry.plays} count={String(one.plays)}>{#snippet children(picture)}{@render card(one.title, { picture, corners: bare })}{/snippet}</Strip>{/each}</Section>

  <Section title="From warm to cold" mark={markOf(33)} steps>{#each colours as one (one.id)}<Strip name={one.name} art={one.wide!} open={hue === one.id}>{#snippet children(picture)}{@render card(one.title, { picture, shape: 'wide', corners: hue === one.id ? {} : bare, onpoint: (is) => { if (is) hue = one.id; }, onclick: () => { if (hue === one.id) does.open(one.id); else hue = one.id; } })}{/snippet}</Strip>{/each}</Section>

  {#snippet traitEnd()}<Segmented label="What they share" options={shared.map((one) => ({ value: one, label: one }))} bind:value={trait} />{/snippet}
  <Section title="Like Night Ferry" mark={markOf(21)} says={likeSays} end={traitEnd} steps>{#each chart.slice(1) as one (one.id)}{@render card(one.title, { aside: !one.has.includes(trait) })}{/each}</Section>

  <Section title="You and June" mark={markOf(40)} size="large" high={2} steps>
    {#each chart as one, i (i)}{@const theirs = twins[i]!}
      {#if i === 0}<Avatar name={people[0]!.name} art={people[0]!.face} /><Avatar name={people[3]!.name} art={people[3]!.face} />{/if}
      {@render card(one.title, { ...only(one), same: one.id })}{@render card(theirs.title, { ...only(theirs), same: theirs.id })}
    {/each}
  </Section>

  <Section title="Through the years" mark={markOf(34)} steps>{#each decades as { name, art, all } (name)}{#each all as one, i (one.id)}{#if i === 0}<Rank place={name} {art}>{@render card(one)}</Rank>{:else}{@render card(one)}{/if}{/each}{/each}</Section>

  {#snippet clockSays()}<Sign as="clock" value={23} size="large" />{@render words('Over by 23:00')}{/snippet}
  <Section title="Over by 23:00" mark={markOf(23)} says={clockSays} steps>{@render posters(chart.filter(({ minutes }) => minutes < 110))}</Section>

  {#snippet starsSay()}{@render words('You gave these')}<Rating label="Which rating" bind:value={stars} />{/snippet}
  <Section title={`You gave these ${stars} stars`} mark={markOf(39)} says={starsSay} shown={String(Math.ceil(stars))} steps>{#snippet children()}{@render posters(starred, '', { 'top-left': [], 'bottom-left': [] })}{/snippet}</Section>

  <Section title="Top 10 in your library" mark={markOf(6)} steps>{#each chart as one (one.id)}<Rank as="tuck">{@render card(one.title, only(one))}</Rank>{/each}</Section>
{/snippet}
{#snippet nothing()}{/snippet}

<svelte:window onhashchange={linked} />
<ForYou {rows} {panel} />
