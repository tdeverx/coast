<!-- What waits for a yes, by who asked for it. A press on a poster opens it, and the button says yes to all of someone's at once. The last answer stands on top, and can be taken back for a moment. -->
<script lang="ts">
  import { Button, Card, Empty, Heads, Rows, Section, Stack, Text, Waiting } from 'coastal';
  import type { RequestEntry } from '#lib/media/request-pages.js';
  import { shownOf } from '../titles';
  import type { Requests } from './requests.svelte';
  import { many } from '../when';
  import { watchedSaid, whatOf } from './words';
  let { requests, go }: { requests: Requests; go: (to: string) => void } = $props();
  $effect(() => { void requests.readWaits(); });
  const people = $derived(requests.waits?.people ?? []), may = $derived(!!requests.waits?.may);
  let busy = $state<string>();
  /** What whoever looks can say yes to: everything, or what a profile in their home asked for. */
  const mine = (all: RequestEntry[]) => (may ? all : all.filter(({ home }) => home));
</script>

{#if requests.last}{@const { last } = requests}
  <Stack><Rows label="Answered" notes={[{ id: last.ids.join(), title: last.says, line: last.line || undefined, icon: last.no ? 'close' : 'check', tone: last.no ? 'danger' : 'success', ends: last.ends, actions: last.ends && [{ text: 'Undo', icon: 'undo', runs: true, run: () => void requests.takeBack() }] }]} /></Stack>
{/if}
{#each people as one (one.person.id)}{@const { person, requests: all } = one}{@const habit = watchedSaid(one)}{@const open = mine(all)}
  <Section title={person.name} list="cards">
    {#snippet says()}<Stack across gap="nest"><Heads faces={[{ name: person.name, art: person.avatar ?? undefined }]} /><Stack gap="tight"><Text role="title">{person.name}</Text>{#if habit}<Text quiet>{habit}</Text>{/if}</Stack></Stack>{/snippet}
    {#snippet end()}{#if open.length}<Button tinted tone="success" label={open.length > 1 ? `Approve all ${open.length}` : 'Approve'} busy={busy === person.id} disabled={!!busy} onclick={async () => { busy = person.id; try { await requests.answer(open, 'approve'); } finally { busy = undefined; } }} />{/if}{/snippet}
    {#each all as wanted (wanted.id)}{@const title = shownOf(wanted.item)}<Card name={title.name} art={title.talls} caption line={wanted.also ? `${many(wanted.also.length, 'other')} too` : wanted.bumped ? 'Bumped' : whatOf(wanted)} onclick={() => go(`answer:${wanted.id}`)} />{/each}
  </Section>
{:else}
  <Stack>{#if requests.failed}<Empty icon="warning" title="Requests can’t be reached" line="Coast did not answer."><Button icon="retry" label="Try again" onclick={() => void requests.readWaits()} /></Empty>
    {:else if requests.waits}<Empty icon="check" title="Nothing waits" line="Everyone has an answer." />{:else}<Waiting caption />{/if}</Stack>
{/each}
<Stack>
  {#if people.length && requests.waits?.why}<Text as="p" quiet>{requests.waits.why}</Text>{/if}
  <Rows label="Yours" notes={[{ id: 'yours', icon: 'ticket', title: 'Your requests', line: requests.own?.length ? `${requests.own.length} going on` : undefined, open: () => go('list') }]} />
</Stack>
