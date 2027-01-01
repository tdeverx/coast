<!-- What was said about what a club is on, by place, and only as far as you are. Anything else is for the group chat. -->
<script lang="ts">
  import { Bubble, Group, Rows, Stack, Text, Write, reactions, type NoteContent } from '../../coastal';
  import { YOU, face, faces, lineOf, wideOf, type Track } from './club.svelte';
  let { club }: { club: Track } = $props();
  let feeling = $state<string>();
  const places = $derived([...Map.groupBy(club.heard, ({ at }) => at)].sort(([a], [b]) => a - b)), now = $derived(club.now!);
  const on = $derived<NoteContent>({ id: 'on', big: 'tall', title: now.name, line: club.through ? 'You are through' : club.due, art: wideOf(now), faces: faces(club.who), actions: club.through ? [] : [{ text: club.single ? 'I’ve seen it' : `I’m at ${club.place(club.mine + 1).toLowerCase()}`, run: club.on }] });
</script>

<Stack>
  <Rows label="What the club is on" notes={[on]} />
  {#each places as [at, lines] (at)}
    <Stack gap="nest"><Text quiet>{club.place(at)}</Text><Group down>{#each lines as one (one.id)}<Bubble line={lineOf(one)} you={face(YOU)} reactions={feeling === one.id ? reactions : undefined} onreact={(sign) => { club.feel(one.id, sign); feeling = undefined; }} onclick={() => { feeling = feeling === one.id ? undefined : one.id; }} />{/each}</Group></Stack>
  {/each}
  {#if club.waits}<Text quiet>{club.waits}</Text>{/if}
  <Write hint={club.single ? 'Say something' : `Say something at ${club.place(club.mine).toLowerCase()}`} stays onsend={club.say} />
</Stack>
