<!-- What waits because of an automation, what it asks, and how everyone stands. Goes under the first lines of the tab. -->
<script lang="ts">
  import { Cell, Cells, Empty, Rows, Section, Stack, type NoteContent } from 'coastal';
  import { asker } from '../ask.svelte';
  import type { Kept } from './kept.svelte';
  import { forAdmins, levels, levelWord, standsAt, watchedLine, when, why, type Held } from './words';
  let { kept }: { kept: Kept } = $props();
  const { all, view } = $derived(kept);
  const sooner = (one: Held) => { asker.now = { title: `Let ${one.title} go first?`, message: `It takes the turn of what ${one.name} asked for just before it.`, yes: 'Go first', run: () => void kept.held(one, 'sooner') }; };
  const held = $derived(view.held.map((one): NoteContent => ({ id: one.id, title: one.title, line: `${one.name}, ${why(one.why, one.retryAt)}`, art: one.art ?? undefined, faces: [{ name: one.name, art: one.avatar ?? undefined }], open: one.first ? undefined : () => sooner(one), actions: [
    { text: `Send ${one.title} now`, icon: 'check', tone: 'success', run: () => void kept.held(one, 'send') }, { text: `Decline ${one.title}`, icon: 'close', tone: 'danger', run: () => void kept.held(one, 'decline') }] })));
  const asked = $derived(view.asked.map((one): NoteContent => {
    const from = kept.one(one.automationId), yours = forAdmins(one, all);
    return { id: one.id, title: one.title, icon: 'bell', line: [from?.name, yours ? one.ends && `until ${when(one.ends).replace(/^(In|Any|Today|Tomorrow)/, (first) => first.toLowerCase())}` : 'theirs to answer'].filter(Boolean).join(', '),
      actions: yours ? [{ text: `Approve ${one.title}`, icon: 'check', tone: 'success', run: () => void kept.answer(one, true) }, { text: `Decline ${one.title}`, icon: 'close', tone: 'danger', run: () => void kept.answer(one, false) }] : undefined };
  }));
</script>

{#snippet none()}<Empty sky="clear" title="Nothing waits" line="Held requests and how everyone stands show up here." />{/snippet}

<Section title="Requests and standing" list instead={held.length || asked.length || view.standing.length ? undefined : none}>
  {#if held.length || asked.length}<Stack>
    {#if asked.length}<Rows named label="Questions" notes={asked} />{/if}
    {#if held.length}<Rows named label="Requests that wait" notes={held} />{/if}
  </Stack>{/if}
  {#if view.standing.length}<Cells title="How everyone stands">
    {#each view.standing as one (one.id)}
      {#snippet menu()}{#each levels as { value, label } (value)}<Cell {label} pressed={standsAt(one) === value} onclick={() => void kept.stand(one, value)} />{/each}{/snippet}
      <Cell icon="user" art={one.avatar ?? undefined} label={one.name} line={one.byHand ? `${watchedLine(one)}, set by hand` : watchedLine(one)} value={levelWord(standsAt(one))} onreset={one.byHand ? () => void kept.stand(one, null) : undefined} {menu} />
    {/each}
  </Cells>{/if}
</Section>
