<!--
  Friends: the third way to see Home, beside For You and Upcoming. Nothing stands at the top of it: it begins with what is going on among you, and goes on for as long as someone scrolls, a week further back each time.
  Between the rows Coast asks something of you, as the feature row of what it is about: review last night's movie, watch the next one with whoever is at the same episode, plan a night. What can be done about a whole row is the button beside its title. Each is the same button as everywhere.
-->
<script lang="ts">
  import { Button, Lazy, Page, Rank, Section, type IconName } from '../../coastal';
  import { useCore } from '../core/core.svelte';
  import { and, artOf, older, planned, reviews, sent, someone, talks, unsaid, waiting, watching, week, type Did, type Review, type Talk, type Thing } from './data';
  import Night from './Night.svelte';
  import Now from './Now.svelte';
  import One from './One.svelte';
  import People from './People.svelte';
  import Prompt from './Prompt.svelte';
  import Round from './Round.svelte';
  import { keyOf, useCompany } from './state.svelte';
  import Thought from './Thought.svelte';
  const core = useCore(), company = useCompany();
  type Ask = { thing: Thing; note: string; story?: string; icon: IconName; label: string; done?: boolean; run: () => void };
  type Piece = { key: string; as: 'ask' | 'now' | 'talk' | 'reviews' | 'sent' | 'waiting' | 'nights' | 'week' | 'did' | 'people'; title?: string; talk?: Talk; reviews?: Review[]; did?: Did[]; ask?: () => Ask };

  // What Coast asks of you. Each is about one title, and has the one thing to do about it.
  const on = watching.slice(0, 2), same = talks.find(({ thing }, i) => i && thing.title?.kind === 'show') ?? talks[0]!, theo = someone('Theo');
  const think = (): Ask => { const stars = company.stars(unsaid); return { thing: unsaid, note: 'You watched it last night', story: stars ? `Your friends see your ${stars} stars. The words are up to you.` : 'Your friends see your stars at once, and your words once they have finished it.', icon: 'star', label: stars ? 'Your review' : 'Review', run: () => company.review(unsaid) }; };
  const next = (): Ask => { const done = company.joined('next'); return { thing: same.thing, note: `${theo.name} is at the same episode`, story: done ? `${theo.name} hears about it.` : 'The next one could be a night together.', icon: 'party', label: done ? 'Asked' : `Ask ${theo.name}`, done, run: () => company.join('next') }; };
  const night = (thing: Thing, who: string[], n: number) => (): Ask => { const key = `night ${n}`, done = company.joined(key); return { thing, note: `${n + 3} weeks since a night with ${and(who)}`, story: done ? 'They were asked which evening suits.' : 'You all kept this for later.', icon: 'calendar', label: done ? 'Asked' : 'Plan a night', done, run: () => company.join(key) }; };

  const first: Piece[] = [
    { key: 'now', as: 'now', title: 'Watching now' }, { key: 'talk 0', as: 'talk', talk: talks[0] }, { key: 'reviews', as: 'reviews', title: 'Reviews', reviews: reviews.slice(0, 8) }, { key: 'think', as: 'ask', ask: think }, { key: 'sent', as: 'sent', title: 'Sent to you' },
    { key: 'talk 1', as: 'talk', talk: talks[1] }, { key: 'waiting', as: 'waiting', title: 'Waiting for you' }, { key: 'nights', as: 'nights', title: 'Planned together' }, { key: 'talk 2', as: 'talk', talk: talks[2] },
    { key: 'week', as: 'week', title: 'Most watched among you this week' }, { key: 'next', as: 'ask', ask: next }, { key: 'talk 3', as: 'talk', talk: talks[3] }, { key: 'talk 4', as: 'talk', talk: talks[4] }, { key: 'people', as: 'people' },
  ];
  let weeks = $state(0);
  /** One more week back each time the end comes near. */
  const back = (n: number): Piece[] => { const { label, did, reviews, talk, quiet } = older(n); return [
    { key: `did ${n}`, as: 'did', title: label, did }, { key: `talk ${talk.key}`, as: 'talk', talk },
    { key: `ask ${n}`, as: 'ask', ask: night(did[did.length - 1]!, quiet, n) },
    { key: `reviews ${n}`, as: 'reviews', title: `Reviews, ${label.toLowerCase()}`, reviews },
  ]; };
  const pieces = $derived([...first, ...Array.from({ length: weeks }, (_, n) => back(n)).flat()]);
  const party = () => { core.party = !core.party; };
</script>

{#snippet start()}<Button icon="party" label={core.party ? 'End the party' : 'Start a party'} tinted={core.party} onclick={party} />{/snippet}
{#snippet plan()}<Button icon="calendar" label={company.joined('plan') ? 'Asked' : 'Plan a night'} onclick={() => company.join('plan')} />{/snippet}
<Page>
  <Lazy label="Friends" gap="section" items={pieces} key={({ key }) => key} kind={({ as }) => as} onend={() => { weeks += 1; }}>{#snippet children({ as, title = '', talk, reviews, did, ask })}
    {#if as === 'ask'}{@const { run, ...it } = ask!()}<Prompt {...it} onclick={run} />
    {:else if as === 'talk'}<Round talk={talk!} />
    {:else if as === 'reviews'}<Section {title} steps>{#each reviews! as one (one.key)}<Thought {one} />{/each}</Section>
    {:else if as === 'now'}<Section {title} steps end={start}>{#each watching as one (one.name)}<Now who={one} named />{/each}</Section>
    {:else if as === 'sent'}<Section {title} steps>{#each sent as one (one.key)}<One {one} who={one.who} wide />{/each}</Section>
    {:else if as === 'waiting'}<Section {title} steps>{#each waiting as { thing, who, line } (thing.id)}<One one={{ ...thing, line }} {who} />{/each}</Section>
    {:else if as === 'nights'}<Section {title} steps end={plan}>{#each planned as night (night.thing.id)}<Night {night} />{/each}</Section>
    {:else if as === 'week'}<Section {title} steps>{#each week as { thing, who }, i (thing.id)}<Rank place={i + 1} art={artOf(thing)}><One one={thing} {who} /></Rank>{/each}</Section>
    {:else if as === 'did'}<Section {title} steps>{#each did! as one (keyOf(one))}<One {one} who={one.who} />{/each}</Section>
    {:else}<People />{/if}
  {/snippet}</Lazy>
</Page>
