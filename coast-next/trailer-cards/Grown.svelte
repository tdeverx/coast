<!-- One card that is out of its row: the large card of that title, with its trailer. It goes back once nobody is at it. -->
<script lang="ts">
  import { Grows, waits } from '../../coastal';
  import type { Title } from '../search/brain/library';
  import Poster from '../title/Poster.svelte';
  import Does from './Does.svelte';
  import Sound from './Sound.svelte';
  import { trailerOf, type Growing, type Up } from './growing.svelte';
  import { Showing } from './showing.svelte';
  let { up, growing, saved, covered = false, onopen, onplay, onsave }: {
    up: Up; growing: Growing; saved: boolean;
    /** Something lies over the page. */
    covered?: boolean;
    onopen: (id: string) => void; onplay: (title: Title, start?: boolean) => void; onsave: (id: string) => void;
  } = $props();
  const title = $derived(up.title), film = $derived(trailerOf(title));
  const showing = new Showing(() => growing.clears);
  let at = $state(true), kept = $state(false);
  // The pointer is asked for all over the page: a card that comes up under one that lies still may never hear of it.
  let card = $state<HTMLElement>();
  const where = (event: Event) => { const target = event.target as Node, is = !!card?.contains(target); if (is && !at) showing.stir(); at = is; };
  $effect(() => {
    if (at || kept || !up.open) return;
    const timer = setTimeout(growing.shut, waits.pauses);
    return () => clearTimeout(timer);
  });
  $effect(() => { if (covered) growing.shut(); });
  // Come to by keyboard, it is over when that goes on.
  $effect(() => { const { from } = up, leave = () => growing.shut(); from.addEventListener('focusout', leave); return () => from.removeEventListener('focusout', leave); });
</script>

<svelte:window onpointermove={(event) => { where(event); if (at) showing.stir(event); }} onpointerover={where} onkeydown={(event) => { if (event.key === 'Escape' && !event.defaultPrevented) growing.shut(); }} />
<svelte:document onpointerleave={() => { at = false; }} />

{#snippet does()}<Does {title} {saved} {onplay} {onsave} />{/snippet}
{#snippet sound()}<Sound {growing} />{/snippet}

<Grows bind:element={card} from={up.from} open={up.open} way={up.way} art={up.from.querySelector('img')?.currentSrc} through={up.through} ongone={() => growing.gone(up.key)}>
    {#snippet children(now)}
      <Poster {title} large {saved} {onopen} {onplay} {onsave} more={{
        low: up.way === 'row', does, aloud: film && sound, hushed: !now || showing.clear, onpoint: (is) => { kept = is; },
        trailer: film && { ...film, play: now && up.open && !showing.over, sound: growing.sound, onplay: showing.starts, onend: showing.ends },
      }} />
    {/snippet}
  </Grows>
