<!-- The card's menu for every kind of title, in every state it has something else to say, tried as everyone who may use it. -->
<script lang="ts">
  import { Dock, Frame, Page, Section, Segmented } from '../../../coastal';
  import { called, roles, type Role } from '../can';
  import Picking from '../Picking.svelte';
  import { Picks } from '../picks.svelte';
  import Title from '../Title.svelte';
  import { mine } from '../yours.svelte';
  import { parts } from './cases';
  let role = $state<Role>('member'), list = $state.raw(parts[0]!.cases.slice(0, 5)), top: string | undefined = $state();
  const can = $derived(roles[role]), picks = new Picks();
  for (const { cases } of parts) for (const { title, yours } of cases) if (yours) mine.set(title.id, yours);
  const move = (at: number, by: -1 | 1) => { const next = [...list]; [next[at], next[at + by]] = [next[at + by]!, next[at]!]; list = next; };
</script>

{#snippet content()}
  <Page>
    {#each parts as { title, wide, cases } (title)}
      <Section {title}>{#each cases as { title: it, kind, away } (it.id)}<Title title={it} {kind} {wide} {away} {can} {picks} caption onopen={() => {}} featured={top === it.id} onfeature={() => (top = top === it.id ? undefined : it.id)} />{/each}</Section>
    {/each}
    <Section title="In a list you ordered">
      {#each list as { title: it, kind, away }, at (it.id)}<Title title={it} {kind} {away} {can} caption entry={{ first: !at, last: at === list.length - 1, onmove: (by) => move(at, by), onremove: () => (list = list.filter((one) => one.title.id !== it.id)) }} />{/each}
    </Section>
  </Page>
{/snippet}
{#snippet choose()}<Segmented label="Who is looking" options={Object.entries(called).map(([value, label]) => ({ value, label }))} bind:value={role} />{/snippet}
{#snippet bar()}<Dock at="top" start={choose} />{/snippet}
{#snippet toast()}<Picking {picks} />{/snippet}

<Frame {content} {bar} {toast} />
