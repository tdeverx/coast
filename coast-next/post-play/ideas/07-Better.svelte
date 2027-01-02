<!-- 7. No number at all: which did you like more, this or that? Three answers put it in its place among what you rated, and the stars follow from there. -->
<script module lang="ts">
  export const idea = { group: 'Rating it', name: 'This or that', says: 'Which did you like more? Three answers put it in its place among yours, and the stars follow.' };
</script>
<script lang="ts">
  import { Button, Stack, Swap, Text } from '../../../coastal';
  import { Back, Next, Pic, shelf, type Now } from '../lib';
  let { now }: { now: Now } = $props();
  const it = $derived(now.it), ranked = shelf.slice(8, 15);
  let low = $state(0), high = $state(ranked.length), asked = $state(0);
  const done = $derived(asked >= 3 || low >= high), mid = $derived(Math.floor((low + high) / 2)), other = $derived(ranked[Math.min(mid, ranked.length - 1)]!);
  const say = (better: boolean) => { if (better) high = mid; else low = mid + 1; asked += 1; if (asked >= 3 || low >= high) now.stars = Math.max(1, 5 - low * 0.5); };
  const ladder = $derived([...ranked.slice(0, low).map((one) => ({ id: one.id, art: one.tall, own: false })), { id: 'this', art: it.title.tall, own: true }, ...ranked.slice(low).map((one) => ({ id: one.id, art: one.tall, own: false }))]);
</script>

<Back art={it.still} soft dark foot={false} />
<div class="page">
  <Swap id={done ? 'done' : `ask-${asked}`} what={done}>{#snippet children(over)}
    {#if !over}
      <Stack center gap="section">
        <Stack center gap="nest"><Text quiet counts>Question {asked + 1} of 3</Text><Text as="h2" role="hero">Which did you like more?</Text></Stack>
        <div class="two"><div class="one"><Pic shape="poster" art={it.title.tall} label={it.name} onclick={() => say(true)} /><Text>{it.name}</Text><Text role="small" quiet>Just now</Text></div><Text role="title" quiet>or</Text><div class="one"><Pic shape="poster" art={other.tall} label={other.name} onclick={() => say(false)} /><Text lines={1}>{other.name}</Text><Text role="small" quiet>You gave it {5 - mid * 0.5} stars</Text></div></div>
        <Button material="none" label="I can’t say" onclick={() => { asked = 3; now.stars = 3; }} />
      </Stack>
    {:else}
      <Stack center gap="section">
        <Stack center gap="nest"><Text quiet>That comes to {now.stars} stars</Text><Text as="h2" role="hero">Number {low + 1} of what you rated this year</Text></Stack>
        <div class="ladder">{#each ladder as { id, art, own }, i (id)}<div class="step" class:own><Pic shape="poster" {art} /><Text role={own ? 'body' : 'small'} quiet={!own} counts>{i + 1}</Text></div>{/each}</div>
        <Button material="none" icon="undo" label="Ask me again" onclick={() => { low = 0; high = ranked.length; asked = 0; now.stars = 0; }} />
      </Stack>
    {/if}
  {/snippet}</Swap>
</div>
<div class="foot"><Next {now} /></div>

<style>
  .page { position: absolute; inset: var(--mini-high) var(--space-edge) calc(var(--space-edge) + var(--size-card) * 0.5); display: grid; place-content: center; }
  .two { display: flex; align-items: center; gap: var(--space-section); }
  .one { display: grid; justify-items: center; gap: var(--space-tight); width: calc(var(--size-card) * 0.9); }
  .ladder { display: flex; align-items: end; gap: var(--space-gap); }
  .step { display: grid; justify-items: center; gap: var(--space-nest); width: calc(var(--size-card) * 0.42); }
  .own { width: calc(var(--size-card) * 0.7); }
  .foot { position: absolute; inset: auto auto var(--space-edge) var(--space-edge); }
</style>
