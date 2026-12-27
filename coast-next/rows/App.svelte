<!-- New kinds of rows: ranked ones, other ones, titles that say why a row is there, and today's rows next to a better one. They are numbered through, the newest last. -->
<script lang="ts">
  import { onDestroy, type Snippet } from 'svelte';
  import { Avatar, Button, Card, Cutout, Deck, Dock, Frame, Heads, Media, Pad, Page, Rank, Rating, Section, Segmented, Sign, Slider, Stack, Strip, Swap, Text, Tracker, type CardBadge } from '../../coastal';
  import { begun, cast, chart, clock, colours, days, decades, episodes, evenings, faceOf, fits, lasts, lefts, movedOf, next, numberOf, pages, pairs, parts, people, piles, rated, records, reword, twins, views, type Made, type Said, type View } from './rows';
  const viewOf = () => views.find(({ value }) => value === location.hash.slice(1))?.value ?? 'new';
  let view = $state<View>(viewOf()), page = $state<Page>();
  /** The one pointed at, for the titles that go along. Every row lets the rest step back by itself. */
  let over = $state<Made>(), where = $state('');
  const turn = (to: View) => { view = to; over = undefined; page?.top(); history.replaceState(null, '', `#${to}`); };
  const point = (row: string, one: Made) => (is: boolean) => { if (is) { over = one; where = row; } else if (over === one && where === row) over = undefined; };
  const at = (row: string) => (where === row ? over : undefined);
  const none = () => {};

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
  const like = $derived(at('seed') ? chart[(at('seed')!.place * 2) % 3]! : chart[0]!);
  const match = $derived(at('match')?.match ?? 92);
  const ferry = chart[0]!, sun = chart[5]!;
  const forYou = (): CardBadge[] => [{ id: 'match', icon: 'sparkle', label: 'For you' }];
  const faces = (one: Made): CardBadge[] => [{ id: 'friends', label: one.who.map(({ name }) => name).join(' and '), faces: one.faces }];

  // Where you left off: the row and the line under it go along with each other.
  let shelf = $state<Section>(), seen = $state(next);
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
</script>

<svelte:window onhashchange={() => { view = viewOf(); }} />

<!-- What stands over each idea: its number and name, what it is and what it takes. -->
{#snippet idea(name: string, line: string, mine: boolean, rows: Snippet)}
  {#snippet end()}<Stack gap="tight"><Stack across gap="nest"><Text>{name}</Text>{#if mine}<Button size="small" material="fill" icon="star" label="My pick" />{/if}</Stack><Text as="p" role="read" quiet long>{line}</Text></Stack>{/snippet}
  <Stack><Section title={name} list="whole" alone {end}>{''}</Section>{@render rows()}</Stack>
{/snippet}

<!-- The one poster every row has: its name in its foot, what it takes under that, and a badge only for what is not true of the whole row. -->
{#snippet poster(one: Made, row = '', badges: CardBadge[] = [])}<Card name={one.name} line={lasts(one.minutes)} art={one.tall} caption="inside" {badges} corners={{ 'top-left': badges.map(({ id }) => id) }} onpoint={point(row, one)} onclick={none} />{/snippet}
{#snippet wide(one: Made, line: string, badges: CardBadge[] = [])}<Card shape="wide" name={one.name} {line} art={one.wide} caption="inside" {badges} corners={{ 'top-left': badges.map(({ id }) => id) }} onclick={none} />{/snippet}
{#snippet posters(all: Made[], row = '')}{#each all as one (one.id)}{@render poster(one, row)}{/each}{/snippet}

<!-- Ranked -->
{#snippet windows()}<Section title="Top 10 this week" steps>{#each chart as one (one.id)}<Rank place={one.place} art={one.wide}>{@render poster(one)}</Rank>{/each}</Section>{/snippet}
{#snippet votes()}<Section title="Your friends’ top 10" foot steps>{#each chart as one (one.id)}<Rank as="votes" faces={one.faces}>{@render poster(one)}</Rank>{/each}</Section>{/snippet}
{#snippet runner()}<Section title="Top 10 films" high={4} steps>
  <Rank as="step" spans>{@render wide(ferry, 'Three weeks in a row', numberOf(ferry))}</Rank>
  {#each chart.slice(1) as one (one.id)}<Rank as="line" place={one.place}><Card place="side" name={one.name} line={lasts(one.minutes)} art={one.tall} badges={movedOf(one)} corners={{ 'top-left': ['moved'] }} onclick={none} /></Rank>{/each}
</Section>{/snippet}
{#snippet skyline()}<Section title="Most played this month" foot size="large" steps>{#each chart as one (one.id)}<Strip as="bar" name={one.name} line={`Number ${one.place}`} art={one.tall} part={one.plays / ferry.plays} count={String(one.plays)} onclick={none} />{/each}</Section>{/snippet}
{#snippet steps()}<Section title="Top 10 series" foot size="large" steps>{#each chart as one (one.id)}<Rank as="step" size={1 - 0.055 * (one.place - 1)}>{@render poster(one, '', numberOf(one))}</Rank>{/each}</Section>{/snippet}
{#snippet fan()}<Section title="Top 10 in your library" steps>{#each chart as one (one.id)}<Rank as="tuck">{@render poster(one, '', numberOf(one))}</Rank>{/each}</Section>{/snippet}
{#snippet ranked()}
  {@render idea('1. Window numbers', 'The number is cut out of the title’s own artwork. Fits every top 10.', true, windows)}
  {@render idea('2. Votes', 'Whoever watched it stands on top, so the row is its own chart.', true, votes)}
  {@render idea('3. Front runner', 'Number one gets the room, the rest is a list you can read. Up and down needs last week’s order, which Coast doesn’t keep yet.', false, runner)}
  {@render idea('4. Skyline', 'As high as it was played. The one you point at opens to a poster, as in Slices.', false, skyline)}
  {@render idea('5. Steps', 'Every card is a little smaller than the one before. The quietest one.', false, steps)}
  {@render idea('6. Fan', 'They overlap like cards in a hand, and the one you point at gets its room.', false, fan)}
{/snippet}

<!-- Rows -->
{#snippet roomEnd()}<Stack across gap="nest"><Sign as="clock" value={20 + room / 60} /><Text counts>{lasts(room)}</Text><Slider label="How long you have" min={80} max={170} step={5} says={lasts} bind:value={room} /></Stack>{/snippet}
{#snippet pickEnd()}<Button icon="shuffle" label={picking ? 'Picking' : won ? 'Again' : 'Pick for me'} busy={picking} onclick={pick} />{/snippet}
{#snippet whoEnd()}<Stack across gap="nest">{#each people as one (one.id)}<Avatar name={one.name} art={one.face} label={`What ${one.name} loves`} onclick={() => (whose = one.id)} />{/each}</Stack>{/snippet}
{#snippet whoSays()}<Swap what={`${who.name} loves`} fit>{#snippet children(words)}<Text role="title">{words}</Text>{/snippet}</Swap>{/snippet}
{#snippet slices()}<Section title="Quiet and strange" steps>{#each chart as one (one.id)}<Strip name={one.name} line={lasts(one.minutes)} art={one.wide!} open={slice === one.id} onpoint={(is) => { if (is) slice = one.id; }} onclick={() => (slice = one.id)} />{/each}</Section>{/snippet}
{#snippet decks()}<Section title="Collections" foot steps>{#each piles as one (one.name)}<Deck {...one} onclick={none} />{/each}</Section>{/snippet}
{#snippet lengths()}<Section title="Tonight" end={roomEnd} steps>{#each chart as one (one.id)}<Strip as="length" name={one.name} line={lasts(one.minutes)} art={one.wide!} part={one.minutes / 150} aside={one.minutes > room} onclick={none} />{/each}</Section>{/snippet}
{#snippet picks()}<Section title="Can’t choose?" end={pickEnd} steps bind:this={row}>{#each chart as one (one.id)}<Card name={one.name} line={won === one.id ? 'This one' : lasts(one.minutes)} art={one.tall} caption="inside" as={lit === one.id ? 'near' : undefined} aside={!!lit && lit !== one.id} onclick={none} />{/each}</Section>{/snippet}
{#snippet doubles()}<Section title="Two for tonight" foot steps>{#each pairs as one (one.name)}<Deck as="pair" {...one} onclick={none} />{/each}</Section>{/snippet}
{#snippet sleeves()}<Section title="Played a lot lately" foot steps>{#each records as { id, ...one } (id)}<Deck as="record" {...one} onclick={none} />{/each}</Section>{/snippet}
{#snippet dates()}<Section title="Coming up" steps>{#each days as one (one.id)}<Rank place={one.day} label={one.when} art={one.wide}><Card name={one.name} art={one.tall} caption="inside" onclick={none} /></Rank>{/each}</Section>{/snippet}
{#snippet bricks()}<Section title="New this week" high={2} steps>{#each chart as one, i (one.id)}{#if i % 5 === 0}<Rank as="step" spans>{@render poster(one)}</Rank>{:else}{@render wide(one, lasts(one.minutes))}{/if}{/each}</Section>{/snippet}
{#snippet someone()}<Section title={`${who.name} loves`} says={whoSays} end={whoEnd} shown={whose} steps>{#snippet children()}{@render posters(theirs)}{/snippet}</Section>{/snippet}
{#snippet others()}
  {@render idea('7. Slices', 'Everything in one look, and the one you point at opens.', true, slices)}
  {@render idea('8. Decks', 'A collection is a pile, and it opens like a hand of cards.', true, decks)}
  {@render idea('9. As long as you have', 'As wide as it is long. Drag to how much time you have, and what doesn’t fit steps back.', true, lengths)}
  {@render idea('10. Pick for me', 'The light runs along the row and stops at one. It can go on any row.', false, picks)}
  {@render idea('11. Double bill', 'Two films in one frame, with how long the evening gets.', false, doubles)}
  {@render idea('12. Records', 'The record rolls out of its sleeve when you point at it.', false, sleeves)}
  {@render idea('13. Days', 'The window numbers again, now as the date something comes out.', false, dates)}
  {@render idea('14. Bricks', 'One tall, then wide ones two high. Breaks up a page of posters and holds more.', false, bricks)}
  {@render idea('15. Someone’s row', 'Press a face and the row becomes theirs. One row in place of one for every friend.', false, someone)}
{/snippet}

<!-- Titles. A cover in one is as high as a control, what follows the card you point at comes into focus, and what you choose with stands after the title. -->
{#snippet words(text: string)}<Text role="title">{text}</Text>{/snippet}
{#snippet cover(one: Made)}<Media name={one.name} art={one.tall} size="control" />{/snippet}
{#snippet matchSays()}<Sign as="fill" icon="heart" size="large" value={match / 100} />{@render words('For you')}<Swap what={`${match}%`} fit>{#snippet children(much)}<Text role="title" counts quiet>{much}</Text>{/snippet}</Swap>{/snippet}
{#snippet likeSays()}{@render words('More like')}{@render cover(ferry)}{@render words(ferry.name)}{/snippet}
{#snippet seedSays()}{@render words('Because you liked')}<Swap id={like.id} what={like} fit>{#snippet children(one)}<Stack across gap="nest">{@render cover(one)}{@render words(one.name)}</Stack>{/snippet}</Swap>{/snippet}
{#snippet meetSays()}{@render cover(ferry)}{@render words(ferry.name)}<Text role="title" quiet>meets</Text>{@render cover(sun)}{@render words(sun.name)}{/snippet}
{#snippet friendSays()}{@const all = at('friend')?.who ?? people}<Swap id={all.map(({ id }) => id).join()} what={all} fit>{#snippet children(some)}<Stack across gap="nest"><Heads faces={some.map(faceOf)} /><Text role="title">{some.length === people.length ? 'Friends love these' : some.length > 2 ? `${some.length} friends loved this` : some.length === 2 ? `${some[0]!.name} and ${some[1]!.name} loved this` : `${some[0]!.name} loved this`}</Text></Stack>{/snippet}</Swap>{/snippet}
{#snippet traitEnd()}<Segmented label="What they share" options={shared.map((one) => ({ value: one, label: one }))} bind:value={trait} />{/snippet}
{#snippet artSays()}<Swap id={(at('art') ?? chart[2]!).id} what={at('art') ?? chart[2]!} fit>{#snippet children(one)}<Cutout text="Pink skies" art={one.wide} />{/snippet}</Swap>{/snippet}
{#snippet clockSays()}<Sign as="clock" value={23} size="large" />{@render words('Over by 23:00')}{/snippet}
{#snippet forYouRow()}<Section title="For you" says={matchSays} steps>{@render posters(chart, 'match')}</Section>{/snippet}
{#snippet likeRow()}<Section title="More like Night Ferry" says={likeSays} steps>{@render posters(chart.slice(1))}</Section>{/snippet}
{#snippet seedRow()}<Section title="Because of what you liked" says={seedSays} steps>{@render posters(chart.slice(3), 'seed')}</Section>{/snippet}
{#snippet meetRow()}<Section title="Night Ferry meets Low Sun" says={meetSays} steps>{@render posters(chart.slice(1).toReversed())}</Section>{/snippet}
{#snippet friendRow()}<Section title="Friends love these" says={friendSays} steps>{@render posters(chart, 'friend')}</Section>{/snippet}
{#snippet traitRow()}<Section title="Like Night Ferry" says={likeSays} end={traitEnd} steps>{#each chart.slice(1) as one (one.id)}<Card name={one.name} line={one.has.join(', ')} art={one.tall} caption="inside" aside={!one.has.includes(trait)} onclick={none} />{/each}</Section>{/snippet}
{#snippet artRow()}<Section title="Pink skies" says={artSays} steps>{@render posters(chart, 'art')}</Section>{/snippet}
{#snippet clockRow()}<Section title="Over by 23:00" says={clockSays} steps>{@render posters(chart.filter(({ minutes }) => minutes < 110))}</Section>{/snippet}
{#snippet titled()}
  {@render idea('16. Your match', 'The heart is as full as the match, and follows the card you point at. On a phone it stays at the row’s own number.', true, forYouRow)}
  {@render idea('17. The cover in the title', 'What it is like, as a picture you know. Pressing it would open that title.', true, likeRow)}
  {@render idea('18. The reason follows you', 'One row for all that you liked. The title tells which one it was for the card you point at.', false, seedRow)}
  {@render idea('19. This meets that', 'For what is between two things you love.', false, meetRow)}
  {@render idea('20. Who loves it', 'Everyone at first, then only those who loved the one you point at.', true, friendRow)}
  {@render idea('21. What they share', 'Choose a reason, and what has it stays lit. Needs mood words Coast doesn’t have yet.', false, traitRow)}
  {@render idea('22. Words out of the picture', 'A genre or a mood in the artwork of what is in it, and now of the one you point at. One on a page, not more.', false, artRow)}
  {@render idea('23. A clock', 'What still fits before bed. The hands are real.', false, clockRow)}
{/snippet}

<!-- Today's -->
{#snippet was()}<Text quiet>Today</Text>{/snippet}
{#snippet now()}<Text quiet>Refined</Text>{/snippet}
{#snippet old(all: Made[], badges?: (one: Made) => CardBadge[])}{#each all as one (one.id)}<Card name={one.name} art={one.tall} badges={badges?.(one)} corners={{ 'bottom-left': ['match'], 'bottom-right': ['friends'] }} onclick={none} />{/each}{/snippet}
{#snippet once()}<Section title="New to you" end={was}>{@render old(chart, forYou)}</Section><Section title="For you" says={matchSays} end={now} steps>{@render posters(chart, 'match')}</Section>{/snippet}
{#snippet facesIn()}<Section title="With friends" end={was}>{@render old(chart, faces)}</Section><Section title="With friends" says={friendSays} end={now} steps>{@render posters(chart, 'friend')}</Section>{/snippet}
{#snippet along()}<Section title="Worth a look" end={was}>{@render old(chart.toReversed())}</Section><Section title="Worth a look" href="#today" end={now} steps>{@render posters(chart.toReversed())}</Section>{/snippet}
{#snippet larger()}<Section title="New to you" end={was}>{@render old(chart)}</Section><Section title="New to you" size="large" end={now} steps>{@render posters(chart)}</Section>{/snippet}
{#snippet today()}
  {@render idea('24. Say why once', 'Today every card repeats “For you”. The title can say it for all of them.', true, once)}
  {@render idea('25. Faces in the title', 'The same for friends. The faces go where the words are, and the covers stay clean.', true, facesIn)}
  {@render idea('26. A way along', 'With a mouse there is no way to see the end of a row. Arrows go on by what is in view, and the title opens the whole of it. Every row on this page has them now.', true, along)}
  {@render idea('27. One row is larger', 'Every poster row is as high as the next, so nothing says what matters. One large row a page does.', false, larger)}
{/snippet}

<!-- New -->
{#snippet nothing()}{/snippet}
{#snippet half()}<Section title="Carry on" steps>{#each begun as one (one.id)}<Strip as="length" name={one.name} line={one.left} art={one.wide!} part={one.minutes / 150} done={one.done} onclick={none} />{/each}</Section>{/snippet}
{#snippet leftOff()}
  {#snippet line()}<Tracker label="Saltglass" at={next} look={seen} length={episodes.length} chapters={parts} note={`${episodes.length - next} left`} says={(to) => episodes[Math.min(episodes.length - 1, Math.round(to))]!.line} glimpse={(to) => { const one = episodes[Math.min(episodes.length - 1, Math.round(to))]!; return { art: one.art, name: one.name, line: one.line }; }} onlook={(to) => { if (to !== undefined) shelf?.show(Math.min(episodes.length - 1, Math.round(to)), true); }} />{/snippet}
  <Section title="Saltglass" at={next} steps bind:seen bind:this={shelf}>{#each episodes as one (one.id)}<Card shape="wide" name={one.name} line={one.line} art={one.art} caption="inside" onclick={none} />{/each}</Section>
  <Section title="All of Saltglass" list="whole" alone end={nothing}>{@render line()}</Section>
{/snippet}
{#snippet padRow()}<Section title="One for every day" steps><Pad {pages} bind:at={day} onclick={none} />{#each pages.slice(0, day).toReversed() as one (one.id)}<Card name={one.name} art={one.art} caption="inside" badges={[{ id: 'day', label: `${one.when} ${one.day}` }]} corners={{ 'top-left': ['day'] }} onclick={none} />{/each}</Section>{/snippet}
{#snippet thatEnd()}<Text quiet counts>{done ? 'That one' : `${asked - 1} of ${chart.length - 1}`}</Text>{/snippet}
{#snippet thisOrThat()}<Section title="This or that?" end={thatEnd}>{#each done ? pair.slice(0, 1) : pair as place, side (side)}<Swap id={chart[place]!.id} what={chart[place]!} fit>{#snippet children(one)}<Card size="large" shape="wide" name={one.name} line={lasts(one.minutes)} art={one.wide} onclick={() => choose(side)} />{/snippet}</Swap>{/each}</Section>{/snippet}
{#snippet eveningEnd()}<Stack across gap="nest"><Sign as="clock" value={ends / 60} /><Text counts>Until {clock(ends)}</Text><Slider label="When the evening ends" min={from + 120} max={from + 300} step={10} says={clock} bind:value={ends} /><Button bare icon="shuffle" label="Another evening" onclick={() => (way += 1)} /></Stack>{/snippet}
{#snippet full()}<Section title="A full evening" end={eveningEnd} shown={evening.map(({ id }) => id).join()} steps>{#snippet children()}{#each evening as one, i (i)}<Strip as="length" name={one.name} line={`${clock(one.at)} to ${clock(one.at + one.minutes)}`} art={one.art} part={one.minutes / 120} onclick={none} />{/each}{/snippet}</Section>{/snippet}
{#snippet byColour()}<Section title="From warm to cold" steps>{#each colours as one (one.id)}<Strip name={one.name} art={one.wide!} open={hue === one.id} onpoint={(is) => { if (is) hue = one.id; }} onclick={() => (hue = one.id)} />{/each}</Section>{/snippet}
{#snippet years()}<Section title="Through the years" steps>{#each decades as { name, art, all } (name)}{#each all as one, i (one.id)}{#if i === 0}<Rank place={name} {art}><Card name={one.name} art={one.tall} caption="inside" onclick={none} /></Rank>{:else}<Card name={one.name} art={one.tall} caption="inside" onclick={none} />{/if}{/each}{/each}</Section>{/snippet}
{#snippet left()}<Section title="Nearly there" foot steps>{#each lefts as one (one.name)}<Deck as="stack" {...one} onclick={none} />{/each}</Section>{/snippet}
{#snippet ratings()}<Section title="How you rate" foot steps>{#each rated as { stars, ...one } (stars)}<Deck as="stack" {...one} onclick={none} />{/each}</Section>{/snippet}
{#snippet castRow()}<Section title="People you keep watching" foot steps>{#each cast as one (one.name)}<Deck as="person" {...one} onclick={none} />{/each}</Section>{/snippet}
{#snippet sentence()}{@render words('A')}<Button label={said.kind} onclick={() => (said = reword(said, 'kind'))} /><Button label={said.who} onclick={() => (said = reword(said, 'who'))} />{@render words('loved, under')}<Button label={lasts(said.under)} onclick={() => (said = reword(said, 'under'))} />{/snippet}
{#snippet sentenceRow()}<Section title={`A ${said.kind} ${said.who} loved, under ${lasts(said.under)}`} says={sentence} shown={fits(said).map(({ id }) => id).join()} steps>{#snippet children()}{@render posters(fits(said))}{/snippet}</Section>{/snippet}
{#snippet starsSay()}{@render words('You gave these')}<Rating label="Which rating" bind:value={stars} />{/snippet}
{#snippet starRow()}<Section title={`You gave these ${stars} stars`} says={starsSay} shown={String(Math.ceil(stars))} steps>{#snippet children()}{@render posters(starred)}{/snippet}</Section>{/snippet}
{#snippet twinRow()}<Section title="You and June" high={2} steps>
  {#each chart as one, i (i)}{@const theirs = twins[i]!}
    {#if i === 0}<Avatar name={people[0]!.name} art={people[0]!.face} /><Avatar name={people[3]!.name} art={people[3]!.face} />{/if}
    <Card same={one.id} shape="wide" name={one.name} art={one.wide} caption="inside" badges={numberOf(one)} corners={{ 'top-left': ['place'] }} onclick={none} />
    <Card same={theirs.id} shape="wide" name={theirs.name} art={theirs.wide} caption="inside" badges={numberOf(theirs)} corners={{ 'top-left': ['place'] }} onclick={none} />
  {/each}
</Section>{/snippet}
{#snippet fresh()}
  {@render idea('28. Half seen', 'Each one is as wide as it is long, and lit as far as you got. What is dark is what is left, in real size.', true, half)}
  {@render idea('29. Where you left off', 'A series opens at your episode, with the progress tracker from the universe pages under it. Drag the line and the row goes along.', true, leftOff)}
  {@render idea('30. A page a day', 'One pick for each day on a tear-off pad. Tear it off with the arrow, and it joins the row.', true, padRow)}
  {@render idea('31. This or that', 'Two at a time. The one you press stays and meets the next, until one is left.', true, thisOrThat)}
  {@render idea('32. A full evening', 'Say when it ends, and it is filled with what fits, episodes first. The arrows shuffle to another evening.', false, full)}
  {@render idea('33. By colour', 'Slices from warm to cold. Coast would have to work out the colour of each picture once.', false, byColour)}
  {@render idea('34. Through the years', 'The window numbers as decades, for a director, a genre or your whole library.', false, years)}
  {@render idea('35. What is left', 'The pile is as thick as there are episodes to go. A thin one is nearly done.', false, left)}
  {@render idea('36. How you rate', 'Your piles of covers from the charts, as a row. Press one to open it.', true, ratings)}
  {@render idea('37. People you keep watching', 'A face with what they are in behind it. Pointed at, the films lean out.', false, castRow)}
  {@render idea('38. Finish the sentence', 'The title is the filter. Press a word and it says the next thing that still leaves something.', true, sentenceRow)}
  {@render idea('39. Your stars', 'Press the stars in the title, and the row is what you gave that many.', false, starRow)}
  {@render idea('40. You and a friend', 'Your ten over theirs. Point at one, and it stays lit in both.', false, twinRow)}
{/snippet}

{#snippet content()}<Page bind:this={page}>{#if view === 'new'}{@render fresh()}{:else if view === 'ranked'}{@render ranked()}{:else if view === 'rows'}{@render others()}{:else if view === 'titles'}{@render titled()}{:else}{@render today()}{/if}</Page>{/snippet}
{#snippet bar()}<Dock at="top">{#snippet start()}<Segmented label="What to see" options={[...views]} bind:value={() => view, turn} />{/snippet}</Dock>{/snippet}

<Frame {content} {bar} />
