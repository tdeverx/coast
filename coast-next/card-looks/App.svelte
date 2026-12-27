<!-- Every idea for a badge on the media card, each on a card of its own with its number. The button at the foot of the left side goes to any of them. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { Button, Card, Cell, Cells, Dock, Frame, Page, Section, Slider, Stack, Text, screen } from '../../coastal';
  import { changes, corners, groups, says, type Data, type Idea } from './badges';

  let far = $state(62), lit = $state<number>(), turned = $state(0);
  $effect(() => { const tick = setInterval(() => { turned++; }, 2600); return () => clearInterval(tick); }); // by hand: long enough to look at each

  const rows = $state<Record<string, Section>>({});
  const all = [...groups.map(({ title, line, all }) => ({ title, line, numbers: all.map(({ number, name, mine }) => ({ number, name, mine })) })), { title: changes.title, line: changes.line, numbers: changes.ways.map(({ number, name }) => ({ number, name, mine: false })) }];
  /** Brings its row up and its card into view, and lets it stand out until something else is pointed at. */
  const go = (number: number) => {
    const row = all.find(({ numbers }) => numbers.some((one) => one.number === number));
    if (!row) return;
    document.getElementById(row.line)?.scrollIntoView();
    rows[row.title]?.show(row.numbers.findIndex((one) => one.number === number));
    lit = number;
  };
  onMount(() => { const timer = setTimeout(() => go(Number(location.hash.slice(1))), 300); return () => clearTimeout(timer); }); // by hand: once every row has its height
  const point = (is: boolean) => { if (is) lit = undefined; };

  const withData = (data: Data): Idea[] => groups.flatMap(({ all }) => all.filter((one) => one.data === data));
  const told: { title: string; data: Data }[] = [{ title: says.part, data: 'part' }, { title: says.none, data: 'none' }, { title: says.has, data: 'has' }, { title: says.look, data: 'look' }];
  const none = () => {};
</script>

{#snippet jump()}
  {#each all as row (row.title)}
    {#snippet each()}{#each row.numbers as one (one.number)}<Cell label={`${one.number}. ${one.name}`} icon={one.mine ? 'star' : undefined} onclick={() => go(one.number)} />{/each}{/snippet}
    <Cell label={row.title} value={row.line} menu={each} />
  {/each}
{/snippet}
{#snippet menu()}<Cell icon="play" label="Play" onclick={none} /><Cell icon="bookmark" label="Keep for later" onclick={none} />{/snippet}
{#snippet drag()}<Stack across gap="nest">{#if !screen.phone}<Text quiet>Drag to fill them</Text>{/if}<Slider label="How full they are" bind:value={far} /></Stack>{/snippet}

{#snippet content()}
  <Page>
    {#each groups as group, i (group.title)}
      <Section title={group.title} mark={group.line} steps end={i ? undefined : drag} bind:this={rows[group.title]}>
        {#each group.all as one (one.number)}<Card caption name={`${one.number}. ${one.name}`} line={says[one.data]} art={one.art} shape={one.shape} badges={one.badges(far / 100)} {corners} as={lit === one.number ? 'near' : undefined} onpoint={point} {menu} onclick={none} />{/each}
      </Section>
    {/each}
    <Section title={changes.title} mark={changes.line} bind:this={rows[changes.title]}>
      {#each changes.ways as { number, by, name, art } (number)}<Card caption name={`${number}. ${name}`} {art} changes={by} badges={changes.on(turned)} {corners} as={lit === number ? 'near' : undefined} onpoint={point} onclick={none} />{/each}
    </Section>
    <Section title="Where it comes from" list>
      {#each told as { title, data } (data)}<Cells {title}>{#each withData(data) as one (one.number)}<Cell label={`${one.number}. ${one.name}`} line={one.from} long />{/each}</Cells>{/each}
    </Section>
  </Page>
{/snippet}
{#snippet panel()}<Dock at="left"><Button bare icon="layers" label="Every badge" menu={jump} /></Dock>{/snippet}

<Frame {content} toast={panel} />
