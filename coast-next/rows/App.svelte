<!-- New kinds of rows for v0.2: ranked ones, other ones, titles that say why a row is there, and today's rows next to a better one. -->
<script lang="ts">
  import { onDestroy, untrack } from 'svelte';
  import { Avatar, Button, Card, Cutout, Deck, Dock, Frame, Heads, Media, Page, Rank, Section, Segmented, Sign, Slider, Stack, Strip, Swap, Text, type CardBadge } from '../../coastal';
  import { chart, days, faceOf, lasts, movedOf, pairs, people, piles, records, views, type Made, type View } from './rows';
  const viewOf = () => views.find(({ value }) => value === location.hash.slice(1))?.value ?? 'ranked';
  let view = $state<View>(viewOf()), page = $state<Page>(), over = $state('');
  const turn = (to: View) => { view = to; over = ''; page?.top(); history.replaceState(null, '', `#${to}`); };
  const point = (id: string, is: boolean) => untrack(() => { if (is) over = id; else if (over === id) over = ''; });
  /** Only its own row steps back: what is before the colon says which. */
  const aside = (id: string) => over !== '' && over !== id && over.split(':')[0] === id.split(':')[0];
  /** The one pointed at in this row. */
  const at = (row: string) => { const [where, id] = over.split(':'); return where === row ? chart.find((one) => one.id === id) : undefined; };

  // As long as it takes: what does not fit steps back.
  let room = $state(120), slice = $state(chart[0]!.id);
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
  const forYou = (one: Made): CardBadge[] => [{ id: 'match', icon: 'sparkle', label: 'For you' }];
  const faces = (one: Made): CardBadge[] => [{ id: 'friends', label: one.who.map(({ name }) => name).join(' and '), faces: one.faces }];
  const none = () => {};
</script>

<svelte:window onhashchange={() => { view = viewOf(); }} />

<!-- What stands over each idea: its name, what it is and what it takes. -->
{#snippet about(name: string, line: string, mine: boolean)}<Stack gap="tight"><Stack across gap="nest"><Text>{name}</Text>{#if mine}<Button size="small" material="fill" icon="star" label="My pick" />{/if}</Stack><Text as="p" role="read" quiet long>{line}</Text></Stack>{/snippet}
{#snippet idea(name: string, line: string, mine = false)}
  {#snippet end()}{@render about(name, line, mine)}{/snippet}
  <Section title={name} list="whole" alone {end}>{''}</Section>
{/snippet}

{#snippet card(row: string, one: Made, badges: CardBadge[] = [], inside = true)}
  <Card look="stage" name={one.name} line={lasts(one.minutes)} art={one.tall} caption={inside ? 'inside' : false} {badges} corners={{ 'top-left': badges.map(({ id }) => id) }} aside={aside(`${row}:${one.id}`)} onpoint={(is) => point(`${row}:${one.id}`, is)} onclick={none} />
{/snippet}
{#snippet plain(row: string, all = chart)}{#each all as one (one.id)}{@render card(row, one)}{/each}{/snippet}

{#snippet ranked()}
  <Stack>
  {@render idea('1. Window numbers', 'The number is cut out of the title’s own artwork. Fits every top 10. Coast has the order already.', true)}
  <Section title="Top 10 this week" steps>
    {#each chart as one (one.id)}<Rank place={one.place} art={one.wide} aside={aside(`window:${one.id}`)}>{@render card('window', one)}</Rank>{/each}
  </Section>
  </Stack>
  <Stack>
  {@render idea('2. Votes', 'Whoever watched it stands on top, so the row is its own chart. For what is popular with friends. Coast has who watched what.', true)}
  <Section title="Your friends’ top 10" foot steps>
    {#each chart as one (one.id)}<Rank as="votes" place={one.place} faces={one.faces}>{@render card('votes', one)}</Rank>{/each}
  </Section>
  </Stack>
  <Stack>
  {@render idea('3. Front runner', 'Number one gets the room, the rest is a list you can read. The arrows for up and down need Coast to remember last week’s order, which I found no sign of today.')}
  <Section title="Top 10 films" high={4}>
    <Rank as="step" spans><Card look="stage" shape="wide" name={ferry.name} line="Number 1, three weeks in a row" art={ferry.wide} caption="inside" onclick={none} /></Rank>
    {#each chart.slice(1) as one (one.id)}<Rank as="line" place={one.place}><Card look="stage" place="side" name={one.name} line={lasts(one.minutes)} art={one.tall} wide={one.wide} badges={movedOf(one)} corners={{ 'top-left': ['moved'] }} onclick={none} /></Rank>{/each}
  </Section>
  </Stack>
  <Stack>
  {@render idea('4. Skyline', 'As high as it was played, in its own artwork. The gap between first and second is something you see.')}
  <Section title="Most played this month" foot size="large">
    {#each chart as one (one.id)}<Strip as="bar" name={one.name} line={`Number ${one.place}`} art={one.tall} part={one.plays / chart[0]!.plays} count={String(one.plays)} aside={aside(`bar:${one.id}`)} onpoint={(is) => point(`bar:${one.id}`, is)} onclick={none} />{/each}
  </Section>
  </Stack>
  <Stack>
  {@render idea('5. Steps', 'Every card is a little smaller than the one before. The quietest of the six.')}
  <Section title="Top 10 series" foot size="large">
    {#each chart as one (one.id)}<Rank as="step" place={one.place} label={one.name} size={1 - 0.055 * (one.place - 1)}><Card look="stage" name={one.name} art={one.tall} aside={aside(`step:${one.id}`)} onpoint={(is) => point(`step:${one.id}`, is)} onclick={none} /></Rank>{/each}
  </Section>
  </Stack>
  <Stack>
  {@render idea('6. Fan', 'They overlap like cards in a hand, and the one you point at gets its room. Ten fit where six did. No glass on these yet: it still draws the card that has just moved away.')}
  <Section title="Top 10 in your library">
    {#each chart as one (one.id)}<Rank as="tuck" place={one.place}><Card look="spot" name={one.name} art={one.tall} aside={aside(`fan:${one.id}`)} onpoint={(is) => point(`fan:${one.id}`, is)} onclick={none} /></Rank>{/each}
  </Section>
  </Stack>
{/snippet}

{#snippet pickEnd()}<Button size="small" icon="shuffle" label={picking ? 'Picking' : won ? 'Again' : 'Pick for me'} busy={picking} onclick={pick} />{/snippet}
{#snippet roomEnd()}<Stack across gap="nest"><Sign as="clock" value={20 + room / 60} /><Text counts>{lasts(room)}</Text><Slider label="How long you have" min={80} max={170} step={5} says={lasts} bind:value={room} /></Stack>{/snippet}
{#snippet whoSays()}<Stack across gap="nest">{#each people as one (one.id)}<Avatar name={one.name} art={one.face} label={`What ${one.name} loves`} onclick={() => (whose = one.id)} />{/each}</Stack><Swap what={`${who.name} loves`} fit>{#snippet children(words)}<Text role="title">{words}</Text>{/snippet}</Swap>{/snippet}

{#snippet others()}
  <Stack>
  {@render idea('1. Slices', 'Everything in one look, and the one you point at opens. Good for a genre or a whole shelf.', true)}
  <Section title="Quiet and strange">
    {#each chart as one (one.id)}<Strip name={one.name} line={lasts(one.minutes)} art={one.wide} open={slice === one.id} onpoint={(is) => { if (is) slice = one.id; }} onclick={() => (slice = one.id)} />{/each}
  </Section>
  </Stack>
  <Stack>
  {@render idea('2. Decks', 'A collection is a pile, and it opens like a hand of cards. For film collections, your lists and series of books.', true)}
  <Section title="Collections">
    {#each piles as one (one.name)}<Deck {...one} aside={aside(`pile:${one.name}`)} onpoint={(is) => point(`pile:${one.name}`, is)} onclick={none} />{/each}
  </Section>
  </Stack>
  <Stack>
  {@render idea('3. As long as you have', 'As wide as it is long. Drag to how much time you have, and what doesn’t fit steps back.', true)}
  <Section title="Tonight" end={roomEnd}>
    {#each chart as one (one.id)}<Strip as="length" name={one.name} line={lasts(one.minutes)} art={one.wide} part={one.minutes / 150} aside={one.minutes > room || aside(`long:${one.id}`)} onpoint={(is) => point(`long:${one.id}`, is)} onclick={none} />{/each}
  </Section>
  </Stack>
  <Stack>
  {@render idea('4. Pick for me', 'The light runs along the row and stops at one. It can go on any row, so it is a button and not a tile.')}
  <Section title="Can’t choose?" end={pickEnd} bind:this={row}>
    {#each chart as one (one.id)}<Card look="stage" name={one.name} line={won === one.id ? 'This one' : lasts(one.minutes)} art={one.tall} caption="inside" as={lit === one.id ? 'near' : undefined} aside={!!lit && lit !== one.id} onclick={none} />{/each}
  </Section>
  </Stack>
  <Stack>
  {@render idea('5. Double bill', 'Two films in one frame, with how long the evening gets. The pairs would come from what they have in common.')}
  <Section title="Two for tonight">
    {#each pairs as one (one.name)}<Deck as="pair" {...one} aside={aside(`pair:${one.name}`)} onpoint={(is) => point(`pair:${one.name}`, is)} onclick={none} />{/each}
  </Section>
  </Stack>
  <Stack>
  {@render idea('6. Records', 'The record rolls out of its sleeve when you point at it. For albums.')}
  <Section title="Played a lot lately">
    {#each records as one (one.id)}<Deck as="record" {...one} aside={aside(`record:${one.id}`)} onpoint={(is) => point(`record:${one.id}`, is)} onclick={none} />{/each}
  </Section>
  </Stack>
  <Stack>
  {@render idea('7. Days', 'The window numbers again, now as the date something comes out.')}
  <Section title="Coming up">
    {#each days as one (one.id)}<Rank place={one.day} label={one.when} art={one.wide} aside={aside(`day:${one.id}`)}><Card look="stage" name={one.name} art={one.tall} aside={aside(`day:${one.id}`)} onpoint={(is) => point(`day:${one.id}`, is)} onclick={none} /></Rank>{/each}
  </Section>
  </Stack>
  <Stack>
  {@render idea('8. Bricks', 'One tall, then wide ones two high. Breaks up a page of posters and holds more.')}
  <Section title="New this week" high={2}>
    {#each chart as one, i (one.id)}{#if i % 5 === 0}<Rank as="step" spans>{@render card('brick', one)}</Rank>{:else}<Rank as="step" size={0.47}><Card look="stage" shape="wide" name={one.name} art={one.wide} caption="inside" aside={aside(`brick:${one.id}`)} onpoint={(is) => point(`brick:${one.id}`, is)} onclick={none} /></Rank>{/if}{/each}
  </Section>
  </Stack>
  <Stack>
  {@render idea('9. Someone’s row', 'Press a face and the row becomes theirs. One row in place of one for every friend.')}
  <Section title={`${who.name} loves`} says={whoSays} shown={whose}>{#snippet children()}{@render plain('who', theirs)}{/snippet}</Section>
  </Stack>
{/snippet}

{#snippet words(text: string)}<Text role="title">{text}</Text>{/snippet}
{#snippet cover(one: Made)}<Media name={one.name} art={one.tall} size="control" />{/snippet}
{#snippet matchSays()}<Sign as="fill" icon="heart" size="large" value={match / 100} />{@render words('For you')}<Swap what={`${match}%`} fit>{#snippet children(much)}<Text role="title" counts quiet>{much}</Text>{/snippet}</Swap>{/snippet}
{#snippet likeSays()}{@render words('More like')}{@render cover(ferry)}{@render words(ferry.name)}{/snippet}
{#snippet seedSays()}{@render words('Because you liked')}<Swap id={like.id} what={like} fit>{#snippet children(one)}<Stack across gap="nest">{@render cover(one)}{@render words(one.name)}</Stack>{/snippet}</Swap>{/snippet}
{#snippet meetSays()}{@render cover(ferry)}{@render words(ferry.name)}<Text role="title" quiet>meets</Text>{@render cover(sun)}{@render words(sun.name)}{/snippet}
{#snippet friendSays()}{@const all = at('friend')?.who ?? people}<Swap id={all.map(({ id }) => id).join()} what={all} fit>{#snippet children(some)}<Stack across gap="nest"><Heads faces={some.map(faceOf)} /><Text role="title">{some.length === people.length ? 'Friends love these' : some.length > 2 ? `${some.length} friends loved this` : some.length === 2 ? `${some[0]!.name} and ${some[1]!.name} loved this` : `${some[0]!.name} loved this`}</Text></Stack>{/snippet}</Swap>{/snippet}
{#snippet traitSays()}{@render words('Like Night Ferry:')}{#each shared.slice(0, 4) as one (one)}<Button label={one.toLowerCase()} pressed={trait === one} onclick={() => (trait = trait === one ? '' : one)} />{/each}{/snippet}
{#snippet artSays()}<Cutout text="Pink skies" art={chart[2]!.wide} />{/snippet}
{#snippet clockSays()}<Sign as="clock" value={23} size="large" />{@render words('Over by 23:00')}{/snippet}

{#snippet titled()}
  <Stack>
  {@render idea('1. Your match', 'The heart is as full as the match, and follows the card you point at. On a phone it stays at the row’s own number. Coast has the score.', true)}
  <Section title="For you" says={matchSays}>{@render plain('match')}</Section>
  </Stack>
  <Stack>
  {@render idea('2. The cover in the title', 'What it is like, as a picture you know. Pressing it would open that title.', true)}
  <Section title="More like Night Ferry" says={likeSays}>{@render plain('like', chart.slice(1))}</Section>
  </Stack>
  <Stack>
  {@render idea('3. The reason follows you', 'One row for all that you liked. The title tells which one it was for the card you point at.')}
  <Section title="Because of what you liked" says={seedSays}>{@render plain('seed', chart.slice(3))}</Section>
  </Stack>
  <Stack>
  {@render idea('4. This meets that', 'For what is between two things you love.')}
  <Section title="Night Ferry meets Low Sun" says={meetSays}>{@render plain('meet', chart.slice(1).toReversed())}</Section>
  </Stack>
  <Stack>
  {@render idea('5. Who loves it', 'Everyone at first, then only those who loved the one you point at.', true)}
  <Section title="Friends love these" says={friendSays}>{@render plain('friend')}</Section>
  </Stack>
  <Stack>
  {@render idea('6. What they share', 'Press a reason, and what has it lights up. Needs mood words Coast doesn’t have yet: it knows cast, directors, genres, decades and countries.')}
  <Section title="Like Night Ferry" says={traitSays}>
    {#each chart.slice(1) as one (one.id)}<Card look="stage" name={one.name} line={one.has.join(', ')} art={one.tall} caption="inside" aside={(!!trait && !one.has.includes(trait)) || aside(`trait:${one.id}`)} onpoint={(is) => point(`trait:${one.id}`, is)} onclick={none} />{/each}
  </Section>
  </Stack>
  <Stack>
  {@render idea('7. Words out of the picture', 'A genre or a mood in the artwork of what is in it. One on a page, not more.')}
  <Section title="Pink skies" says={artSays}>{@render plain('art')}</Section>
  </Stack>
  <Stack>
  {@render idea('8. A clock', 'What still fits before bed. The hands are real.')}
  <Section title="Over by 23:00" says={clockSays}>{@render plain('clock', chart.filter(({ minutes }) => minutes < 110))}</Section>
  </Stack>
{/snippet}

{#snippet was()}<Text quiet>Today</Text>{/snippet}
{#snippet now()}<Text quiet>Refined</Text>{/snippet}
{#snippet old(all: Made[], badges?: (one: Made) => CardBadge[])}{#each all as one (one.id)}<Card name={one.name} art={one.tall} badges={badges?.(one)} corners={{ 'bottom-left': ['match'], 'bottom-right': ['friends'] }} onclick={none} />{/each}{/snippet}
{#snippet today()}
  <Stack>
  {@render idea('1. Say why once', 'Today every card repeats “For you”. The title can say it for all of them.', true)}
  <Section title="New to you" end={was}>{@render old(chart, forYou)}</Section>
  <Section title="For you" says={matchSays} end={now}>{@render plain('match')}</Section>
  </Stack>
  <Stack>
  {@render idea('2. Faces in the title', 'The same for friends. The faces go where the words are, and the covers stay clean.', true)}
  <Section title="With friends" end={was}>{@render old(chart, faces)}</Section>
  <Section title="With friends" says={friendSays} end={now}>{@render plain('friend')}</Section>
  </Stack>
  <Stack>
  {@render idea('3. A way along', 'With a mouse there is no way to see the end of a row, and most titles lead nowhere. Arrows go on by what is in view, and the title opens the whole of it.', true)}
  <Section title="Worth a look" end={was}>{@render old(chart.toReversed())}</Section>
  <Section title="Worth a look" href="#today" steps>{@render plain('along', chart.toReversed())}</Section>
  </Stack>
  <Stack>
  {@render idea('4. One row is larger', 'Every poster row is as high as the next, so nothing says what matters. One large row a page does.')}
  <Section title="New to you" end={was}>{@render old(chart)}</Section>
  <Section title="New to you" size="large" end={now}>{@render plain('large')}</Section>
  </Stack>
{/snippet}

{#snippet content()}<Page bind:this={page}>{#if view === 'ranked'}{@render ranked()}{:else if view === 'rows'}{@render others()}{:else if view === 'titles'}{@render titled()}{:else}{@render today()}{/if}</Page>{/snippet}
{#snippet bar()}<Dock at="top">{#snippet start()}<Segmented label="What to see" options={[...views]} bind:value={() => view, turn} />{/snippet}</Dock>{/snippet}

<Frame {content} {bar} />
