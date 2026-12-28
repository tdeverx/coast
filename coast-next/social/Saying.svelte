<!-- A few words about something you saw, in the sidebar. Coast knows how far you were, so it knows who shouldn't read it yet. -->
<script lang="ts">
  import { Button, Cell, Cells, Field, Rating, Stack, Switch } from '../../coastal';
  import type { Post } from './feed';
  import { you } from './feed';
  import type { Title } from '../search/brain/library';
  let { title, onsay }: { title: Title; onsay: (post: Post) => void } = $props();
  let stars = $state(4.5), says = $state(''), waits = $state(true), who = $state('Friends');
  const show = $derived(title.kind === 'show');
  const send = () => { if (says.trim() || stars) onsay({ id: `${you.name} ${title.id} ${says.length} ${Math.round(performance.now())}`, who: [you.name], title, days: 0, at: 'Just now', did: stars ? `Gave it ${stars} stars` : 'Said something', stars: stars || undefined, says: says.trim() || undefined }); };
</script>

{#snippet people()}{#each ['Friends', 'Everyone here', 'Only me'] as label (label)}<Cell {label} pressed={who === label} onclick={() => (who = label)} />{/each}{/snippet}
<Stack onsend={send}>
  <Cells label="What you thought">
    <Cell art={title.wide ?? title.tall ?? undefined} label={title.name} line={show ? 'You are at episode 3' : 'You saw it tonight'} />
    <Cell only label="Your stars"><Rating bind:value={stars} /></Cell>
    <Cell icon="chat" label="Say"><Field kind="lines" bind:value={says} placeholder="In a few words" length={240} first /></Cell>
  </Cells>
  <Cells label="Who reads it">
    <Cell icon="friends" label="For" value={who} menu={people} />
    <Cell icon="eyeOff" label="Hide it until they saw it" long line={show ? 'Whoever isn’t past episode 3 sees only that you said something' : 'Whoever hasn’t seen it sees only your stars'}><Switch bind:on={waits} /></Cell>
  </Cells>
  <Button submit wide tinted icon="send" label="Say it" />
</Stack>
