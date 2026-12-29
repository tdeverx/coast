<!--
  Concept piece, not in the kit: the greeting. Who it greets, how long you were away, and a row for each thing, the same rows the sidebar always has.
  It has the sidebar to itself, before what the sidebar always shows.
  Each time it opens it is told anew: the greeting first, then the rows slowly, one after another.
-->
<script lang="ts">
  import { Rows, Stack, Text, type NoteAction, type NoteContent } from '../../../coastal';
  import { from } from '../../for-you/media';
  import { face } from '../../hub-rows/going.svelte';
  import { people } from '../../hub/people';
  import type { Hub } from '../../hub/sidebar.svelte';
  import { since, type Story } from '../list';
  import type { Welcome } from '../welcome.svelte';
  import Arrives from './Arrives.svelte';
  let { welcome, hub }: { welcome: Welcome; hub: Hub } = $props();
  const name = $derived(people.find(({ id }) => id === hub.me)!.name);
  const backstage = () => { if (hub.place !== 'backstage') hub.go('backstage'); };
  /** Someone who is not a friend yet has no page here, so that leads to everyone. */
  const meet = (name: string) => { const id = name.toLowerCase(); hub.meet(hub.friends.of(id) ? id : undefined); };
  const act = (story: Story): NoteAction[] => {
    const kept = !!welcome.kept[story.id], keep = () => welcome.keep(story.id);
    switch (story.act) {
      case 'party': return [{ text: 'Join', tone: 'success', run: () => welcome.answer(story, true) }, { text: 'Not today', icon: 'close', tone: 'danger', run: () => welcome.answer(story, false) }];
      case 'friend': return [{ text: 'Accept', icon: 'check', tone: 'success', run: () => welcome.answer(story, true) }, { text: 'Decline', icon: 'close', tone: 'danger', run: () => welcome.answer(story, false) }];
      case 'play': return [{ text: `Play ${story.name}`, icon: 'play', tone: 'success', run: () => hub.shows?.(story.title!) }];
      case 'save': return [kept ? { text: 'Saved, take it off', icon: 'check', run: keep } : { text: 'Save for later', icon: 'bookmark', run: keep }];
      case 'remind': return [kept ? { text: 'You’ll hear from us, never mind', icon: 'check', run: keep } : { text: 'Remind me', icon: 'bell', run: keep }];
      default: return [];
    }
  };
  const rows = $derived(welcome.stories.map((story): NoteContent => {
    const answer = welcome.answers[story.id], said = answer === undefined ? undefined : story.after?.[answer ? 'yes' : 'no'], { who, title } = story;
    return {
      id: story.id, title: said?.[0] ?? story.name, line: said?.[1] ?? (story.act === 'remind' && welcome.kept[story.id] ? 'We’ll remind you at 9' : story.did),
      faces: who ? [face(who)] : undefined, art: from(0).find(({ id }) => id === title)?.wide, icon: story.act === 'backstage' ? 'server' : undefined,
      actions: said ? [] : act(story), open: story.act === 'backstage' ? backstage : story.act === 'friend' || !title ? () => meet(who!) : () => hub.shows?.(title),
    };
  }));
</script>

<Arrives><Stack>
  <div data-arrives><Text as="h1" role="title">Welcome back, {name}</Text><Text as="p" role="small" quiet>{since[welcome.away]}</Text></div>
  <Rows label="While you were away" notes={rows} />
</Stack></Arrives>
