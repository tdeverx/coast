<!-- The A to Z jumper beside a long made-up library, every version by its number. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Card, Dock, Frame, Lazy, Letters, Marked, Page, Section, Segmented, Stack, Text, screen } from '../../coastal';
  import { lotsOf, marksOf, type Lot, type Order } from '../../src/next/library/sentence';
  import { artOf, titles } from './titles';

  /** 1 is all of them, the others each change one thing about it. */
  const versions = [{ value: '1', label: '1' }, { value: '2', label: '2' }, { value: '3', label: '3' }, { value: '4', label: '4' }];
  const names: Record<string, string> = { 1: 'All of them', 2: 'A few, flowing', 3: 'Only while you scroll', 4: 'With a large one beside it' };
  const orders = [{ value: 'title', label: 'A to Z' }, { value: 'year', label: 'Year' }, { value: 'added', label: 'Newest' }, { value: 'stars', label: 'Stars' }];
  const read = () => { const [n, by] = location.hash.slice(1).split('-'); return { n: names[n!] ? n! : '1', by: (orders.some(({ value }) => value === by) ? by : 'title') as Order }; };
  let version = $state(untrack(read).n), order = $state<Order>(untrack(read).by), every = $state(true), at = $state<string>(), list = $state<ReturnType<typeof Lazy>>();
  $effect(() => { history.replaceState(null, '', `#${version}-${order}`); });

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

<svelte:window onhashchange={() => { ({ n: version, by: order } = read()); }} />

{#snippet end()}<Segmented label="Order" options={orders} bind:value={() => order, (to) => { order = to as Order; at = undefined; scrollTo(0, 0); }} />{/snippet}
{#snippet content()}
  <Page>
    <Section title="Movies" {end} list="whole" shown={order}>
      <Letters label="Go to" {marks} {at} onto={(id) => { at = id; list?.show(id); }} few={version === '2'} hides={version === '3'} large={version === '4'}>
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
  <Dock at="top">{#snippet start()}<Stack across>
    <Segmented label="Version" options={versions} bind:value={version} />
    {#if !screen.narrow}<Text>{names[version]}</Text>{/if}
  </Stack>{/snippet}{#snippet end()}
    {#if order === 'title'}<Button icon={every ? 'eye' : 'eyeOff'} label="Every letter" pressed={every} onclick={() => (every = !every)} />{/if}
  {/snippet}</Dock>
{/snippet}

<Frame {content} {bar} />
