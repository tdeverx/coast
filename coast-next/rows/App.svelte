<!-- For You with every idea for a row that is not approved yet on it, among the rows it has today, as if all of them were in. Each has its number after its title, and the button at the foot of the left side goes to any of them. -->
<script lang="ts">
  import { onDestroy, onMount, type ComponentProps, type Snippet } from 'svelte';
  import { Avatar, Button, Card, Cell, Cutout, Deck, Dock, Film, Heads, Icon, Pad, Prize, Rank, Section, Segmented, Sign, Slate, Slider, Spine, Stack, Strip, Swap, Text, Veil, Voice, Way, World, type Corners } from '../../coastal';
  import ForYou, { type Does } from '../for-you/ForYou.svelte';
  import { review } from '../for-you/review/state.svelte';
  import Poster from '../title/Poster.svelte';
  import Scene from '../places/Scene.svelte';
  import { cards, days, everyone, hearts, homes, kept, leaves, less, loved, mentions, nights, reviews, saltglass, seats, standing, stills, stops, weeks } from './said';
  import Links from '../places/Links.svelte';
  import Mentions from '../places/Mentions.svelte';
  import Post from '../places/Post.svelte';
  import Quote from '../places/Quote.svelte';
  import Runs from '../places/Runs.svelte';
  import Spread from '../places/Spread.svelte';
  import Standing from '../places/Standing.svelte';
  import Subtitles from '../places/Subtitles.svelte';
  import Versus from '../places/Versus.svelte';
  import { begun, books, cast, chain, chart, dates, decorated, directors, clock, colours, evenings, faceOf, felt, fits, forked, forks, heardOf, ideas, lasts, letters, lefts, markOf, meets, movies, networks, numberOf, night, pages, pairs, palette, people, placed, places, quotes, rated, reel, riddles, should, stages, reword, rowOf, shows, songs, splits, tale, titleOf, twice, twins, votes, worlds, type Made, type Said, type Title } from './rows';

  review.rate = false;
  type Extra = ComponentProps<typeof Card>;
  /** The one pointed at, for the titles that go along. Every row lets the rest step back by itself. */
  let over = $state.raw<Made>(), where = $state('');
  const point = (row: string, one: Made) => (is: boolean) => { if (is) { over = one; where = row; } else if (over === one && where === row) over = undefined; };
  const at = (row: string) => (where === row ? over : undefined);
  const none = () => {};
  const go = (number: number) => document.getElementById(rowOf(number))?.scrollIntoView();
  const linked = () => { const number = Number(location.hash.slice(1)); if (number) go(number); };
  onMount(() => { const timer = setTimeout(linked, 300); return () => clearTimeout(timer); }); // by hand: once every row has its height

  // As long as it takes: what does not fit steps back.
  let room = $state(120), slice = $state(places[3]!.id), seen = $state(places.slice(0, 3).map(({ id }) => id)), hue = $state(colours[3]!.id);
  let quote = $state(''), stop = $state(10);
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
  const match = $derived(at('match')?.match ?? 92);
  const ferry = chart[0]!;

  // A page a day: what is torn off joins the row.
  let day = $state(2), today = $state(2);
  const away = () => { if (today + 3 >= pages.length) day = today = 1; today = Math.max(today, day) + 3; };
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
  // A sentence someone finishes.
  let said = $state<Said>({ kind: 'mystery', who: 'June', under: 120 });

  // The newest: one of a shelf is out, what was opened stays open, and all of a row turn over together.
  let book = $state(books[3]!.id), read = $state('movie'), opened = $state<string[]>([]), split = $state(false), heard = $state('');
  const reveal = (id: string, then: () => void) => { if (opened.includes(id)) then(); else opened = [...opened, id]; };

  // The latest: one world in two orders, one channel after another, and a vote.
  let order = $state('out'), channel = $state(0), snow = $state(false), voted = $state('');
  let tuning: ReturnType<typeof setTimeout>;
  const tune = (way: number) => { clearTimeout(tuning); snow = true; tuning = setTimeout(() => { channel = (channel + way + networks.length) % networks.length; tuning = setTimeout(() => { snow = false; }, 260); }, 160); }; // by hand: as long as a television takes
  onDestroy(() => clearTimeout(tuning));
  let year = $state('2026');
  // When it is over: starting at ten past nine.
  const counted = $derived(votes.map((one) => ({ ...one, faces: [...(voted === one.id ? [people[0]!] : []), ...one.who].map(faceOf) }))), most = $derived(Math.max(...counted.map(({ faces }) => faces.length)));

  /** Without badges, for a card with no room for them. */
  const bare: Corners = { 'top-left': [], 'top-right': [], 'bottom-left': [], 'bottom-right': [] };
  /** Nothing on it gives away what it is. The menu stays away, since its name is in there. */
  const shut = (out: boolean): Partial<Extra> => ({ menu: undefined, ...(!out && { action: undefined }) });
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
  {#snippet card(title: Title, extra: Partial<Extra> = {}, wide = false, large = false)}<Poster {title} {wide} {large} more={extra} owner={does.owner} saved={does.saved(title.id)} onopen={does.open} onplay={({ id }, start) => does.play(id, start)} onsave={does.keep} />{/snippet}
  <!-- What the title of the row says is not said again on every card. -->
  <!-- With `line` each has its name under it and why it is in this row, for what neither its picture nor the title of the row says. -->
  {#snippet posters(all: Made[], row = '', corners: Corners = {}, line?: (one: Made) => string)}{#each all as one (one.id)}{@render card(one.title, { corners, onpoint: point(row, one), ...(line && { caption: true, line: line(one) }) })}{/each}{/snippet}

  <!-- Rows that are a place instead of cards. -->
  <Section title="Tonight at the movies" mark={markOf(71)}><Scene as="cinema" all={placed.cinema} onopen={does.open} /></Section>
  <Section title="The long way home" mark={markOf(72)}><Scene as="road" all={placed.road} onopen={does.open} /></Section>
  <Section title="Not before bed" mark={markOf(73)}><Scene as="torch" all={placed.torch} onopen={does.open} hint="Something is in here" /></Section>
  <Section title="Scratch one" mark={markOf(74)}><Scene as="scratch" all={placed.scratch} onopen={does.open} hint="Rub it off to see" /></Section>
  <Section title="From the window seat" mark={markOf(75)}><Scene as="train" all={placed.train} onopen={does.open} /></Section>
  <Section title="Zero gravity" mark={markOf(76)}><Scene as="floating" all={placed.floating} onopen={does.open} /></Section>
  <Section title="Written in your stars" mark={markOf(77)}><Scene as="sky" all={placed.sky} onopen={does.open} /></Section>
  <Section title="Let it decide" mark={markOf(78)}><Scene as="reels" all={placed.reels} onopen={does.open} hint="Let’s see" action="Decide for me" /></Section>

  <!-- For the page of a title: what people said, and where friends are with it. -->
  <Section title="What people say" mark={markOf(79)} steps>{#each reviews as one (one.name)}<Quote {one} open={quote === one.name} onclick={() => (quote = quote === one.name ? '' : one.name)} />{/each}</Section>
  <Section title="Reviews" mark={markOf(80)}><Spread all={everyone} art={saltglass} /></Section>
  <Section title="In their words" mark={markOf(81)}><Subtitles all={reviews.filter((one) => !one.spoils)} {stills} /></Section>
  <Section title="What they all mention" mark={markOf(82)}><Mentions all={mentions} /></Section>
  <Section title="For and against" mark={markOf(83)} steps><Versus all={loved} line="31 loved it" /><Versus all={less} line="9 did not" /></Section>

  <Section title="Where your friends are" mark={markOf(84)} at={10} foot steps>{#each stops as one, i (one.id)}<Standing faces={standing.filter(({ at }) => at === i)}><Strip name={one.name} line={`Season ${one.season}, episode ${one.at}`} short={String(one.at)} art={one.art} open={stop === i} sealed={i > 10}>{#snippet children(picture)}<Card shape="wide" name={one.name} {picture} slim={stop !== i} onpoint={(is) => { if (is && i <= 10) stop = i; }} onclick={() => (stop = i)} />{/snippet}</Strip></Standing>{/each}</Section>
  <Section title="Friends who know it" mark={markOf(85)}><Scene as="drift" all={hearts} onopen={none} /></Section>
  <Section title="Who’s in?" mark={markOf(86)}><Scene as="sofa" all={seats} onopen={none} action="Ask everyone" /></Section>
  <Section title="Postcards" mark={markOf(87)} steps>{#each cards as one (one.place)}<Post {...one} />{/each}</Section>
  <Section title="Still up" mark={markOf(88)}><Scene as="house" all={homes} onopen={none} /></Section>

  <!-- Days in a row. None of them takes anything away for a day off. -->
  <Section title="Your year in rings" mark={markOf(89)}><Scene as="rings" all={weeks} onopen={does.open} /></Section>
  <Section title="Every night a light" mark={markOf(90)}><Scene as="lights" all={nights} onopen={does.open} /></Section>
  <Section title="Day after day" mark={markOf(91)} steps><Links {days} onopen={does.open} /></Section>
  <Section title="What you grew this month" mark={markOf(92)}><Scene as="vine" all={leaves} onopen={does.open} /></Section>
  <Section title="What you keep up" mark={markOf(93)} foot steps>{#each kept as one (one.name)}<Runs {...one} />{/each}</Section>

  {#snippet tideSays()}<Cutout text="Tidewater" art={titleOf('hollow-tide').wide ?? undefined} onclick={none} />{/snippet}
  {#snippet orderEnd()}<Segmented label="In which order" options={[{ value: 'out', label: 'As it came out' }, { value: 'set', label: 'As it happens' }]} bind:value={order} />{/snippet}
  <Section title="Tidewater" mark={markOf(51)} says={tideSays} end={orderEnd} steps>{#each tale as one (one.id)}<Way by={order === 'set' ? one.by : 0}>{@render card(one.title, { corners: bare, caption: true, line: order === 'set' ? `Set in ${one.set}` : String(one.out) })}</Way>{/each}</Section>


  <Section title={forked} mark={markOf(53)} size="large" high={2} steps>{#each forks as { id, title, line, ...one } (id)}<Way {...one}>{@render card(title, { corners: bare, caption: true, line }, !one.spans)}</Way>{/each}</Section>

  <Section title="Where worlds meet" mark={markOf(54)} steps>{#each meets as one (one.name)}<World as="meet" {...one} onclick={none} />{/each}</Section>


  {#snippet onSays()}{@render words('On')}<Swap what={networks[channel]!.name} fit>{#snippet children(name)}<Text role="title">{name}</Text>{/snippet}</Swap>{/snippet}
  {#snippet tuneEnd()}<Stack across><Button icon="left" label="Channel before" bare onclick={() => tune(-1)} /><Text role="title" counts>{channel + 1}</Text><Button icon="right" label="Next channel" bare onclick={() => tune(1)} /></Stack>{/snippet}
  <Section title={`On ${networks[channel]!.name}`} mark={markOf(56)} says={onSays} end={tuneEnd}>{#each networks[channel]!.ids as id, i (i)}{@const one = titleOf(id)}{#snippet picture()}<Veil as="snow" shape="wide" art={one.wide!} open={!snow} />{/snippet}{@render card(one, { picture, shape: 'wide', caption: true, corners: bare })}{/each}</Section>

  <Section title="What friends said" mark={markOf(59)} foot steps>{#each heardOf as { id, title, ...one } (id)}<Voice {...one}>{@render card(title, { corners: bare, caption: true }, true)}</Voice>{/each}</Section>

  <Section title="Where everyone laughed, or didn’t" mark={markOf(60)} steps>{#each felt as one (one.id)}{#snippet picture()}<Veil as="felt" shape="wide" art={one.art} felt={one.felt} open={heard === one.id} />{/snippet}{@render card(one.title, { picture, shape: 'wide', caption: true, line: one.line, corners: bare, onpoint: (is) => { heard = is ? one.id : ''; } })}{/each}</Section>

  {#snippet splitSays()}<Heads faces={[people[0]!, people[3]!].map(faceOf)} />{@render words('You and June don’t agree')}{/snippet}
  <Section title="You and June don’t agree" mark={markOf(61)} says={splitSays} steps>{#each splits as { id, title, given } (id)}<Voice {given} who={[people[0]!, people[3]!].map(faceOf)}>{@render card(title, { corners: bare })}</Voice>{/each}</Section>

  {#snippet voteEnd()}<Text quiet>{voted ? 'Everyone has voted' : 'You haven’t voted'}</Text>{/snippet}
  <Section title="What are we watching tonight?" mark={markOf(62)} end={voteEnd} foot size="large">{#each counted as one (one.id)}<Rank as="votes" faces={one.faces} size={0.5 + 0.5 * (one.faces.length / Math.max(3, most))}>{@render card(one.title, { corners: bare, onclick: () => { voted = voted === one.id ? '' : one.id; } })}</Rank>{/each}</Section>

  {#snippet reelSays()}{@render words('Fifty years of')}<Cutout text="Oak Street" art={titleOf('understory').wide ?? undefined} onclick={none} />{/snippet}
  <Section title="Fifty years of Oak Street" mark={markOf(64)} says={reelSays} steps>{#each reel as one (one.id)}<Film art={one.art} edge={one.year}>{#snippet children(picture)}{@render card(one.title, { picture, shape: 'wide', corners: bare })}{/snippet}</Film>{/each}</Section>

  <Section title="Directors you come back to" mark={markOf(65)} steps>{#each directors as one (one.who.name)}{@const { ids, ...slate } = one}<Slate {...slate} onclick={none}>{#each ids as id (id)}{@render card(titleOf(id), { corners: bare })}{/each}</Slate>{/each}</Section>

  {#snippet paletteSays()}{@render words('In the colours of')}<Heads faces={[{ name: 'Ines Calder', art: people[3]!.face }]} />{@render words('Ines Calder')}{/snippet}
  <Section title="In the colours of Ines Calder" mark={markOf(66)} says={paletteSays} steps>{#each palette as one (one.id)}{#snippet picture()}<Veil as="stripes" shape="wide" art={one.art} open={heard === one.id} />{/snippet}{@render card(one.title, { picture, shape: 'wide', caption: true, corners: bare, onpoint: (is) => { heard = is ? one.id : ''; } })}{/each}</Section>

  <Section title="And the winner is" mark={markOf(67)} steps>{#each letters as one (one.id)}{@const out = opened.includes(`won-${one.id}`)}{#snippet picture()}<Veil as="letter" art={one.art} text={one.prize} open={out} />{/snippet}{@render card(one.title, { picture, caption: true, name: out ? one.name : 'Press to open', line: out ? one.prize : undefined, corners: bare, ...shut(out), onclick: () => reveal(`won-${one.id}`, () => does.open(one.id)) })}{/each}</Section>

  {#snippet yearEnd()}<Segmented label="Which year" options={Object.keys(stages).toReversed().map((one) => ({ value: one, label: one }))} bind:value={year} />{/snippet}
  <Section title="Best picture" mark={markOf(68)} end={yearEnd} shown={year}>{#snippet children(which)}{#each stages[which]! as { id, title, won } (id)}<Prize {won}>{@render card(title, { corners: bare, caption: true, line: won ? 'Won' : 'Nominated' })}</Prize>{/each}{/snippet}</Section>

  <Section title="Most decorated" mark={markOf(69)} steps>{#each decorated as { id, title, many } (id)}<Prize {many}>{@render card(title, { corners: bare })}</Prize>{/each}</Section>

  <Section title="You’d have picked another" mark={markOf(70)} foot steps>{#each should as one (one.line)}<Deck as="pair" {...one} onclick={none} />{/each}</Section>

  <Section title="One long night" mark={markOf(41)} steps>{#each night as one (one.id)}{#snippet picture()}<Veil as="melt" shape="wide" art={one.art} open={split} />{/snippet}{@render card(one.title, { picture, shape: 'wide', caption: true, line: one.hour, corners: bare, onpoint: (is) => { split = is; } })}{/each}</Section>

  <Section title="Read next" mark={markOf(43)} foot steps>{#each books as { id, ...one } (id)}<Spine {...one} open={book === id} onpoint={(is) => { if (is) book = id; }} onclick={() => { if (book !== id) book = id; }} />{/each}</Section>

  <Section title="Blind date" mark={markOf(44)} steps>{#each dates as one (one.id)}{@const out = opened.includes(`date-${one.id}`)}{#snippet picture()}<Veil as="sleeve" art={one.art} text={one.text} open={out} />{/snippet}{@render card(one.title, { picture, caption: true, name: out ? one.name : 'Who is it?', line: lasts(one.minutes), corners: bare, ...shut(out), onclick: () => reveal(`date-${one.id}`, () => does.open(one.id)) })}{/each}</Section>

  {#snippet placeSays()}{@render words('Where everyone is in')}<Cutout text="Saltglass" art={titleOf('saltglass').wide ?? undefined} onclick={() => does.open('saltglass')} />{/snippet}
  <Section title="Where everyone is in Saltglass" mark={markOf(45)} says={placeSays} foot steps>{#each places as { faces, ...one } (one.id)}<Rank as="votes" {faces}><Card {...one} shape="wide" caption onclick={() => does.open('saltglass')} /></Rank>{/each}</Section>

  <Section title="One leads to the next" mark={markOf(46)} steps>{#each chain as one (one.id)}<Rank as="joined" faces={one.faces} label={one.who}>{@render card(one.title, { corners: bare, caption: true })}</Rank>{/each}</Section>

  <Section title="Lines that stay with you" mark={markOf(47)} steps>{#each quotes as one (one.id)}{#snippet picture()}<Veil as="words" shape="wide" art={one.art} text={one.text} open={heard === one.id} />{/snippet}{@render card(one.title, { picture, shape: 'wide', caption: true, line: one.line, corners: bare, onpoint: (is) => { heard = is ? one.id : ''; } })}{/each}</Section>

  <Section title="What it sounds like" mark={markOf(48)} steps>{#each songs as one (one.id)}{#snippet picture()}<Veil as="sound" shape="wide" art={one.art} peaks={one.peaks} open={heard === one.id} />{/snippet}<Card name={one.name} line={one.line} {picture} shape="wide" caption action={{ icon: 'play', label: `Play ${one.name}`, onclick: () => does.play(one.id) }} onclick={() => does.open(one.id)} onpoint={(is) => { heard = is ? one.id : ''; }} />{/each}</Section>

  {#snippet readEnd()}<Segmented label="Which one" options={[{ value: 'movie', label: 'Movie' }, { value: 'book', label: 'Book' }]} bind:value={read} />{/snippet}
  <Section title="The book and the movie" mark={markOf(49)} end={readEnd} steps>{#each twice as one (one.id)}{#snippet picture()}<Veil as="turn" art={one.art} back={one.back} text={one.name} open={read === 'book'} />{/snippet}{@render card(one.title, { picture, caption: true, line: read === 'book' ? one.book : one.movie, corners: bare })}{/each}</Section>

  <Section title="Guess the movie" mark={markOf(50)} steps>{#each riddles as one (one.id)}{@const out = opened.includes(`guess-${one.id}`)}{#snippet picture()}<Veil as="close" shape="wide" art={one.art} at={one.at} open={out} />{/snippet}{@render card(one.title, { picture, shape: 'wide', caption: true, name: out ? one.name : 'Which one is it?', line: out ? 'Movie' : 'Press to see', corners: bare, ...shut(out), onclick: () => reveal(`guess-${one.id}`, () => does.open(one.id)) })}{/each}</Section>

  {#snippet matchSays()}<Sign as="fill" icon="heart" size="large" value={match / 100} />{@render words('For you')}<Swap what={`${match}%`} fit>{#snippet children(much)}<Text role="title" counts quiet>{much}</Text>{/snippet}</Swap>{/snippet}
  <Section title="For you" mark={markOf(16)} says={matchSays} steps>{@render posters(chart, 'match', { 'bottom-left': ['rating'] }, (one) => `${one.match}% match`)}</Section>

  <!-- A title named in the title of a row is cut out of its own artwork, and opens it. -->
  {#snippet named(one: { id: string; name: string; wide?: string | null })}<Cutout text={one.name} art={one.wide ?? undefined} onclick={() => does.open(one.id)} />{/snippet}
  {#snippet likeSays()}{@render words('More like')}{@render named(ferry)}{/snippet}
  <!-- 7 is approved. It stays until it has been seen with episodes, which is what it is for. -->
  {#snippet nextSays()}{@render words('Next in')}{@render named(chart.find(({ id }) => id === 'saltglass')!)}{/snippet}
  <Section title="Next in Saltglass" mark={markOf(7)} says={nextSays} steps>{#each places as { id, name, art }, i (id)}<Strip {name} line={`Episode ${i + 1}, ${lasts(42 + ((i * 5) % 13))}`} short={String(i + 1)} {art} open={slice === id} sealed={i !== 3 && !seen.includes(id)}>{#snippet children(picture)}{@const done = seen.includes(id)}<Card shape="wide" {name} {picture} slim={slice !== id} badges={[{ id: 'seen', icon: done ? 'checkCircle' : 'check', on: done, bare: true, large: true, asks: !done, label: done ? 'Watched' : 'Mark as watched', onclick: () => { seen = done ? seen.filter((one) => one !== id) : [...seen, id]; } }]} corners={{ 'top-left': ['seen'] }} onpoint={(is) => { if (is && (done || i === 3)) slice = id; }} onclick={() => { if (slice === id) does.open('saltglass'); else slice = id; }} />{/snippet}</Strip>{/each}</Section>


  {#snippet awayEnd()}<Button label="Miss three days" onclick={away} />{/snippet}
  <Section title="One for every day" mark={markOf(30)} end={awayEnd} steps><Pad {pages} bind:at={day} {today} onclick={({ id }) => does.open(id)} />{#each pages.slice(0, day).toReversed() as one (one.id)}{@render card(titleOf(one.id), { badges: [{ id: 'day', label: `${one.when} ${one.day}` }], corners: { 'top-left': ['day'] } })}{/each}</Section>

  {@render across()}

  <Section title="Carry on" mark={markOf(28)} steps>{#each begun as one (one.id)}<Strip as="length" name={one.name} line={one.left} art={one.wide!} part={one.minutes / 150} done={one.done}>{#snippet children(picture)}{@render card(one.title, { picture, shape: 'wide', corners: { 'top-left': [] } })}{/snippet}</Strip>{/each}</Section>

  <Section title="Your friends’ top 10" mark={markOf(2)} foot steps>{#each chart as one (one.id)}<Rank as="votes" faces={one.faces}>{@render card(one.title, { corners: { 'bottom-right': [] } })}</Rank>{/each}</Section>

  {#snippet roomEnd()}<Stack across gap="nest"><Sign as="clock" value={20 + room / 60} /><Text counts>{lasts(room)}</Text><Slider label="How long you have" min={80} max={170} step={5} says={lasts} bind:value={room} /></Stack>{/snippet}
  <Section title="Tonight" mark={markOf(9)} end={roomEnd} steps>{#each chart as one (one.id)}<Strip as="length" name={one.name} line={lasts(one.minutes)} art={one.wide!} part={one.minutes / 150}>{#snippet children(picture)}{@render card(one.title, { picture, shape: 'wide', aside: one.minutes > room, corners: { 'top-left': [] } })}{/snippet}</Strip>{/each}</Section>

  <Section title="How you rate" mark={markOf(36)} foot steps>{#each rated as { stars, ...one } (stars)}<Deck as="stack" {...one} onclick={none} />{/each}</Section>

  <Section title="Worth a look" mark={markOf(26)} href="#26" steps>{#each movies.toReversed() as one (one.id)}{@render card(one.title)}{/each}</Section>

  {#snippet thatEnd()}<Text quiet counts>{done ? 'That one' : `${asked - 1} of ${chart.length - 1}`}</Text>{/snippet}
  <Section title="This or that?" mark={markOf(31)} end={thatEnd}>{#each done ? pair.slice(0, 1) : pair as place, side (side)}<Swap id={chart[place]!.id} what={chart[place]!} fit>{#snippet children(one)}<Card size="large" shape="wide" name={one.name} line={lasts(one.minutes)} art={one.wide} leads={{ icon: done ? 'shuffle' : 'check', label: done ? 'Again' : 'This one' }} onclick={() => choose(side)} />{/snippet}</Swap>{/each}</Section>

  {#snippet sentence()}{@render words('A')}<Button label={said.kind} onclick={() => (said = reword(said, 'kind'))} /><Button label={said.who} onclick={() => (said = reword(said, 'who'))} />{@render words('loved, under')}<Button label={lasts(said.under)} onclick={() => (said = reword(said, 'under'))} />{/snippet}
  <Section title={`A ${said.kind} ${said.who} loved, under ${lasts(said.under)}`} mark={markOf(38)} says={sentence} shown={fits(said).map(({ id }) => id).join()} steps>{#snippet children()}{@render posters(fits(said), '', {}, ({ minutes }) => lasts(minutes))}{/snippet}</Section>

  <Section title="New this week" mark={markOf(14)} size="large" high={2} steps>{#each [...shows, ...movies].slice(0, 15) as one, i (one.id)}{#if i % 5 === 0}<Rank as="step" spans>{@render card(one.title, {}, false, true)}</Rank>{:else}{@render card(one.title, { corners: { 'bottom-right': [] } })}{/if}{/each}</Section>

  {#snippet pickEnd()}<Button icon="shuffle" label={picking ? 'Picking' : won ? 'Again' : 'Pick for me'} busy={picking} onclick={pick} />{/snippet}
  <Section title="Can’t choose?" mark={markOf(10)} end={pickEnd} steps bind:this={row}>{#each chart as one (one.id)}{@render card(one.title, { caption: true, line: lasts(one.minutes), as: lit === one.id ? 'near' : undefined, aside: !!lit && lit !== one.id })}{/each}</Section>

  <Section title="People you keep watching" mark={markOf(37)} foot steps>{#each cast as one (one.name)}<Deck as="person" {...one} onclick={none} />{/each}</Section>

  <Section title="Top 10 shows" mark={markOf(5)} foot size="large" steps>{#each shows as one (one.id)}<Rank as="step" size={1 - 0.055 * (one.place - 1)}>{@render card(one.title, numbered(one))}</Rank>{/each}</Section>

  <Section title="Nearly there" mark={markOf(35)} foot steps>{#each lefts as one (one.name)}<Deck as="stack" {...one} onclick={none} />{/each}</Section>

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


  <Section title="Top 10 in your library" mark={markOf(6)} steps>{#each chart as one (one.id)}<Rank as="tuck">{@render card(one.title, only(one))}</Rank>{/each}</Section>
{/snippet}

<svelte:window onhashchange={linked} />
<ForYou {rows} {panel} />
