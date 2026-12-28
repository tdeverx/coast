<!-- The page of a book, or of a series of comics. Its series stands in the order to read it, and another of it comes up at the top when it is pressed. A book has its audiobook on the same page. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Card, Cell, Cells, Hero, Page, Section, clock } from '../../coastal';
  import { friends } from '../friends/who';
  import { useCore } from './core.svelte';
  import { bookHero, runHero } from './heroes';
  import { bookOf, books, chapterIn, chaptersOf, issuesOf, nextIn, placeOf, read, reading, runOf, runs, seriesOf, workBook, workRun, type Work as Shown } from './media';
  import { usePlays } from './plays.svelte';
  import Work from './Work.svelte';
  let { as, id }: { as: 'book' | 'comic'; id?: string } = $props();
  const core = useCore(), plays = usePlays(), covered = $derived(plays.playback.whole);
  const own = $derived(bookOf(id)), run = $derived(runOf(id)), issues = $derived(issuesOf(run)), next = $derived(nextIn(run));
  let chosen = $state<string>(), page = $state<ReturnType<typeof Page>>(), row = $state<ReturnType<typeof Section>>();
  $effect(() => { void id; untrack(() => { chosen = undefined; }); });
  const book = $derived(chosen ? bookOf(chosen) : own), issue = $derived(issues.find((one) => one.id === chosen) ?? issues[next - 1]!), on = $derived(plays.of(book.id));
  const parts = $derived<Shown[]>(as === 'book' ? seriesOf(own).map((one) => workBook(one, one.page ? placeOf(one) : String(one.year))) : issues.map((one) => ({ id: one.id, kind: 'comic', name: `Issue ${one.number}`, line: one.number < next ? 'Read' : one.number === next ? (next > 1 ? 'Page 9 of 22' : 'Start here') : one.arc || String(one.year), art: one.art ?? run.art, done: one.number < next })));
  const top = $derived(as === 'book' ? book.id : issue.id);
  const choose = (which: string) => { chosen = which; page?.top(); };
  $effect(() => { const to = core.look; if (to !== undefined) untrack(() => row?.show(to)); });
  const verb = $derived(as === 'book' ? (reading(book) ? 'Read on' : read(book) ? 'Read again' : 'Read') : issue.number < next ? 'Read again' : issue.number === next && next > 1 ? 'Read on' : 'Read');
  const after = $derived(as === 'book' ? books.filter((one) => one.id !== own.id && (!own.series || one.series !== own.series) && !read(one)).slice(0, 10).map((one) => workBook(one)) : runs.filter((one) => one.id !== run.id).map((one) => workRun(one)));
  const facts = $derived(as === 'book' ? [['Written by', book.by], ['Published', String(book.year)], ['Length', `${book.pages} pages, ${book.hours} hours to listen to`]] : [['Began', String(issues[0]!.year)], ['Length', `${issues.length} issues`]]);
</script>

{#snippet actions()}
  <Button material="clear" icon="book" label={verb} onclick={() => {}} />
  {#if as === 'book'}<Button material="clear" icon={on === 'now' ? 'pause' : 'headphones'} label={on === 'now' ? 'Pause' : reading(book) ? 'Listen on' : 'Listen'} onclick={() => plays.press(book.id, () => plays.listen(book, chapterIn(book), true))} />{/if}
  <Button bare material="none" icon="bookmark" label="Later" onclick={() => {}} />
  {#if chosen}<Button bare material="none" icon="close" label={`Back to ${as === 'book' ? own.name : `issue ${next}`}`} onclick={() => (chosen = undefined)} />{/if}
{/snippet}
{#snippet hero()}<Hero {covered} {actions} titles={[as === 'book' ? bookHero(book, on === 'now') : { ...runHero(run, issue), id: issue.id }]} />{/snippet}

<Page {hero} bind:this={page}>
  {#if parts.length > 1}<Section title="In order" bind:this={row} at={as === 'comic' ? Math.max(0, next - 2) : 0} steps>{#each parts as work (work.id)}<Work {work} here={work.id === top && !!chosen} onopen={() => choose(work.id)} />{/each}</Section>{/if}
  {#if as === 'book'}<Section title="To listen to" list><Cells label="Chapters">{#each chaptersOf(book) as { number, title, minutes }, i (`${book.id} ${number}`)}<Cell {number} label={title} value={clock(minutes * 60)} plays={plays.of(book.id, i)} onclick={() => plays.press(book.id, () => plays.listen(book, i), i)} />{/each}</Cells></Section>{/if}
  <Section title="Friends who read it" steps>{#each friends.slice(0, 5) as { name, art }, i (name)}<Card shape="circle" caption {name} {art} line={['Reading it now', 'Finished it', 'Finished it', 'Just started', 'Wants to read it'][i]} onclick={() => {}} />{/each}</Section>
  <Section title={as === 'book' ? 'When this one is done' : 'More to read'} steps>{#each after as work (work.id)}<Work {work} />{/each}</Section>
  <Section title="About" list><Cells label="Details">{#each facts as [label, value] (label)}<Cell label={label!} line={value} long />{/each}</Cells></Section>
</Page>
