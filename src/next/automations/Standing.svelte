<!-- What waits because of an automation, what it asks, and how everyone stands. A page of the sidebar. -->
<script lang="ts">
  import { Cell, Cells, Rows, Stack, type NoteContent } from 'coastal';
  import { asker } from '../ask.svelte';
  import type { Kept } from './kept.svelte';
  import Stands from './Stands.svelte';
  import { forAdmins, removes, when, why, type Asked, type Held } from './words';
  let { kept }: { kept: Kept } = $props();
  const { all, view } = $derived(kept);
  /** Whose line is open. */
  let open = $state<string>();
  const sooner = (one: Held) => { asker.now = { title: `Let ${one.title} go first?`, message: `It takes the turn of what ${one.name} asked for just before it.`, yes: 'Go first', run: () => void kept.held(one, 'sooner') }; };
  const held = $derived(view.held.map((one): NoteContent => ({ id: one.id, title: one.title, line: `${one.name}, ${why(one.why, one.retryAt)}`, art: one.art ?? undefined, faces: [{ name: one.name, art: one.avatar ?? undefined }], open: one.first ? undefined : () => sooner(one), actions: [
    { text: `Send ${one.title} now`, icon: 'check', tone: 'success', run: () => void kept.held(one, 'send') }, { text: `Decline ${one.title}`, icon: 'close', tone: 'danger', run: () => void kept.held(one, 'decline') }] })));
  const then = (at: string) => when(at).replace(/^(In|Any|Today|Tomorrow)/, (first) => first.toLowerCase());
  /** Files that are gone stay gone, so a yes is asked for twice, and keeping it stays possible until they are. */
  const remove = (one: Asked) => { asker.now = { title: `Remove ${one.title}?`, message: 'Its files are deleted in a few days, and that can’t be undone. Until then you can still keep it, and it stays when someone watches it.', yes: 'Remove', danger: true, run: () => void kept.answer(one, true) }; };
  const leaving = (one: Asked): NoteContent => ({ id: one.id, title: one.title, icon: 'trash', line: one.ends ? (one.yes ? `Goes ${then(one.ends)}` : `Keep or remove? Until ${then(one.ends)}`) : undefined, actions: [
    { text: `Keep ${one.title}`, icon: 'bookmark', tone: 'success', run: () => void kept.answer(one, false) }, ...(one.yes ? [] : [{ text: `Remove ${one.title}`, icon: 'trash' as const, tone: 'danger' as const, run: () => remove(one) }])] });
  const asked = $derived(view.asked.map((one): NoteContent => {
    if (removes(one, all)) return leaving(one);
    const from = kept.one(one.automationId), yours = forAdmins(one, all);
    return { id: one.id, title: one.title, icon: 'bell', line: [from?.name, yours ? one.ends && `until ${then(one.ends)}` : 'theirs to answer'].filter(Boolean).join(', '),
      actions: yours ? [{ text: `Approve ${one.title}`, icon: 'check', tone: 'success', run: () => void kept.answer(one, true) }, { text: `Decline ${one.title}`, icon: 'close', tone: 'danger', run: () => void kept.answer(one, false) }] : undefined };
  }));
</script>

<Stack>
  {#if asked.length}<Rows named label="Questions" notes={asked} />{/if}
  {#if held.length}<Rows named label="Requests that wait" notes={held} />{/if}
  {#if !asked.length && !held.length}<Cells label="Requests that wait"><Cell icon="check" label="Nothing waits" /></Cells>{/if}
  {#if view.standing.length}<Cells title="How everyone stands" message="What you set by hand goes before every automation. A limit of 0 is no limit.">
    {#each view.standing as one (one.id)}<Stands {one} {kept} bind:open={() => open === one.id, (on) => (open = on ? one.id : undefined)} />{/each}
  </Cells>{/if}
</Stack>
