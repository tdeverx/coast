<!-- The A to Z jumper beside a long made-up library, as it was picked. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Card, Dock, Frame, Lazy, Letters, Marked, Page, Section, Segmented } from '../../coastal';
  import { lotsOf, marksOf, type Lot, type Order } from '../../src/next/library/sentence';
  import { artOf, titles } from './titles';

  const orders = [{ value: 'title', label: 'A to Z' }, { value: 'year', label: 'Year' }, { value: 'added', label: 'Newest' }, { value: 'stars', label: 'Stars' }];
  const read = () => { const by = location.hash.slice(1); return (orders.some(({ value }) => value === by) ? by : 'title') as Order; };
  let order = $state<Order>(untrack(read)), every = $state(true), at = $state<string>(), list = $state<ReturnType<typeof Lazy>>();
  $effect(() => { history.replaceState(null, '', `#${order}`); });

  const lots = $derived(lotsOf(titles, order, 'movie'));
  const marks = $derived(marksOf(lots, order).filter(({ none }) => every || !none));

  /** by hand: as Coast does it, so many of a group at once, and they take a moment to come */
  const part = 60, takes = 350;
  let here = $state.raw<Record<string, number>>({});
  const asked = new Set<string>();
  function ask({ key, ids }: Lot, many: number) {
    const id = `${order} ${key}`, name = `${id} ${many}`;
    if (asked.has(name)) return;
    asked.add(name);
    setTimeout(() => { here = { ...here, [id]: Math.min(ids.length, many) }; }, takes);
  }
  const near = (lot: Lot) => here[`${order} ${lot.key}`] ?? 0;
  const comes = (lot: Lot) => () => ask(lot, part);
</script>

<svelte:window onhashchange={() => { order = read(); }} />

{#snippet end()}<Segmented label="Order" options={orders} bind:value={() => order, (to) => { order = to as Order; at = undefined; scrollTo(0, 0); }} />{/snippet}
{#snippet content()}
  <Page>
    <Section title="Movies" {end} list="whole" shown={order}>
      <Letters label="Go to" {marks} {at} onto={(id) => { at = id; list?.show(id); }}>
        <Lazy bind:this={list} label="Movies" gap="section" items={lots} key={({ key }) => key} onat={(id) => (at = id)}>{#snippet children(lot)}
          {@const many = near(lot)}
          <div {@attach comes(lot)}><Marked mark={lot.mark} says={lot.says} many={lot.ids.length} art={artOf(lot.ids[0]!).wide} onend={many && many < lot.ids.length ? () => ask(lot, many + part) : undefined}>
            {#each lot.ids.slice(0, many) as id (id)}<Card name={titles.find((one) => one.id === id)!.name} art={artOf(id).tall} onclick={() => {}} />{/each}
          </Marked></div>
        {/snippet}</Lazy>
      </Letters>
    </Section>
  </Page>
{/snippet}
{#snippet bar()}
  <Dock at="top">{#snippet end()}
    {#if order === 'title'}<Button icon={every ? 'eye' : 'eyeOff'} label="Every letter" pressed={every} onclick={() => (every = !every)} />{/if}
  {/snippet}</Dock>
{/snippet}

<Frame {content} {bar} />
