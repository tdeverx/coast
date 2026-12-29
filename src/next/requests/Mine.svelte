<!-- Everything you asked for, by what can be done about it. What was just asked for is on top, and for a few seconds it can be taken back. -->
<script lang="ts">
  import { Button, Empty, Rows, Stack, Waiting, type NoteContent } from 'coastal';
  import type { RequestEntry } from '#lib/media/request-pages.js';
  import { plays } from '../plays.svelte';
  import { shownOf } from '../titles';
  import type { Requests } from './requests.svelte';
  import { bumpOf, followed, groupsOf, isOut, lineOf, stageOf, whatOf } from './words';
  let { requests, go }: { requests: Requests; go: (to: string) => void } = $props();
  $effect(() => { void requests.read(); void requests.readFollows(); });
  const groups = $derived(groupsOf(requests.own ?? [], requests.fresh?.ids ?? [], requests.moves));
  const row = (one: RequestEntry, big: boolean): NoteContent => {
    const { name, wide } = shownOf(one.item), moves = requests.moves[one.id], stage = stageOf(one, moves), fresh = requests.fresh?.ids.includes(one.id), ends = fresh ? requests.fresh!.ends : undefined;
    const cancel = { text: `Cancel ${name}`, icon: 'close', tone: 'danger', run: () => void requests.cancel([one.id]) } as const;
    return {
      id: one.id, title: name, line: fresh ? `${whatOf(one)}. Asked just now` : lineOf(one, moves), art: wide || undefined, big, done: stage === 2 ? moves?.done : undefined, ends,
      open: isOut(one) ? undefined : () => go(`one:${one.id}`),
      actions: one.state === 'failed' ? [{ text: 'Ask again', run: () => void requests.again(one.id) }] : isOut(one) ? [{ text: 'Ask again', run: () => { requests.meant = { id: one.item.id, seasons: one.seasons.length ? one.seasons : undefined, sharp: one.is4k }; go(one.seasons.length ? `pick:${one.item.id}` : `ask:${one.item.id}`); } }]
        : stage === 3 ? [{ text: 'Play', tone: 'success', run: () => void plays.media(one.item.id) }]
        : fresh && stage === 0 ? [...(one.joined ? [] : [{ text: 'Change', run: () => go(`change:${one.id}`) }]), ends ? { text: 'Undo', icon: 'undo', runs: true, run: () => void requests.undo() } : { ...cancel, text: 'Cancel' }]
        : bumpOf(one, moves)?.can ? [{ text: 'Bump', run: () => void requests.bump(one.id) }, ...(stage === 0 ? [cancel] : [])]
        : stage === 0 ? [cancel] : undefined,
    };
  };
</script>

<Stack gap="section">
  {#if groups.length || requests.follows?.length}{#each groups as { name, all, big } (name)}<Rows label={name} named={name !== 'Now'} notes={all.map((one) => row(one, big))} />{/each}
    {#if requests.follows?.length}<Rows named label="Asks by itself" notes={requests.follows.map(({ item, mode }) => { const { name, wide } = shownOf(item); return { id: item.id, title: name, line: followed[mode].title, art: wide || undefined, open: () => go(`ask:${item.id}`), actions: [{ text: 'Stop', run: () => void requests.unfollow(item.id) }] }; })} />{/if}
  {:else if requests.failed}<Empty icon="warning" title="Your requests can’t be reached" line="Coast did not answer."><Button icon="retry" label="Try again" onclick={() => void requests.read()} /></Empty>
  {:else if requests.mine}<Empty icon="ticket" title="Nothing asked for" line="Find a movie or a show that isn’t here and press Request." />
  {:else}<Waiting as="tiles" many={3} />{/if}
</Stack>
