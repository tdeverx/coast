<!-- 25. What this one watch did to your numbers: how far into the show you are, the nights in a row, your week, and what it moved in your taste. Four numbers, said large, and nothing to do but read them. -->
<script module lang="ts">
  export const idea = { group: 'Keeping it', name: 'What that just did', says: 'What this one watch did to your numbers: the show, your nights in a row, your week, your taste.' };
</script>
<script lang="ts">
  import { Bars, Rating, Stack, Text } from '../../../coastal';
  import { Back, Next, Pic, shelf, type Now } from '../lib';
  let { now }: { now: Now } = $props();
  const it = $derived(now.it), week = [0.3, 0.55, 0, 0.8, 0.45, 0.6, 1], days = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  const bars = week.map((much, i) => ({ id: `day-${i}`, label: `${days[i]}, ${Math.round(much * 170)} minutes`, short: days[i]!, art: shelf[i + 3]!.tall, much }));
  const show = $derived(it.kind === 'episode');
</script>

<Back art={it.still} soft dark foot={false} />
<div class="page">
  <Stack gap="nest"><Text quiet>{it.name} is in your diary</Text><Text as="h2" role="hero">What that just did</Text></Stack>
  <div class="four">
    <div class="one"><div class="well"><div class="ring" style:--done={show ? 0.5 : 0.4}><Pic shape="square" art={it.title.tall} /></div></div><Stack gap="tight"><Text as="p" role="hero" counts>{show ? '3 of 6' : '2 of 5'}</Text><Text>{show ? 'Half of season 1' : 'Of The Avengers, in order'}</Text><Text role="small" quiet>{show ? '2h 9m in, 2h 31m to go' : '4h 44m in, about 8 hours to go'}</Text></Stack></div>
    <div class="one"><div class="well nights">{#each [1, 2, 3, 4, 5, 6] as n (n)}<i class:on={n <= 5}></i>{/each}</div><Stack gap="tight"><Text as="p" role="hero" counts>5 nights</Text><Text>In a row, your longest since November</Text><Text role="small" quiet>Tomorrow makes six</Text></Stack></div>
    <div class="one"><div class="well"><Bars label="Your week" {bars} /></div><Stack gap="tight"><Text as="p" role="hero" counts>9h 42m</Text><Text>This week, most of it tonight</Text><Text role="small" quiet>An hour more than last week</Text></Stack></div>
    <div class="one"><div class="well shares"><i style:flex="31"></i><i style:flex="24"></i><i style:flex="18"></i><i style:flex="27"></i></div><Stack gap="tight"><Text as="p" role="hero" counts>31%</Text><Text>Of your month is sci-fi now</Text><Text role="small" quiet>Two points up, drama gave way</Text></Stack></div>
  </div>
  <div class="foot"><Stack across gap="nest"><Text quiet>Your stars count too</Text><Rating label="Your rating" bind:value={now.stars} /></Stack><Next {now} bare /></div>
</div>

<style>
  .page { position: absolute; inset: var(--top) var(--space-edge) var(--space-edge); display: grid; grid-template-rows: auto minmax(0, 1fr) auto; gap: var(--space-gap); }
  .four { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); align-content: center; gap: var(--space-section); }
  .one { display: grid; gap: var(--space-gap); }
  .well { display: flex; align-items: end; height: var(--size-dial); }
  .ring { width: var(--size-dial); padding: var(--space-nest); border-radius: var(--radius-round); background: conic-gradient(var(--ink) calc(var(--done) * 1turn), var(--fill-ahead) 0); }
  .ring :global(.pic) { --corner: var(--radius-round); border-radius: var(--radius-round); }
  .nights { gap: var(--space-nest); }
  .nights i { flex: 1; height: 100%; border-radius: var(--radius-round); background: var(--fill-ahead); }
  .nights .on { background: var(--ink); }
  .shares { gap: var(--space-tight); align-items: stretch; }
  .shares i { border-radius: var(--space-nest); background: var(--fill-ahead); }
  .shares i:first-child { background: var(--ink); }
  .foot { display: flex; align-items: center; justify-content: space-between; gap: var(--space-gap); }
</style>
