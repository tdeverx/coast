<!-- What someone noticed about a title: they open a kind and press it, and that is all there is to it. What others told already stands on top, and one caught while it played has its moment with it. -->
<script lang="ts">
  import { Button, Cell, Cells, Empty, Field, Rows, Stack, Waiting, clock, type NoteContent } from 'coastal';
  import { aboutsOf, ownWords, saysOf, shortWhere, wordsLength, type ReportEntry } from '#lib/reports/model.js';
  import { shownOf } from '../titles';
  import type { Reports } from './reports.svelte';
  import { icons, manyOf, partOf } from './words';
  let { id, reports, onsent }: { id: string; reports: Reports; onsent: () => void } = $props();
  const about = $derived(reports.abouts[id]), caught = $derived(reports.caught?.id === id ? reports.caught : undefined), title = $derived(about && shownOf(about.item));
  let words = $state(''), picked = $state<string>(), busy = $state(false), shift = $state(0);
  const where = $derived(about?.wheres.find((one) => one.id === picked) ?? about?.wheres[0]);
  /** Only the very episode or movie has one. */
  const moment = $derived(caught && about && (!where || where.id === id) ? Math.max(0, caught.moment + shift) : undefined);
  const send = async (kind: ReturnType<typeof aboutsOf>[number]['id'], sign: string) => {
    if (busy) return;
    busy = true;
    try { if (await reports.send({ id: where?.id ?? id, about: kind, sign, words: words.trim() || undefined, moment })) onsent(); } finally { busy = false; }
  };
  const known = (one: ReportEntry): NoteContent => ({
    id: one.id, title: [saysOf(one), shortWhere(one)].filter(Boolean).join(', '), line: one.mine ? 'You’ll hear when it’s fixed' : manyOf(one), icon: one.people.length ? undefined : 'flag',
    faces: one.people.length ? one.people.map(({ name, avatar }) => ({ name, art: avatar ?? undefined })) : undefined,
    actions: [one.mine ? { text: 'Not me', run: () => void reports.join(one, id) } : { text: 'Me too', tone: 'success', run: () => void reports.join(one, id) }],
  });
</script>

<Stack>
  {#if about && title}
    {#if about.known.length}<Rows named label="Told already" notes={about.known.map(known)} />{/if}
    {#if moment !== undefined}
      <Rows label="The moment" notes={[{ id: 'moment', big: true, title: title.name, line: `At ${clock(moment)}`, art: (shift ? undefined : caught?.still) ?? (title.wide || undefined) }]} />
      <Stack across gap="nest" center><Button icon="rewind" label="10 seconds" disabled={!moment} onclick={() => (shift = Math.max(-caught!.moment, shift - 10))} /><Button icon="forward" label="30 seconds" onclick={() => (shift += 30)} /></Stack>
    {/if}
    <Cells label="What did you notice?">{#each aboutsOf(about.category) as { id: kind, name, signs } (kind)}<Cell icon={icons[kind]} label={name} opens={false}>{#snippet details()}{#each signs as sign (sign.id)}<Cell label={sign.name} disabled={busy} onclick={() => void send(kind, sign.id)} />{/each}{#if kind === 'other'}<Cell label="What I wrote" disabled={busy || !words.trim()} onclick={() => void send(kind, ownWords)} />{/if}{/snippet}</Cell>{/each}</Cells>
    <Cells label="More about it">
      {#if where && about.wheres.length > 1}<Cell icon="tv" label="Where" value={partOf(where)}>{#snippet menu()}{#each about.wheres as one (one.id)}<Cell label={partOf(one)} pressed={one.id === where.id} onclick={() => (picked = one.id)} />{/each}{/snippet}</Cell>{/if}
      <Cell icon="chat" label="Own words"><Field bind:value={words} placeholder="Optional" length={wordsLength} /></Cell>
    </Cells>
  {:else if reports.failed}<Empty icon="warning" title="This can’t be reported now" line="Coast did not answer."><Button icon="retry" label="Try again" onclick={() => void reports.about(id)} /></Empty>
  {:else}<Waiting as="tiles" many={3} />{/if}
</Stack>
