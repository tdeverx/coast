<!-- 24. Every watch leaves a ticket. The stub of what you just saw is torn off in front of you, your stars go on it, and it joins the others of this week in your diary. -->
<script module lang="ts">
  export const idea = { group: 'Keeping it', name: 'A ticket for your diary', says: 'Every watch leaves a ticket. Your stars go on it, and it joins the others of this week.' };
</script>
<script lang="ts">
  import { Card, Rating, Stack, Stub, Text } from '../../../coastal';
  import { Back, Next, progress, type Now } from '../lib';
  let { now }: { now: Now } = $props();
  const it = $derived(now.it), days = ['Fri 1 Jan', 'Thu 31 Dec', 'Wed 30 Dec', 'Mon 28 Dec'];
</script>

<Back art={it.still} soft dark foot={false} />
<div class="page">
  <Stack gap="nest"><Text quiet>Ticket 214 of your year</Text><Text as="h2" role="hero">{now.stars ? `${now.stars} stars, and into the diary` : 'One for the diary'}</Text></Stack>
  <div class="ticket"><Stack center gap="gap">
    <Stub wide day="Sat 2 Jan, 22:40" line={it.kind === 'episode' ? `${it.line}, ${it.minutes} min` : `${it.minutes} min, on the big screen at home`} art={it.still}><Card shape="wide" caption="inside" name={it.kind === 'episode' ? `${it.title.name}: ${it.name}` : it.name} art={it.still} /></Stub>
    <div class="stars"><Rating label="Your rating" bind:value={now.stars} /></div>
  </Stack></div>
  <div class="foot">
    <Stack gap="nest"><Text quiet>This week</Text><div class="week">{#each progress.slice(0, 4) as one, i (one.id)}<Stub day={days[i]!} art={one.wide}><Card shape="wide" caption="inside" name={one.name} art={one.wide} /></Stub>{/each}</div></Stack>
    <Next {now} bare />
  </div>
</div>

<style>
  .page { position: absolute; inset: var(--top) var(--space-edge) var(--space-edge); display: grid; grid-template-rows: auto minmax(0, 1fr) auto; gap: var(--space-gap); }
  .ticket { display: grid; place-content: center; }
  .stars { zoom: 2; }
  .foot { display: flex; align-items: end; justify-content: space-between; gap: var(--space-gap); }
  .week { --size-card: calc(100svh * 0.12); display: flex; gap: var(--space-gap); }
</style>
