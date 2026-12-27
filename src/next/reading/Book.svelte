<!-- What someone reads, on the whole screen, as a book. Goes in the stage while `reading.there`. The pill has everything that can be done with it. -->
<script lang="ts">
  import { Stage } from 'coastal';
  import type { Reading } from './reading.svelte';
  let { reading, aside = false, covered = false }: { reading: Reading; /** The side is open beside it. */ aside?: boolean; /** Something else has the keyboard and the corner, like the hub on a phone. */ covered?: boolean } = $props();

  function key(event: KeyboardEvent) {
    if (!reading.open || covered || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
    const on = event.target as Element | null, { hands } = reading;
    if (on?.closest?.('input, textarea, [contenteditable], [role=slider], [role=menu], [role=dialog]')) return;
    if (event.key === 'Escape') { if (hands.page) hands.page = undefined; else reading.leave(); }
    else if (event.key === 'ArrowRight' || event.key === 'PageDown' || (event.key === ' ' && !on?.closest?.('button, a'))) reading.step(1);
    else if (event.key === 'ArrowLeft' || event.key === 'PageUp') reading.step(-1);
    else return;
    event.preventDefault();
  }
</script>

<svelte:window onkeydown={key} />
<Stage open={reading.open} label={reading.title} draw={reading.draw} rests={reading.rests} light={!reading.dark} {aside} onaside={reading.aside} onclose={reading.leave} controls={!covered} />
