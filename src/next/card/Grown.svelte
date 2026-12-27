<!-- The card that is out of its row: the large card of that title, with its trailer. It goes back once nobody is at it. -->
<script lang="ts">
  import { page } from '$app/state';
  import { Grows, useDialogs, waits } from 'coastal';
  import { filmed, growing, Showing, type Up } from './growing.svelte';
  import { picks } from './picks.svelte';
  import Title from './Title.svelte';
  let { up }: { up: Up } = $props();
  const { title, known } = $derived(up.title), showing = new Showing(), dialogs = useDialogs();
  $effect(() => showing.look(filmed(title, !!page.data.capabilities.playback)));
  let at = $state(true), kept = $state(false);
  // The pointer is asked for all over the page: a card that comes up under one that lies still may never hear of it.
  let card = $state<HTMLElement>();
  const where = (event: Event) => { const is = !!card?.contains(event.target as Node); if (is && !at) showing.stir(); at = is; };
  // What its menu asks belongs to it, so it stays until that is answered.
  $effect(() => {
    if (at || kept || dialogs?.top || !up.open) return;
    const timer = setTimeout(growing.shut, waits.pauses);
    return () => clearTimeout(timer);
  });
  $effect(() => { if (growing.covered || picks.on) growing.shut(); });
  // Come to by keyboard, it is over when that goes on.
  $effect(() => { const { from } = up, leave = () => growing.shut(); from.addEventListener('focusout', leave); return () => from.removeEventListener('focusout', leave); });
</script>

<svelte:window onpointermove={(event) => { where(event); if (at) showing.stir(event); }} onpointerover={where} onkeydown={(event) => { if (event.key === 'Escape' && !event.defaultPrevented && !dialogs?.top) growing.sendBack(); }} />
<svelte:document onpointerleave={() => { at = false; }} />

<Grows bind:element={card} from={up.from} open={up.open} art={up.from.querySelector('img')?.currentSrc} through={up.through} ongone={() => growing.gone(up.key)}>
  {#snippet children(there)}<Title {title} {known} large shows={{ showing, there, open: up.open, onpoint: (is) => { kept = is; } }} />{/snippet}
</Grows>
