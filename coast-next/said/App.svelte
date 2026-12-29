<!-- Ten ideas for a review and a comment on a card, under each other, with how they are now on top, and each again for what comes from outside. The third part has them on a title's own page, without artwork. A press opens the conversation in the sidebar, which stays as it is. -->
<script lang="ts">
  import { Bubble, Button, Card, Cell, Cells, Dock, Edge, Frame, Group, Named, Page, Pill, Rank, Section, Segmented, Side, Stack, Text, Write } from '../../coastal';
  import Beside from './new/Beside.svelte';
  import Crowd from './new/Crowd.svelte';
  import Landed from './new/Landed.svelte';
  import Lines from './new/Lines.svelte';
  import Opens from './new/Opens.svelte';
  import Paper from './new/Paper.svelte';
  import Plain from './new/Plain.svelte';
  import Score from './new/Score.svelte';
  import Spoken from './new/Spoken.svelte';
  import Stars from './new/Stars.svelte';
  import Under from './new/Under.svelte';
  import { onGame, onMovie, outside, serviceOf, sharedOutside, spoken as heard, type Source } from './outside';
  import { episodes, line, reviews, shared, show, gave, still, wait, type Comment, type Episode, type Review } from './said';

  const read = () => (location.hash === '#page' ? 'page' : Number(location.hash.slice(1)) > 5 || location.hash === '#comments' ? 'comments' : 'reviews');
  /** `from`: the services it came from, which is where it is answered too. */
  let part = $state(read()), reading = $state.raw<{ name: string; lines: Comment[]; from?: Source[] }>(), opened = $state(['r1', 'o1', 's3', 'o1']), room = $state(0);
  const all = episodes.flatMap(({ comments }) => comments), first = episodes[0]!;
  /** What Trakt has on the same episodes, and one of those after what friends said. */
  const theirs = episodes.map((episode, i) => ({ ...episode, comments: heard[i]! })), both = { ...first, comments: [...first.comments, heard[0]![0]!] };
  /** Made up: how much 493 people said in each minute of it. */
  const crowd = [2, 3, 5, 4, 3, 2, 9, 5, 3, 2, 3, 2, 3, 4, 6, 8, 9, 14, 22, 31, 18, 11, 7, 5, 4, 4, 3, 5, 5, 6, 7, 9, 13, 10, 6, 5, 4, 5, 6, 12, 26, 38, 29, 19, 12, 9, 7, 9, 14, 20, 17, 8];
  const talk = () => { reading = { name: show.name, lines: all }; };
  const listen = (lines: Comment[]) => () => { reading = { name: show.name, lines, from: ['trakt'] }; };
  const review = (one: Review) => { reading = { name: `${one.title.name}, ${gave(one)}`, from: one.on && [one.on], lines: [{ id: one.id, from: one.from, text: one.words ?? wait, at: 0 }] }; };
  const everyone = (those: Review[], from?: Source[]) => () => { reading = { name: those[0]!.title.name, from, lines: those.map((one) => ({ id: one.id, from: one.from, text: one.words ?? gave(one), at: 0 })) }; };
  const press = (one: Review) => { const row = one.on ? 1 : 0; if (opened[row] === one.id) review(one); else opened[row] = one.id; };
  /** Everything said about one episode, by friends and on Trakt. */
  const mixed = episodes.map((episode, i) => ({ ...episode, comments: [...episode.comments, ...heard[i]!] })), whole = mixed[0]!;
  const open = (one: Review, row: number) => { if (opened[row] === one.id) review(one); else opened[row] = one.id; };
  const friends = (those: Review[]) => those.filter(({ on }) => !on), found = (those: Review[], on: Source) => those.find((one) => one.on === on)!;
  const middle = (those: Review[]) => String(Math.round((those.reduce((sum, { stars }) => sum + stars, 0) / those.length) * 10) / 10);
  const more = $derived(reading?.lines ?? []);
  const close = () => { reading = undefined; };
  const turn = (to: string) => { part = to as typeof part; scrollTo(0, 0); };
</script>

{#snippet bubble(one: Comment, open: () => void)}<Bubble line={line(one)} lines={2} onclick={open} />{/snippet}
{#snippet paper(all: Review[])}{#each all as one (one.id)}<Paper {one} onclick={() => review(one)} />{/each}{/snippet}
{#snippet under(all: Review[])}{#each all as one (one.id)}
  {#snippet card()}<Card shape="wide" name={one.title.name} art={still(one.title)} onclick={() => review(one)} />{/snippet}
  <Under {card}><Stars {one} /><Text role="read" lines={3} quiet={!one.words}>{one.words ?? wait}</Text><Named name={one.title.name} by={{ ...one.from, did: one.on ? undefined : gave(one) }} under /></Under>
{/each}{/snippet}
{#snippet score(all: Review[])}{#each all as one (one.id)}
  <Rank place={one.all ? `${one.all}%` : String(one.stars)} art={still(one.title)} label={one.on ? serviceOf(one.on) : one.from.name}><Card shape="wide" name={one.title.name} art={still(one.title)} caption line={one.words ?? wait} onclick={() => review(one)} /></Rank>
{/each}{/snippet}
{#snippet cover(all: Review[])}{#each all as one (one.id)}<Opens {one} open={opened[one.on ? 1 : 0] === one.id} onclick={() => press(one)} />{/each}{/snippet}
{#snippet said(all: Episode[])}{#each all as episode (episode.n)}<Stack gap="tight"><Spoken {episode} as="spoken" onclick={episode.comments[0]!.on ? listen(episode.comments) : talk} /></Stack>{/each}{/snippet}
{#snippet below(all: Episode[])}{#each all as { n, name, art, comments } (n)}
  {@const open = comments[0]!.on ? listen(comments) : talk}
  {#snippet card()}<Card shape="wide" {name} {art} caption="inside" line={`Episode ${n}`} onclick={open} />{/snippet}
  <Under {card}><Group down>{#each comments as one (one.id)}{@render bubble(one, open)}{/each}</Group></Under>
{/each}{/snippet}
{#snippet lined(all: Episode[])}{#each all as { n, art, comments } (n)}{#each comments as { id, from, text, on } (id)}<Lines {from} {text} {art} place={`${on ? from.name.split(' on ')[0] : from.name}, episode ${n}`} onclick={on ? listen(comments) : talk} />{/each}{/each}{/snippet}

{#snippet given()}
  <Section title="Reviews, as they are now">{#each reviews as one (one.id)}
    {#snippet nest()}<Bubble line={{ id: one.id, text: one.words!, from: one.from }} lines={3} onclick={() => review(one)} />{/snippet}
    <Card shape="wide" name={one.title.name} art={still(one.title)} caption line={`${one.from.name} · ${one.words ? gave(one) : wait}`} nest={one.words ? nest : undefined}
      badges={[{ id: 'who', faces: [one.from], label: one.from.name }, { id: 'stars', icon: 'star', on: true, label: String(one.stars) }]} corners={{ 'top-left': ['who'], 'top-right': ['stars'] }} onclick={() => review(one)} />
  {/each}</Section>
  <Section title="1. The words are the card">{@render paper(reviews)}</Section>
  <Section title="1. From outside">{@render paper(outside)}</Section>
  <Section title="2. Words under the picture">{@render under(reviews)}</Section>
  <Section title="2. From outside">{@render under(outside)}</Section>
  <Section title="3. The score first">{@render score(reviews)}</Section>
  <Section title="3. From outside">{@render score(outside)}</Section>
  <Section title="4. Opens like a cover">{@render cover(reviews)}</Section>
  <Section title="4. From outside">{@render cover(outside)}</Section>
  <Section title="5. Where everyone landed" list="whole"><Landed all={shared} onclick={everyone(shared)} /></Section>
  <Section title="5. From outside" list="whole"><Landed all={sharedOutside} onclick={everyone(sharedOutside, ['tmdb', 'trakt'])} /></Section>
{/snippet}
{#snippet spoken()}
  <Section title="Comments, as they are now" list="whole">
    {#snippet nest()}<Group down>{@render bubble(all.at(-2)!, talk)}</Group>{/snippet}
    <Card size="large" shape="wide" across name={show.name} logo={show.logo ?? undefined} art={still(show)} leads={{ icon: 'info', label: 'Learn more' }} {nest} onclick={talk} />
  </Section>
  <Section title="6. Said like a subtitle">{@render said(episodes)}</Section>
  <Section title="6. From outside">{@render said(theirs)}</Section>
  <Section title="7. At its minute" list="whole"><Spoken episode={first} as="line" onclick={talk} /></Section>
  <Section title="7. From outside, at the end" list="whole"><Spoken episode={both} as="line" onclick={listen(heard[0]!)} /></Section>
  <Section title="8. Beside the picture" list="whole">
    {#snippet card()}<Card size="large" shape="wide" across name={show.name} logo={show.logo ?? undefined} art={still(show)} onclick={talk} />{/snippet}
    <Beside {card}><Stack><Group down>{#each all.slice(2, 6) as one (one.id)}{@render bubble(one, talk)}{/each}</Group><Write hint="Say something" onsend={() => true} /></Stack></Beside>
  </Section>
  <Section title="8. From outside" list="whole">
    {#snippet card()}<Card size="large" shape="wide" across name={show.name} logo={show.logo ?? undefined} art={still(show)} onclick={listen(heard.flat())} />{/snippet}
    <Beside {card}><Stack><Group down>{#each heard.flat().slice(0, 4) as one (one.id)}{@render bubble(one, listen(heard.flat()))}{/each}</Group><Button icon="external" label="Open on Trakt" onclick={() => {}} /></Stack></Beside>
  </Section>
  <Section title="9. Under each episode">{@render below(episodes)}</Section>
  <Section title="9. From outside">{@render below(theirs)}</Section>
  <Section title="10. One line each" list>{@render lined(episodes)}</Section>
  <Section title="10. From outside" list>{@render lined(theirs)}</Section>
{/snippet}
{#snippet scored(those: Review[], from: Source[])}
  <Score score={middle(friends(those))} from="Friends" one={friends(those).find(({ words }) => words)!} onclick={everyone(friends(those))} />
  {#each from as source (source)}{@const one = found(those, source)}<Score score={`${one.all}%`} from={serviceOf(source)} {one} onclick={everyone(those.filter(({ on }) => on === source), [source])} />{/each}
{/snippet}
{#snippet own()}
  <Section title="Reviews, as they are now" list><Cells label="Reviews">{#each onMovie.filter(({ on }) => on) as one (one.id)}<Cell label={one.from.name} line={one.words} long value={String(one.stars)} onclick={() => review(one)} />{/each}</Cells></Section>
  <Section title="1. The words are the card">{#each onMovie as one (one.id)}<Plain {one} as="tile" onclick={() => review(one)} />{/each}</Section>
  <Section title="1. On a game">{#each onGame as one (one.id)}<Plain {one} as="tile" onclick={() => review(one)} />{/each}</Section>
  <Section title="2. Only the words">{#each onMovie as one (one.id)}<Plain {one} as="open" onclick={() => review(one)} />{/each}</Section>
  <Section title="2. On a game">{#each onGame as one (one.id)}<Plain {one} as="open" onclick={() => review(one)} />{/each}</Section>
  <Section title="3. The score first">{@render scored(onMovie, ['trakt', 'tmdb'])}</Section>
  <Section title="3. On a game">{@render scored(onGame, ['steam'])}</Section>
  <Section title="4. Opens like a cover">{#each onMovie as one (one.id)}<Opens {one} bare open={opened[2] === one.id} onclick={() => open(one, 2)} />{/each}</Section>
  <Section title="4. On a game">{#each onGame as one (one.id)}<Opens {one} bare open={opened[3] === one.id} onclick={() => open(one, 3)} />{/each}</Section>
  <Section title="5. Where everyone landed" list="whole"><Landed all={onMovie} bare onclick={everyone(onMovie)} /></Section>
  <Section title="6. Said like a subtitle" list="whole"><Spoken episode={whole} as="spoken" bare onclick={talk} /></Section>
  <Section title="7. At its minute" list="whole"><Spoken episode={both} as="line" bare onclick={talk} /></Section>
  <Section title="7. With a lot of people" list="whole"><Crowd friends={first.comments} others={episodes.slice(1).flatMap(({ comments }) => comments)} many={crowd} onclick={(lines) => { reading = { name: show.name, lines }; }} /></Section>
  <Section title="8. Side by side" list>
    <Stack><Text>Friends</Text><Group down>{#each all.slice(2, 6) as one (one.id)}{@render bubble(one, talk)}{/each}</Group><Write hint="Say something" onsend={() => true} /></Stack>
    <Stack><Text>Trakt</Text><Group down>{#each heard.flat().slice(0, 4) as one (one.id)}{@render bubble(one, listen(heard.flat()))}{/each}</Group><Button icon="external" label="Open on Trakt" onclick={() => {}} /></Stack>
  </Section>
  <Section title="9. Under each episode">{#each mixed as { n, name, comments } (n)}
    {#snippet card()}<Text>{n}. {name}</Text>{/snippet}
    <Under {card}><Group down>{#each comments as one (one.id)}{@render bubble(one, one.on ? listen(comments.filter(({ on }) => on)) : talk)}{/each}</Group></Under>
  {/each}</Section>
  <Section title="10. One line each" list>{#each mixed as { n, comments } (n)}{#each comments as { id, from, text, on } (id)}<Lines {from} {text} place={`${on ? from.name.split(' on ')[0] : from.name}, episode ${n}`} onclick={on ? listen(comments.filter(({ on }) => on)) : talk} />{/each}{/each}</Section>
{/snippet}
{#snippet content()}<Page>{#if part === 'page'}{@render own()}{:else if part === 'reviews'}{@render given()}{:else}{@render spoken()}{/if}</Page>{/snippet}

{#snippet start()}<Segmented label="Which cards" options={[{ value: 'reviews', label: 'Reviews', icon: 'star' }, { value: 'comments', label: 'Comments', icon: 'chat' }, { value: 'page', label: 'On a title’s page', icon: 'film' }]} value={part} onchange={turn} />{/snippet}
{#snippet bar()}<Dock at="top" {start} />{/snippet}
{#snippet blur()}<Edge at="right" shade shown={!!reading} />{/snippet}
{#snippet hub()}<Side label="Comments" open={!!reading} onclose={close}><Stack><Text as="h2" role="title">{reading?.name}</Text><Group down>{#each more as one (one.id)}<Bubble line={line(one)} />{/each}</Group>{#each reading?.from ?? [] as source (source)}<Button icon="external" label={`Open on ${serviceOf(source)}`} onclick={() => {}} />{:else}<Write hint="Answer" onsend={() => true} />{/each}</Stack></Side>{/snippet}
{#snippet pill()}<Pill you={{ name: 'Morgan' }} label="Close" pressed={!!reading} onclick={close} bind:width={room}>{#snippet beside(connected)}<Button bare icon="close" label="Close" {connected} onclick={close} />{/snippet}</Pill>{/snippet}

<svelte:window onhashchange={() => (part = read())} />
<Frame {content} {bar} {blur} {hub} {pill} />
