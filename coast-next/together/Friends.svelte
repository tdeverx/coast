<!--
  Friends: the third way to see Home, beside For You and Upcoming. It is the one page of rows, like those.
  At the top is what was just said, in turn, and before that what you just finished, asking what you thought. Under it: who is on now, what was sent to you, what was said about each thing where it was said, and what waits for you further on.
-->
<script lang="ts">
  import { Button, Hero, Page, Rank, Rating, Section, type Featured } from '../../coastal';
  import { useCore } from '../core/core.svelte';
  import { YOU, and, artOf, faceOf, finished, heard, nameOf, planned, sent, shown, talks, waiting, watching, week, when, type Said, type Thing } from './data';
  import Night from './Night.svelte';
  import Now from './Now.svelte';
  import One from './One.svelte';
  import People from './People.svelte';
  import Round from './Round.svelte';
  import { keyOf, useCompany } from './state.svelte';
  const core = useCore(), company = useCompany();
  let stars = $state(0);
  const top = (thing: Thing, more: Partial<Featured>): Featured => (thing.title ? shown(thing.title, { logo: undefined, ...more }) : { id: thing.id, name: nameOf(thing), art: artOf(thing), ...more });
  const quote = (one: Said) => ({ one, top: top(one, { id: `said ${one.key}`, name: `“${one.says}”`, face: faceOf(one.who[0]!, true), facts: [one.who[0] === YOU ? 'You' : and(one.who), nameOf(one), one.where, when(one)] }) });
  const ask = $derived(top(finished, { id: 'ask', name: 'What did you think?', facts: [nameOf(finished), finished.line, 'Just now'] }));
  /** What you said comes first, then what they did, the newest first. */
  const quoted = $derived([...company.said, ...heard].slice(0, 5).map(quote));
  const open = (thing: Thing) => { if (thing.title) core.open(thing.title.id); else core.openWork(thing.work!.kind, thing.work!.id); };
  const read = (one: Said) => { company.close(); company.talk = one; core.hub = true; };
  const say = () => { company.close(); company.saying = finished; core.hub = true; };
</script>

{#snippet actions({ id }: Featured)}
  {@const said = quoted.find(({ top }) => top.id === id)?.one}
  {#if said}{@const many = company.answers(said).length}{@const loved = company.signs(said)?.some(({ sign, by }) => sign === '❤️' && by?.includes(undefined))}
    <Button material="clear" icon="chat" label={many ? `${many} ${many === 1 ? 'answer' : 'answers'}` : 'Answer'} onclick={() => read(said)} />
    <Button bare material="none" icon="heart" label="Love" pressed={!!loved} whenOn={{ label: 'Loved' }} onclick={() => company.feel(keyOf(said), '❤️')} />
    <Button bare material="none" icon="info" label="Learn more" onclick={() => open(said)} />
  {:else}
    <Button material="clear" icon="chat" label="Say something" onclick={say} />
    <Rating label="Your stars" value={stars} onchange={(to) => { stars = to; }} />
    <Button bare material="none" icon="close" label="Not now" onclick={() => (company.asks = false)} />
  {/if}
{/snippet}
{#snippet hero()}<Hero titles={[...(company.asks ? [ask] : []), ...quoted.map(({ top }) => top)]} {actions} />{/snippet}

<Page {hero}>
  <Section title="On right now" steps>{#each watching as one (one.name)}<Now who={one} named />{/each}</Section>
  <Round talk={talks[0]!} />
  <Section title="Sent to you" steps>{#each sent as one (one.key)}<One {one} who={one.who} wide />{/each}</Section>
  <Round talk={talks[1]!} />
  <Section title="Waiting for you" steps>{#each waiting as { thing, who, line } (thing.id)}<One one={{ ...thing, line }} {who} />{/each}</Section>
  <Round talk={talks[2]!} />
  <Section title="Planned together" steps>{#each planned as night (night.thing.id)}<Night {night} />{/each}</Section>
  <Round talk={talks[3]!} />
  <Section title="Most watched among you this week" steps>{#each week as { thing, who }, i (thing.id)}<Rank place={i + 1} art={artOf(thing)}><One one={thing} {who} /></Rank>{/each}</Section>
  <Round talk={talks[4]!} />
  <People />
</Page>
