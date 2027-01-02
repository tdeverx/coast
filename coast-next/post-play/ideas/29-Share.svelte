<!-- 29. What you just saw, as a card to send: its picture, your stars and a word of yours. To one friend, to your club, or out to Discord, in one press each. -->
<script module lang="ts">
  export const idea = { group: 'With other people', name: 'A card to send', says: 'What you just saw as a card with your stars and a word, to send to a friend, your club or Discord.' };
</script>
<script lang="ts">
  import { Avatar, Button, Cell, Cells, Rating, Stack, Text, Title } from '../../../coastal';
  import { Back, Next, Pic, friends, you, type Now } from '../lib';
  let { now }: { now: Now } = $props();
  const it = $derived(now.it), words = ['Watch this', 'No spoilers, but', 'We need to talk', 'Skip it'];
  let word = $state(words[0]!), sent = $state<string[]>([]);
  const send = (to: string) => { sent = sent.includes(to) ? sent.filter((one) => one !== to) : [...sent, to]; };
</script>

<Back art={it.still} soft dark foot={false} />
<div class="page">
  <Stack gap="gap"><Stack gap="nest"><Text quiet>{it.name}</Text><Text as="h2" role="hero">Tell someone</Text></Stack>
    <div class="stars"><Rating label="Your rating" bind:value={now.stars} /></div>
    <Stack across="wrap" gap="nest">{#each words as one (one)}<Button label={one} pressed={word === one} onclick={() => { word = one; }} />{/each}</Stack>
  </Stack>
  <div class="card" data-corner>
    <Pic art={it.still} fill />
    <div class="on"><Stack gap="nest"><Stack across gap="nest"><Avatar name={you.name} art={you.art} /><Stack gap="tight"><Text>{word}</Text><Text role="small" quiet>Morgan, just now</Text></Stack></Stack><div class="name"><Title as="h3" name={it.title.name} logo={it.title.logo} /></div>{#if it.kind === 'episode'}<Text role="title">{it.name}</Text>{/if}<Text counts>{now.stars ? `${now.stars} of 5 stars` : 'No stars yet'}</Text></Stack></div>
  </div>
  <div class="to"><Cells title="Send it to">
    {#each friends.slice(0, 3) as { name, art } (name)}<Cell {art} label={name} pressed={sent.includes(name)} onclick={() => send(name)} />{/each}
    <Cell icon="friends" label="Sci-fi Sundays" line="Your club, 6 people" pressed={sent.includes('club')} onclick={() => send('club')} />
    <Cell icon="chat" label="Discord" line="As your status" pressed={sent.includes('discord')} onclick={() => send('discord')} />
    <Cell icon="copy" label="Copy the picture" onclick={() => {}} />
  </Cells></div>
</div>
<div class="foot"><Next {now} /></div>

<style>
  .page { position: absolute; inset: var(--mini-high) var(--space-edge) calc(var(--space-edge) + var(--size-card) * 0.5); display: grid; grid-template-columns: minmax(0, 1fr) auto var(--size-panel); align-items: center; gap: var(--space-section); }
  .stars { zoom: 1.6; }
  .card { --corner: var(--radius); --side: var(--size-panel); position: relative; width: var(--size-panel); height: calc(var(--size-panel) * 1.4); overflow: hidden; }
  .on { position: absolute; inset: auto 0 0; padding: var(--space-gap); background: linear-gradient(transparent, var(--canvas)); }
  .name { max-width: var(--width-half); }
  .foot { position: absolute; inset: auto auto var(--space-edge) var(--space-edge); }
</style>
