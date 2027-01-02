<!-- 20. Coast keeps something on. Trailers of what fits you run one after the other like a channel, with what is on and what comes after along the foot. Whatever you press there plays for real. -->
<script module lang="ts">
  export const idea = { group: 'A feed', name: 'The channel', says: 'Trailers of what fits you run like a channel, with what is on and what is next along the foot.' };
</script>
<script lang="ts">
  import { Button, Rating, Stack, Swap, Text, Title } from '../../../coastal';
  import { Back, Pic, picks, type Now } from '../lib';
  let { now }: { now: Now } = $props();
  const it = $derived(now.it), on = picks.slice(0, 6), held = new URLSearchParams(location.search).has('hold');
  let at = $state(0), seconds = $state(0);
  // by hand: as long as a short trailer feels, for a page that shows no real one
  $effect(() => { if (held) return; const timer = setInterval(() => { seconds += 1; if (seconds >= 8) { seconds = 0; at = (at + 1) % on.length; } }, 1000); return () => clearInterval(timer); });
  const one = $derived(on[at]!);
</script>

<Swap id={one.id} what={one} by="fade">{#snippet children(now)}<div class="screen"><Back art={now.large!} /></div>{/snippet}</Swap>
<div class="words"><Stack gap="gap">
  <Stack across gap="nest"><Button size="small" material="clear" icon="antenna" label="On now" /><Text quiet counts>Trailer, 0:{String(seconds * 4).padStart(2, '0')} of 0:32</Text></Stack>
  <div class="name"><Title as="h2" name={one.name} logo={one.logo} /></div>
  <Text quiet>{one.match}% match. {one.why}</Text>
  <Stack across gap="gap"><Button material="clear" icon="play" label="Play this" onclick={now.again} /><Button material="none" icon="bookmark" label="Later" onclick={() => {}} /><Button material="none" icon="skip" label="Next trailer" onclick={() => { at = (at + 1) % on.length; seconds = 0; }} /></Stack>
</Stack></div>
<div class="guide">
  <div class="slot first"><Pic art={it.next.title.wide} label="Play {it.next.name}" onclick={now.again} /><Stack gap="tight"><Text role="small" quiet>{it.next.why}</Text><Text lines={1}>{it.kind === 'episode' ? it.next.name : it.next.title.name}</Text><Rating label="Your rating for {it.name}" bind:value={now.stars} /></Stack></div>
  {#each on as { id, name, wide }, i (id)}<div class="slot" class:off={i !== at}><Pic art={wide} label={name} pressed={i === at} onclick={() => { at = i; seconds = 0; }} /><Stack gap="tight"><Text role="small" quiet counts>{i === at ? 'On now' : i === (at + 1) % on.length ? 'Next' : `In ${((i - at + on.length) % on.length) * 30} seconds`}</Text><Text lines={1}>{name}</Text></Stack></div>{/each}
</div>

<style>
  .screen { position: absolute; inset: 0; }
  .words { position: absolute; inset: auto var(--space-edge) calc(var(--space-edge) + var(--size-card) + var(--space-section)); max-width: var(--width-wide); }
  .name { max-width: var(--width-name); }
  .guide { position: absolute; inset: auto 0 var(--space-edge) var(--space-edge); display: flex; gap: var(--space-gap); overflow: hidden; }
  .slot { flex: none; display: grid; align-content: start; gap: var(--space-nest); width: calc(var(--size-card) * 0.9); }
  .first { width: calc(var(--size-card) * 1.2); margin-inline-end: var(--space-gap); }
  .off { opacity: var(--opacity-rest); }
</style>
