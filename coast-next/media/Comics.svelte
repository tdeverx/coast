<!-- Comics. `run`: a series, one issue after the other. `every`: all of them, with the gaps. `order`: how to read more than one series. -->
<script lang="ts">
  import { Button, Card, Deck, Hero, Page, Section, Segmented, Strip, Text, Way } from '../../coastal';
  import { arcs, comic, issues as every, nextIssue, others, run, runs, special, type Issue } from './data';
  import type { Does } from './ideas';
  let { as, does, covered = false }: { as: 'run' | 'every' | 'order'; does: Does; covered?: boolean } = $props();
  const none = () => {};
  const have = every.filter(({ art }) => art), missing = every.filter(({ art }) => !art);
  /** The issue that is on top. */
  let on = $state(every[nextIssue - 1]!.id), asked = $state<string[]>([]), which = $state('all'), page = $state<ReturnType<typeof Page>>();
  const issue = $derived(every.find(({ id }) => id === on)!), done = (one: Issue) => one.number > 0 && one.number < nextIssue;
  const says = (one: Issue) => (one.number ? `${one.arc}, ${one.name.toLowerCase()}` : one.name);
  const shown = (which: string) => every.filter((one) => which === 'all' || (which === 'missing' ? !one.art : one.art && !done(one)));
  const ask = (id: string) => { asked = asked.includes(id) ? asked.filter((one) => one !== id) : [...asked, id]; };
</script>

{#if as === 'run'}
  {#snippet actions()}<Button material="clear" icon="comic" label={issue.number === nextIssue ? 'Read on' : 'Read this one'} onclick={() => does.go(6)} /><Button bare material="none" icon="check" label="Mark as read" onclick={none} /><Button bare material="none" icon="more" label="More" onclick={none} />{/snippet}
  {#snippet hero()}<Hero {covered} {actions} titles={[{ id: issue.id, name: run.name, cover: { art: issue.art ?? run.art, as: 'comic' }, tint: issue.tint ?? undefined, path: `Issue ${issue.number}`, facts: [says(issue), String(issue.year), '22 pages'], note: done(issue) ? 'You read this one' : issue.number === nextIssue ? 'Page 9 of 22' : 'Not read yet' }]} />{/snippet}
  <Page {hero} bind:this={page}>
    {#each arcs as { name, issues } (name)}
      <Section title={name} steps>{#each issues.filter(({ art }) => art) as one (one.id)}<Strip name={`Issue ${one.number}`} line={done(one) ? 'Read' : one.name} short={String(one.number)} art={one.art!} open={on === one.id}>
        {#snippet children(picture)}<Card shape="wide" slim={on !== one.id} name={says(one)} {picture} onclick={() => { if (on === one.id) does.go(6); else { on = one.id; page?.top(); } }} />{/snippet}
      </Strip>{/each}</Section>
    {/each}
    <Section title="More to read" steps>{#each runs.filter(({ name }, i) => name !== run.name && runs.findIndex((other) => other.name === name) === i) as one (one.id)}<Card name={one.name} art={one.art} onclick={none} />{/each}</Section>
  </Page>
{:else if as === 'every'}
  {#snippet head()}<Text role="title">{run.name}</Text>{/snippet}
  {#snippet end()}<Segmented label="Which" options={[{ value: 'all', label: `All, ${every.length}` }, { value: 'new', label: `Not read, ${have.filter((one) => !done(one)).length}` }, { value: 'missing', label: `Missing, ${missing.length}` }]} bind:value={which} />{/snippet}
  <Page>
    <Section title={run.name} says={head} {end} list="cards" shown={which}>{#snippet children(which)}{#each shown(which) as one (one.id)}
      {#if one.art}<Card name={`Issue ${one.number}`} art={one.art} caption line={says(one)} badges={done(one) ? [{ id: 'done', label: 'Read', icon: 'check', bare: true }] : one.number === nextIssue ? [{ id: 'at', label: 'Page 9', tone: 'info' }] : []} corners={{ 'top-right': ['done', 'at'] }} onclick={() => does.go(4)} />
      {:else}<Card name={says(one)} icon={asked.includes(one.id) ? 'clock' : 'plus'} caption line={asked.includes(one.id) ? 'Asked for' : 'Missing, ask for it'} onclick={() => ask(one.id)} />{/if}
    {/each}{/snippet}</Section>
    <Section title="Your other series" foot steps>{#each runs.filter(({ name }, i) => name !== run.name && runs.findIndex((other) => other.name === name) === i) as one, i (one.id)}<Deck as="stack" name={one.name} line={`${[6, 5, 1, 13, 4, 6, 6][i] ?? 4} issues`} many={[6, 5, 1, 13, 4, 6, 6][i] ?? 4} arts={[one.art, ...others.map(({ art }) => art!).slice(i % 3)]} onclick={() => does.go(4)} />{/each}</Section>
  </Page>
{:else}
  {@const after = every.slice(8, 11)}
  {#snippet card(one: Issue, line: string)}<Card name={says(one)} art={one.art ?? run.art} caption {line} badges={done(one) ? [{ id: 'done', label: 'Read', icon: 'check', bare: true }] : []} corners={{ 'top-right': ['done'] }} onclick={() => does.go(4)} />{/snippet}
  <Page>
    <Section title="The order to read them in" size="large" high={2} steps>
      <Way spans on="next">{@render card(every[4]!, 'Start here')}</Way>
      <Way spans on="apart">{@render card(every[5]!, 'Then this one')}</Way>
      <Way on="together">{@render card(every[6]!, 'The main story')}</Way>
      <Way>{@render card(special, 'On the side, can be skipped')}</Way>
      <Way spans on="next">{@render card(every[7]!, 'Both come together here')}</Way>
      {#each after as one, i (one.id)}<Way spans on={i < after.length - 1 ? 'next' : undefined}>{@render card(one, i === after.length - 1 ? 'The end' : 'Next')}</Way>{/each}
    </Section>
    <Section title="Another order starts here" steps>{#each [...others, { id: 'light', name: comic.name, arc: comic.name, number: 1, year: 2026, art: comic.art, tint: null }] as one (one.id)}<Card name={one.name} art={one.art!} onclick={none} />{/each}</Section>
  </Page>
{/if}
