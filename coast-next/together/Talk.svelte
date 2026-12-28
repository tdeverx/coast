<!--
  What stands open in the sidebar to read and to write to: a comment with what was said to it, a review, your place in something to comment at, or what you think of all of it.
  What it is about is the note at the top. What was said are the messages of the chat, and the line under them is the chat's line. A review is not a message: its stars and its words are lines of their own.
-->
<script lang="ts">
  import { Bubble, Cell, Cells, Group, Rating, Rows, Stack, Write, reactions } from '../../coastal';
  import { useCore } from '../core/core.svelte';
  import { YOU, and, artOf, faceOf, facesOf, nameOf, nearly, placeOf, type Review, type Thing } from './data';
  import { keyOf, useCompany } from './state.svelte';
  const core = useCore(), company = useCompany();
  let feeling = $state<string>();
  const { talk, reviewing, about, to } = $derived(company), thing = $derived<Thing | undefined>(talk ?? reviewing ?? about);
  const theirs = $derived(talk && 'review' in talk ? talk as Review : undefined), by = $derived(theirs?.who[0]);
  const open = () => { if (!thing) return; if (thing.title) core.open(thing.title.id); else core.openWork(thing.work!.kind, thing.work!.id); };
  const mine = $derived(reviewing && company.reviewed.find(({ id }) => id === reviewing.id));
  const line = $derived(!thing ? '' : theirs ? `${by === YOU ? 'Your' : `${by}’s`} review, ${nearly(-theirs.days)}` : talk ? [and(talk.who), talk.where, nearly(-talk.days)].join(', ') : reviewing ? 'Your review, for your friends' : to ? `Sent to ${to}, with your words` : `You are at ${placeOf(thing).toLowerCase()}`);
</script>

{#if thing}<Stack>
  <Rows label="What it is about" notes={[{ id: thing.id, big: true, title: nameOf(thing), line, faces: talk ? facesOf(talk.who) : to ? [faceOf(to)] : undefined, art: artOf(thing), open }]} />
  {#if theirs}<Cells label={`${by}’s review`}><Cell only label={`${theirs.stars} stars`}><Rating value={theirs.stars} disabled /></Cell><Cell icon={theirs.sealed ? 'eyeOff' : 'chat'} label={theirs.sealed ? 'The words wait' : theirs.says ? `${by} wrote` : 'No words'} long line={theirs.sealed ? 'You read them once you have finished it.' : theirs.says} /></Cells>{/if}
  {#if reviewing}<Cells label="Your review"><Cell only label="Your stars"><Rating value={company.stars(reviewing)} onchange={(stars) => company.rate(reviewing, stars)} /></Cell>{#if mine?.says}<Cell icon="chat" label="You wrote" long line={mine.says} />{/if}</Cells>{/if}
  {#if company.lines.length}<Group down gap="gap">{#each company.lines as line (line.id)}<Bubble {line} you={faceOf(YOU)} reactions={feeling === line.id ? reactions : undefined} onreact={(sign) => { company.feel(line.id, sign); feeling = undefined; }} onclick={() => { feeling = feeling === line.id ? undefined : line.id; }} />{/each}</Group>{/if}
  {#key thing?.id}<Write hint={company.hint ?? ''} first onsend={(text) => company.send(text)} onreact={talk ? (sign) => company.feel(keyOf(talk), sign) : undefined} />{/key}
</Stack>{/if}
