<!-- The group chat of a club: whatever they want to say, day by day. What they say about what they are on stands at the place they said it, in `Talk`, and only the way there is in here. `whole`: the evening and the vote stand in it too, for the take where a club has no page. -->
<script lang="ts">
  import { Bubble, Cell, Cells, Group, Rows, Stack, Text, Write, reactions, type NoteContent } from '../../coastal';
  import { app } from './app.svelte';
  import { YOU, and, dated, face, faces, lineOf, wideOf, type Club } from './club.svelte';
  let { club, whole = false }: { club: Club; whole?: boolean } = $props();
  let feeling = $state<string>();
  const night = $derived(club.next), coming = $derived(!!night?.coming.includes(YOU)), days = $derived([...Map.groupBy(club.chat, ({ day }) => day)]);
  const meets = $derived<NoteContent | undefined>(night && { id: 'night', big: true, title: `${dated(night.days)}, ${night.time}`, line: coming ? `You, ${and(night.coming.filter((who) => who !== YOU))}` : night.line, art: wideOf(night.title), faces: faces(night.coming), actions: [{ text: coming ? 'Can’t come' : 'I’m coming', tone: coming ? undefined : 'success', run: () => club.come(night) }] });
</script>

<Stack>
  {#if whole && meets}<Rows label="When you meet" notes={[meets]} />{/if}
  <Cells label="What you are on">{#each club.tracks as track (track.id)}<Cell art={track.now!.tall} label={`Comments on ${track.now!.name}`} line={track.waits ?? track.due} opens onclick={() => app.talk(track)} />{/each}</Cells>
  {#if whole && club.offers.length}
    <Cells title="What comes next">{#each club.ranked.slice(0, 3) as offer (offer.title.id)}<Cell art={offer.title.tall} label={offer.title.name} line={offer.votes.length ? and(offer.votes) : 'No votes yet'} value={String(offer.votes.length)} pressed={offer.votes.includes(YOU)} onclick={() => club.vote(offer)} />{/each}<Cell icon="plus" label="Suggest something" opens onclick={() => { app.beside = 'offer'; }} /></Cells>
  {/if}
  {#each days as [day, lines] (day)}
    <Stack gap="nest"><Text quiet>{day}</Text><Group down>{#each lines as one (one.id)}<Bubble line={lineOf(one)} you={face(YOU)} reactions={feeling === one.id ? reactions : undefined} onreact={(sign) => { club.react(one.id, sign); feeling = undefined; }} onclick={() => { feeling = feeling === one.id ? undefined : one.id; }} />{/each}</Group></Stack>
  {:else}<Text quiet>Nobody has said anything yet</Text>{/each}
  <Write hint={`Say something to ${club.name}`} stays onsend={club.chats} />
</Stack>
