<!-- 4. No stars to aim at: hold anywhere and move up or down. The picture warms or cools with it and one word says what that comes to. -->
<script module lang="ts">
  export const idea = { group: 'Rating it', name: 'Warmer, colder', says: 'Hold anywhere and move up or down. The screen warms or cools, and a word says what that comes to.' };
</script>
<script lang="ts">
  import { Stack, Swap, Text } from '../../../coastal';
  import { Back, Next, type Now } from '../lib';
  let { now }: { now: Now } = $props();
  const it = $derived(now.it), words = ['Not rated yet', 'Not for me', 'Not for me', 'Forgettable', 'Forgettable', 'It was fine', 'It was fine', 'Liked it', 'Really liked it', 'Loved it', 'One of the best'];
  let held = $state(false), heat = $state(0);
  const stars = $derived(Math.round(heat * 10) / 2), word = $derived(words[stars * 2]!);
  const read = (event: PointerEvent) => { const { top, height } = (event.currentTarget as HTMLElement).getBoundingClientRect(); heat = Math.min(1, Math.max(0, 1 - (event.clientY - top - height * 0.1) / (height * 0.68))); };
</script>

<!-- svelte-ignore a11y_no_static_element_interactions (the stars in the player and the menu of the title do the same for a keyboard) -->
<div class="room" onpointerdown={(event) => { held = true; (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId); read(event); }} onpointermove={(event) => { if (held) read(event); }} onpointerup={() => { held = false; now.stars = stars; }}>
  <Back art={it.still} />
  <i class="warm" style:opacity={Math.max(0, heat - 0.5) * 1.1}></i><i class="cold" style:opacity={stars ? Math.max(0, 0.5 - heat) * 1.1 : 0}></i>
  <div class="level" style:bottom="{22 + heat * 68}%"><i></i><Text role="small" counts>{stars ? `${stars} of 5` : 'Hold and move'}</Text></div>
  <div class="word"><Stack center gap="nest"><Text quiet>{it.name}</Text><Swap id={word} what={word}>{#snippet children(now)}<Text as="h2" role="hero">{now}</Text>{/snippet}</Swap></Stack></div>
  <div class="foot"><Next {now} /></div>
</div>

<style>
  .room { position: absolute; inset: 0; touch-action: none; user-select: none; cursor: ns-resize; }
  .warm, .cold { position: absolute; inset: 0; mix-blend-mode: soft-light; }
  .warm { background: var(--warning); }
  .cold { background: var(--info); }
  .level { position: absolute; inset-inline: var(--space-edge); display: flex; align-items: center; gap: var(--space-nest); }
  .level i { flex: 1; height: var(--size-line); background: var(--ink); opacity: var(--opacity-rest); }
  .word { position: absolute; inset: 0; display: grid; place-content: center; pointer-events: none; }
  .foot { position: absolute; inset: auto auto var(--space-edge) var(--space-edge); }
</style>
