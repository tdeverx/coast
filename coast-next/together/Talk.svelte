<!--
  What stands open in the sidebar to write to: a comment or a review with what was said to it, your place in something to comment at, or what you think of all of it. What it is about is at the top, the messages are the ones of the chat, and the line to write in is the same one that led here.
-->
<script lang="ts">
  import { Bubble, Cell, Cells, Group, Rating, Rows, Stack, reactions } from '../../coastal';
  import { useCore } from '../core/core.svelte';
  import { YOU, and, artOf, faceOf, facesOf, nameOf, nearly, placeOf, type Review as Thought, type Thing } from './data';
  import Entry from './Entry.svelte';
  import Review from './Review.svelte';
  import { keyOf, useCompany } from './state.svelte';
  const core = useCore(), company = useCompany();
  let feeling = $state<string>();
  const { talk, reviewing, about, to } = $derived(company), thing = $derived<Thing | undefined>(talk ?? reviewing ?? about);
  const open = () => { if (!thing) return; if (thing.title) core.open(thing.title.id); else core.openWork(thing.work!.kind, thing.work!.id); };
  const mine = $derived(reviewing && company.reviewed.find(({ id }) => id === reviewing.id));
</script>

{#if thing}<Stack>
  {#if talk && 'review' in talk}<Review one={talk as Thought} bare />
  {:else}<Rows label="What it is about" notes={[{ id: thing.id, big: true, title: nameOf(thing), line: talk ? [and(talk.who), talk.where, nearly(-talk.days)].join(', ') : reviewing ? 'All of it' : to ? `Sent to ${to}, with your words` : `You are at ${placeOf(thing).toLowerCase()}`, faces: talk ? facesOf(talk.who) : to ? [faceOf(to)] : undefined, art: artOf(thing), open }]} />{/if}
  {#if reviewing}<Cells label="Your review"><Cell only label="Your stars"><Rating value={company.stars(reviewing)} onchange={(stars) => company.rate(reviewing, stars)} /></Cell>{#if mine?.says}<Cell icon="chat" label="You wrote" long line={mine.says} />{/if}</Cells>{/if}
  {#if company.lines.length}<Group down gap="gap">{#each company.lines as line (line.id)}<Bubble {line} you={faceOf(YOU)} reactions={feeling === line.id ? reactions : undefined} onreact={(sign) => { company.feel(line.id, sign); feeling = undefined; }} onclick={() => { feeling = feeling === line.id ? undefined : line.id; }} />{/each}</Group>{/if}
  <Entry hint={company.hint ?? ''} onsend={(text) => company.send(text)} onreact={talk ? (sign) => company.feel(keyOf(talk), sign) : undefined} />
</Stack>{/if}
