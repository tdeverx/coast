<!-- A friend in the sidebar: what they are on, large, with the way in. What they told lately in their own words, and what is between the two of you. -->
<script lang="ts">
  import { Cell, Cells, Profile, Rows, Stack, Switch, type NoteContent } from '../../coastal';
  import type { Hub } from '../hub/sidebar.svelte';
  import { NOW, evening, posts, wordsOf } from './feed';
  import type { Does } from './ideas';
  import { one, wideOf } from './pool';
  import type { Told } from './told.svelte';
  let { name, hub, told, does }: { name: string; hub: Hub; told: Told; does: Does } = $props();
  const known = $derived(hub.friends.all.find((friend) => friend.name === name)), on = $derived(evening.find((one) => one.name === (name === 'Devi' ? 'Joss' : name))?.all.at(-1));
  const lately = $derived(posts.filter(({ who }) => who.includes(name)).slice(0, 3)), open = $derived(known?.how === 'open'), joined = $derived(does.joined(name));
  /** What the two of you have in common, each with what to do about it. */
  const between: Record<string, { same?: [id: string, line: string]; both?: string; apart?: [id: string, line: string]; kept?: [many: number, what: string] }> = {
    Mira: { same: ['lanterns', 'Episode 7, you are at 3'], both: 'wildwood', apart: ['black-mirror', '3 stars, you gave 5'], kept: [14, 'Movie Sundays'] },
    Joss: { same: ['lanterns', 'Episode 6, you are at 3'], both: 'practical-magic', apart: ['love-death-robots', '5 stars, you gave 2'], kept: [14, 'Movie Sundays'] },
    Devi: { same: ['the-gilded-age', 'Done, you are 2 behind'], both: 'puss-in-boots', kept: [6, 'Parties'] },
    Ana: { same: ['agatha-all-along', 'Both at episode 2'], both: 'encanto', kept: [9, 'Shows'] },
    Theo: { both: 'wildwood', kept: [6, 'Parties'] }, Wren: { same: ['lanterns', 'Episode 2, you are at 3'], both: 'casper', apart: ['the-mummy-returns', '3 stars, you gave 5'] },
  };
  const ours = $derived(between[name] ?? {}), same = $derived(ours.same);
  /** What they are on, and where you are in it if it is yours too. */
  const now = $derived<NoteContent | undefined>(on && { id: `on ${name}`, big: 'tall', title: on.title.name, line: same && same[0] === on.title.id ? same[1] : on.line, art: wideOf(on.title), done: (NOW - on.at) / on.minutes, open: () => does.open(on.title.id), actions: [{ text: joined ? (open ? 'You’re in' : 'Asked') : open ? 'Join' : 'Ask to join', tone: 'success', run: () => does.join(name) }] });
</script>

{#if known}
  <Stack>
    <Profile {name} art={known.art} status={known.status} pinned={hub.friends.pinned(known)} line={known.seen} href="#profile" />
    {#if now}<Rows label={`What ${name} is on`} notes={[now]} />{/if}
    <Cells title="Between you">
      {#if ours.same && ours.same[0] !== on?.title.id}{@const title = one(ours.same[0])}<Cell art={wideOf(title)} label={title.name} line={ours.same[1]} opens onclick={() => does.open(title.id)} />{/if}
      {#if ours.both}{@const title = one(ours.both)}<Cell art={wideOf(title)} label={title.name} line="You both want to see this" opens onclick={() => does.open(title.id)} />{/if}
      {#if ours.apart}{@const title = one(ours.apart[0])}<Cell art={wideOf(title)} label={title.name} line={ours.apart[1]} opens onclick={() => does.open(title.id)} />{/if}
      {#if ours.kept}<Cell icon="party" label={`${ours.kept[1]} together`} value={String(ours.kept[0])} />{/if}
      <Cell icon="heart" label="Match" value={`${known.match}%`} />
    </Cells>
    {#if lately.length}<Cells title="Lately">{#each lately as post (post.id)}{@const words = wordsOf(post)}<Cell art={wideOf(post.title)} label={post.title.name} long line={words ? `“${words}”` : post.did} value={told.answers(post).length ? String(told.answers(post).length) : undefined} opens onclick={() => does.talk(post)} />{/each}</Cells>{/if}
    <Cells label="More"><Cell icon="pin" label="Pin to the top"><Switch bind:on={() => hub.friends.pinned(known), () => hub.friends.pin(known)} /></Cell></Cells>
  </Stack>
{/if}
