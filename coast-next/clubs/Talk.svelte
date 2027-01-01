<!-- The conversation of a club in the sidebar, by place, and only as far as you are. `whole`: all of the club stands in it, for the take that has no page. -->
<script lang="ts">
  import { Bubble, Button, Cell, Cells, Group, Rows, Stack, Swap, Text, Write, reactions, type NoteContent } from '../../coastal';
  import { app } from './app.svelte';
  import { YOU, and, dated, face, faces, lineOf, wideOf, type Club } from './club.svelte';
  let { club, whole = false }: { club: Club; whole?: boolean } = $props();
  let feeling = $state<string>();
  const places = $derived([...Map.groupBy(club.heard, ({ at }) => at)].sort(([a], [b]) => a - b)), night = $derived(club.next), coming = $derived(!!night?.coming.includes(YOU)), now = $derived(club.now!);
  const on = $derived<NoteContent>({ id: 'on', big: 'tall', title: now.name, line: club.through ? 'You are through' : club.due, art: wideOf(now), faces: faces(club.who), actions: club.through ? [] : [{ text: club.single ? 'I’ve seen it' : `I’m at ${club.place(club.mine + 1).toLowerCase()}`, run: club.on }] });
  const meets = $derived<NoteContent | undefined>(night && { id: 'night', big: true, title: `${dated(night.days)}, ${night.time}`, line: coming ? `You, ${and(night.coming.filter((who) => who !== YOU))}` : night.line, art: wideOf(night.title), faces: faces(night.coming), actions: [{ text: coming ? 'Can’t come' : 'I’m coming', tone: coming ? undefined : 'success', run: () => club.come(night) }] });
</script>

<Stack>
  <Rows label="What the club is on" notes={[on]} />
  {#each places as [at, lines] (at)}
    <Stack gap="nest"><Text quiet>{club.place(at)}</Text><Group down>{#each lines as one (one.id)}<Bubble line={lineOf(one)} you={face(YOU)} reactions={feeling === one.id ? reactions : undefined} onreact={(sign) => { club.feel(one.id, sign); feeling = undefined; }} onclick={() => { feeling = feeling === one.id ? undefined : one.id; }} />{/each}</Group></Stack>
  {/each}
  {#if club.waits}<Text quiet>{club.waits}</Text>{/if}
  {#if whole && meets}<Rows label="When you meet" notes={[meets]} />{/if}
  {#if whole && club.offers.length}
    <Cells title="What comes next">{#each club.ranked.slice(0, 3) as offer (offer.title.id)}<Cell art={offer.title.tall} label={offer.title.name} line={offer.votes.length ? and(offer.votes) : 'No votes yet'} value={String(offer.votes.length)} pressed={offer.votes.includes(YOU)} onclick={() => club.vote(offer)} />{/each}<Cell icon="plus" label="Suggest something" opens onclick={() => { app.beside = 'offer'; }} /></Cells>
  {/if}
  <Write hint={club.single ? 'Say something' : `Say something at ${club.place(club.mine).toLowerCase()}`} stays onsend={club.say} />
</Stack>
