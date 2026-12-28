<!--
  Friends: the third way to see Home, beside For You and Upcoming. Nothing stands at the top of it: it begins with what is going on among you, and goes on for as long as someone scrolls, a week further back each time.
  Between what there is to see it says what you could do about it, right there: start a party with who is on, say what you thought of what you finished, answer what someone thinks.
-->
<script lang="ts">
  import { Lazy, Page, Rank, Rating, Rows, Section, type NoteContent } from '../../coastal';
  import { useCore } from '../core/core.svelte';
  import { REACHED, and, artOf, faceOf, facesOf, finished, nameOf, older, planned, reviews, sent, someone, talks, unsaid, waiting, watching, week, type Did, type Review as Thought, type Talk } from './data';
  import Night from './Night.svelte';
  import Now from './Now.svelte';
  import One from './One.svelte';
  import People from './People.svelte';
  import Review from './Review.svelte';
  import Round from './Round.svelte';
  import { keyOf, useCompany } from './state.svelte';
  const core = useCore(), company = useCompany();
  type Piece = { key: string; as: 'asks' | 'now' | 'talk' | 'reviews' | 'sent' | 'waiting' | 'nights' | 'week' | 'did' | 'people'; title?: string; talk?: Talk; reviews?: Thought[]; did?: Did[]; asks?: () => NoteContent[] };
  const open = (id: string) => () => core.open(id);

  // What Coast asks of you. Each is a note like any other, and what it offers happens right where it stands.
  const on = watching.slice(0, 2), same = talks[3]!, theo = someone('Theo'), newest = reviews.find(({ sealed, says }) => says && !sealed)!;
  const party = (): NoteContent => core.party
    ? { id: 'party', title: 'Your party is open', line: `${and(on.map(({ name }) => name))} were asked over`, faces: on.map(({ face }) => face), actions: [{ text: 'End it', tone: 'danger', run: () => { core.party = false; } }] }
    : { id: 'party', title: `${and(on.map(({ name }) => name))} are both on right now`, line: 'Start a party and they can come over', faces: on.map(({ face }) => face), actions: [{ text: 'Start a party', tone: 'success', run: () => { core.party = true; } }] };
  const ask = (): NoteContent => ({ id: 'ask', title: `You finished episode ${REACHED} of ${nameOf(finished)}`, line: `${and(talks[0]!.who)} said ${talks[0]!.lines.length} things up to there`, art: artOf(finished), open: open(finished.id), actions: [{ text: 'Comment', tone: 'success', run: () => company.comment(finished) }, { text: 'Not now', run: () => { company.asks = false; } }] });
  const think = (): NoteContent => { const stars = company.stars(unsaid); return { id: 'think', title: nameOf(unsaid), line: stars ? `Your friends see your ${stars} stars. Words are up to you` : 'You watched it last night', art: artOf(unsaid), own: rate, open: open(unsaid.id), actions: [{ text: stars ? 'Add words' : 'Review it', tone: 'success', run: () => company.review(unsaid) }] }; };
  const next = (): NoteContent => { const asked = company.joined('next'); return { id: 'next', title: `${theo.name} is at the same episode of ${nameOf(same.thing)}`, line: asked ? `${theo.name} hears about it` : 'Watch the next one together?', faces: [theo.face], art: artOf(same.thing), open: open(same.thing.id), actions: [{ text: asked ? 'Asked' : `Ask ${theo.name}`, tone: asked ? undefined : 'success', run: () => company.join('next') }] }; };
  const feel = (one: Thought): NoteContent => { const loved = company.felt(keyOf(one)) === '❤️'; return { id: `feel ${one.key}`, title: `${one.who[0]} gave ${one.stars} stars to ${nameOf(one)}`, line: one.line, faces: facesOf(one.who), art: artOf(one), open: () => company.answerTo(one), actions: [{ text: loved ? 'Loved' : 'Love', icon: 'heart', tone: loved ? 'success' : undefined, run: () => company.feel(keyOf(one), '❤️') }, { text: 'Answer', run: () => company.answerTo(one) }] }; };
  const night = (who: string[], n: number): NoteContent => { const key = `night ${n}`, asked = company.joined(key); return { id: key, title: `It has been ${n + 3} weeks since a night with ${and(who)}`, line: asked ? 'They were asked which evening suits' : 'Pick something and ask them over', faces: facesOf(who), actions: [{ text: asked ? 'Asked' : 'Plan a night', tone: asked ? undefined : 'success', run: () => company.join(key) }] }; };

  const first: Piece[] = [
    { key: 'asks', as: 'asks', title: 'Over to you', asks: () => [party(), ...(company.asks ? [ask()] : []), next(), feel(newest)] },
    { key: 'now', as: 'now', title: 'Watching now' }, { key: 'talk 0', as: 'talk', talk: talks[0] }, { key: 'think', as: 'asks', title: 'What did you think?', asks: () => [think()] }, { key: 'reviews', as: 'reviews', title: 'What they thought', reviews: reviews.slice(0, 6) }, { key: 'sent', as: 'sent', title: 'Sent to you' },
    { key: 'talk 1', as: 'talk', talk: talks[1] }, { key: 'waiting', as: 'waiting', title: 'Waiting for you' }, { key: 'nights', as: 'nights', title: 'Planned together' }, { key: 'talk 2', as: 'talk', talk: talks[2] },
    { key: 'week', as: 'week', title: 'Most watched among you this week' }, { key: 'talk 3', as: 'talk', talk: talks[3] }, { key: 'talk 4', as: 'talk', talk: talks[4] }, { key: 'people', as: 'people' },
  ];
  let weeks = $state(0);
  /** One more week back each time the end comes near. */
  const back = (n: number): Piece[] => { const { label, did, reviews, talk, quiet } = older(n); return [
    { key: `did ${n}`, as: 'did', title: label, did }, { key: `talk ${talk.key}`, as: 'talk', talk },
    { key: `asks ${n}`, as: 'asks', title: 'Over to you', asks: () => [night(quiet, n), ...reviews.filter(({ sealed, says }) => says && !sealed).slice(0, 2).map(feel)] },
    { key: `reviews ${n}`, as: 'reviews', title: `What they thought, ${label.toLowerCase()}`, reviews },
  ]; };
  const pieces = $derived([...first, ...Array.from({ length: weeks }, (_, n) => back(n)).flat()]);
</script>

{#snippet rate()}<Rating label="Your stars" value={company.stars(unsaid)} onchange={(to) => company.rate(unsaid, to)} />{/snippet}
<Page>
  <Lazy label="Friends" gap="section" items={pieces} key={({ key }) => key} kind={({ as }) => as} onend={() => { weeks += 1; }}>{#snippet children({ as, title = '', talk, reviews, did, asks })}
    {#if as === 'asks'}<Section {title} list>{#each asks!() as note (note.id)}<Rows label={note.title} notes={[note]} />{/each}</Section>
    {:else if as === 'talk'}<Round talk={talk!} />
    {:else if as === 'reviews'}<Section {title} list>{#each reviews! as one (one.key)}<Review {one} />{/each}</Section>
    {:else if as === 'now'}<Section {title} steps>{#each watching as one (one.name)}<Now who={one} named />{/each}</Section>
    {:else if as === 'sent'}<Section {title} steps>{#each sent as one (one.key)}<One {one} who={one.who} wide />{/each}</Section>
    {:else if as === 'waiting'}<Section {title} steps>{#each waiting as { thing, who, line } (thing.id)}<One one={{ ...thing, line }} {who} />{/each}</Section>
    {:else if as === 'nights'}<Section {title} steps>{#each planned as night (night.thing.id)}<Night {night} />{/each}</Section>
    {:else if as === 'week'}<Section {title} steps>{#each week as { thing, who }, i (thing.id)}<Rank place={i + 1} art={artOf(thing)}><One one={thing} {who} /></Rank>{/each}</Section>
    {:else if as === 'did'}<Section {title} steps>{#each did! as one (keyOf(one))}<One {one} who={one.who} />{/each}</Section>
    {:else}<People />{/if}
  {/snippet}</Lazy>
</Page>
