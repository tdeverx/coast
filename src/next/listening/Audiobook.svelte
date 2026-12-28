<!-- The page of an audiobook that is no book Coast knows. One that is has the page of that book, so this one leads there. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { Button, Cell, Cells, Hero, Page, Section } from 'coastal';
  import type { BookChoice } from '#lib/audiobooks/link.server.js';
  import type { AudiobookAnswer } from '#lib/audiobooks/model.js';
  import { change } from '#lib/ui/client.js';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import { canOf } from '../card/menu/can';
  import { Asked } from '../makers/asked.svelte';
  import Lost from '../makers/Lost.svelte';
  import { told } from '../notes/told';
  import { plays } from '../plays.svelte';
  import Chapters from './Chapters.svelte';
  import { audiobookHero, listens } from './words';
  let { id, onname }: { id: string; /** Hears what it is about, for the name of the tab. */ onname?: (name: string) => void } = $props();
  const can = $derived(canOf(page.data)), admin = $derived(page.data.user?.role === 'admin'), revision = $derived(contentRevisionKey(page.data, ['tracking']));
  const asked = $derived.by(() => { const path = `audiobooks/${id}`; return untrack(() => new Asked<AudiobookAnswer>(path)); }), like = $derived.by(() => { const path = `audiobooks/${id}/books`; return untrack(() => new Asked<BookChoice[]>(path)); });
  $effect(() => { const mine = asked; void revision; untrack(() => void mine.load(mine.stage === 'ready')); return mine.stop; });
  const book = $derived(asked.answer), heard = $derived(plays.ears?.heard(id));
  $effect(() => {
    if (!book) return;
    const { title, workId } = book;
    if (workId) void goto(`/media/${workId}`, { replaceState: true }); else untrack(() => onname?.(title));
  });
  // Which book it is counts for everyone here, so only who runs Coast is asked.
  $effect(() => { if (!admin || !book || book.workId) return; const mine = like; untrack(() => { if (mine.stage !== 'ready') void mine.load(); }); return mine.stop; });
  let busy = $state(false);
  async function choose(externalId: string) {
    busy = true;
    try { const { workId } = await change<{ workId: string }>(`audiobooks/${id}/book`, { externalId }); await goto(`/media/${workId}`, { replaceState: true }); }
    catch (cause) { told.failed('That book', cause); }
    finally { busy = false; }
  }
</script>

{#snippet lost()}<Lost stage={asked.stage === 'ready' ? 'loading' : asked.stage} what="audiobook" onretry={() => asked.load()} />{/snippet}
{#snippet actions()}{#if book && can.play}<Button material="clear" icon={heard === 'now' ? 'pause' : 'headphones'} label={heard === 'now' ? 'Pause' : listens(book)} onclick={() => (heard ? plays.ears?.flip() : plays.listen(book))} />{/if}{/snippet}
{#snippet hero()}{#if book}<Hero titles={[audiobookHero(book)]} {actions} />{/if}{/snippet}

{#if book && !book.workId}
  <Page {hero}>
    <Chapters {book} can={can.play} />
    {#if like.answer?.length}
      <Section title="Which book is this?" list>
        <Cells label="Which book is this?">{#each like.answer as one (one.externalId)}<Cell icon="book" label={one.title} line={[one.by, one.year].filter(Boolean).join(', ') || undefined} disabled={busy} onclick={() => choose(one.externalId)} />{/each}</Cells>
      </Section>
    {/if}
  </Page>
{:else}<Page hero={lost} />{/if}
