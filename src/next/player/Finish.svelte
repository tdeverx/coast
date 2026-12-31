<!--
  Beside Play now once a movie or a last episode is at its credits: your stars for what was watched, starting it again when there is nothing else to play, and back to the page.
-->
<script lang="ts">
  import { page } from '$app/state';
  import { Button, Cell, Rating, screen } from 'coastal';
  import { canOf } from '../card/menu/can';
  import TitleMenu from '../card/menu/TitleMenu.svelte';
  import { nameOf, shownOf } from '../titles';
  import type { After } from './after';
  import type { Playback } from './playback.svelte';
  let { playback, after }: { playback: Playback; after: After } = $props();
  const can = $derived(canOf(page.data)), title = $derived(shownOf(after.seen)), label = $derived(`Rate ${nameOf(after.seen)}`);
</script>

{#if !after.play && playback.ended}<Button material="clear" icon="replay" label="Play again" onclick={playback.flip} />{/if}
{#if can.rate}
  {#key title.id}
    <TitleMenu {title} now={title.facts} {can}>
      {#snippet children(_menu, _behind, _request, it)}
        {#snippet stars()}{#if it}<Cell only label="Your rating"><Rating value={it.active.rating ?? 0} disabled={it.working} onchange={(rating) => it.rate(rating || null)} /></Cell>{/if}{/snippet}
        {#if it}<Button material={screen.narrow ? 'none' : 'clear'} bare={screen.narrow} icon="star" {label} pressed={!!it.active.rating} whenOn={{ label: `${it.active.rating} out of 5` }} menu={stars} />{/if}
      {/snippet}
    </TitleMenu>
  {/key}
{/if}
<Button material={screen.narrow ? 'none' : 'clear'} bare={screen.narrow} icon="check" label="Done" onclick={playback.stop} />
