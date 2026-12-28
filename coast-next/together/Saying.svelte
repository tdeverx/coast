<!--
  A few words about something, in the sidebar. Coast knows how far you are, so it knows where they were said and who shouldn't read them yet.
  Said to one friend who hasn't seen it, it is that thing sent to them, with your words on it.
-->
<script lang="ts">
  import { Button, Cell, Cells, Field, Rating, Stack, Switch } from '../../coastal';
  import { REACHED, artOf, finished, nameOf, names, type Thing } from './data';
  import { useCompany } from './state.svelte';
  let { thing }: { thing: Thing } = $props();
  const company = useCompany();
  let stars = $state(0), says = $state(''), waits = $state(true), who = $state('Friends');
  const show = $derived(thing.title?.kind === 'show'), kind = $derived(thing.work?.kind);
  /** Where you are in it, which is where it is said. */
  const where = $derived(thing.id === finished.id ? `Episode ${REACHED}` : show ? 'Episode 4' : kind === 'book' || kind === 'comic' ? 'Chapter 9' : kind === 'game' ? 'Hour 12' : kind === 'album' ? 'The whole record' : 'The end');
  const one = $derived(names.includes(who));
  const send = () => { if (!says.trim() && !stars) return; const text = says.trim() || `${stars} stars`; if (one) company.send(thing, [who]); company.say(thing, where, text, stars || undefined); company.saying = undefined; company.talk = company.said[0]; };
</script>

{#snippet people()}{#each ['Friends', ...names.slice(0, 5), 'Only me'] as label (label)}<Cell {label} pressed={who === label} onclick={() => (who = label)} />{/each}{/snippet}
<Stack onsend={send}>
  <Cells label="What you thought">
    <Cell art={artOf(thing)} label={nameOf(thing)} line={`You are at ${where[0]!.toLowerCase()}${where.slice(1)}`} />
    <Cell only label="Your stars"><Rating bind:value={stars} /></Cell>
    <Cell icon="chat" label="Say"><Field kind="lines" bind:value={says} placeholder="In a few words" length={240} first /></Cell>
  </Cells>
  <Cells label="Who reads it">
    <Cell icon="friends" label="For" value={who} menu={people} />
    {#if one}<Cell icon="send" label={`Sent to ${who}`} long line={`${who} hasn’t started it, so it comes as something you sent, with your words on it`} />
    {:else}<Cell icon="eyeOff" label="Wait until they get there" long line={`Whoever isn’t at ${where[0]!.toLowerCase()}${where.slice(1)} yet only sees that you said something`}><Switch bind:on={waits} /></Cell>{/if}
  </Cells>
  <Button submit wide tinted icon="send" label={one ? `Send to ${who}` : 'Say it'} />
</Stack>
