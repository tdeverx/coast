<!-- A friend's page in the hub: what they are on, watching something together, and what they did lately. The title above it leads to their whole profile. -->
<script lang="ts">
  import { Cell, Cells, Rows, Stack, Switch, type NoteContent } from '../../coastal';
  import { from } from '../for-you/media';
  import type { Going } from '../hub-rows/going.svelte';
  import { goingOf } from '../progress/titles';
  import type { Friends, Known } from './friends.svelte';
  let { friend, friends, going, whole, ongone }: {
    friend: Known; friends: Friends; going: Going;
    /** Where their profile is, when no title over this says whose it is and leads there. */
    whole?: string;
    /** They are no longer a friend. */
    ongone: () => void;
  } = $props();
  let choosing = $state(false);
  const { doing, name, note, status, seen, match } = $derived(friend), inside = $derived(going.inside);
  const how = $derived(seen ?? status?.label ?? '');
  /** What is between the two of you comes first: an invite, or a party you are both in. */
  const party = $derived(going.about(name));
  /** The same row as in the list, but here it is about the title: whose it is stands over it. */
  const now = $derived<NoteContent>(party ? { ...party, id: note.id, faces: note.faces } : whole ? { ...note, open: undefined } : { ...note, open: undefined, title: doing?.name ?? how, line: !doing ? `${match}% match` : [how, doing.left && `${doing.left} min left`].filter(Boolean).join(', ') });
  /** The party you are in first, then what you are in the middle of. */
  const titles = $derived.by(() => {
    const party = from(0).filter(({ id }) => id === inside?.film && !inside.with.includes(name)), rest = from(0).filter((title) => goingOf(title).facts.left && title.id !== inside?.film);
    return [...party, ...rest].slice(0, 5);
  });
</script>

<Stack>
  <Rows label={`What ${name} is on`} notes={[now]} />
  <Cells label={`You and ${name}`}>
    {#if whole}<Cell icon="user" label="Profile" opens href={whole} />{/if}
    <Cell icon="party" label="Watch together" bind:open={choosing}>
      {#snippet details()}{#each titles as { id: film, name: title, wide } (film)}<Cell art={wide} label={title} line={film === inside?.film ? 'Your party' : `${goingOf({ id: film }).facts.left} min left`} onclick={() => { going.invite(film, name); choosing = false; }} />{/each}{/snippet}
    </Cell>
    <Cell icon="pin" label="Pin to the top"><Switch bind:on={() => friends.pinned(friend), () => friends.pin(friend)} /></Cell>
    {#if doing}<Cell icon="heart" label="Match" value={`${match}%`} />{/if}
  </Cells>
  {#if friend.lately.length}<Cells title="Lately">{#each friend.lately as one (one.id)}<Cell art={one.art} label={one.name} line={one.line} />{/each}</Cells>{/if}
  <Cells label="More"><Cell icon="minus" label="Remove friend" danger onclick={() => friends.remove(friend, ongone)} /></Cells>
</Stack>
