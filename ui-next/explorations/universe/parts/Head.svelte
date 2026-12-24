<!-- The universe's name, what is next for you, and the lens. -->
<script lang="ts">
  import Button from '../../../components/Button.svelte'; import Lens from './Lens.svelte'; import { useMoves } from '../../../system/feel'; import { useVerse, wide } from '../verse.svelte';
  let { art = true, order = true, play = true }: { play?: boolean; art?: boolean; order?: boolean } = $props(); const v = useVerse(), moves = useMoves(), verb = $derived(v.verb(v.next));
</script>
<header>
  {#if art}{#key v.next.id}<div class="sky" aria-hidden="true" in:moves.pop={{ from: 1.04 }} out:moves.pop={{ from: 1 }}><img src={wide(v.next)} alt="" /></div>{/key}{/if}
  <div class="row" in:moves.arrive|global><h1>{v.u.name}</h1></div>
  <div class="row" in:moves.arrive|global={{ i: 1 }}>{#if play}<Button actionSize="regular" contentSpec={{ text: `${verb.text} ${v.next.name}`, icon: verb.icon }} onclick={() => v.play(v.next)} /><Button actionSize="regular" iconShape="circle" contentSpec={{ icon: 'info', label: `About ${v.next.name}` }} onclick={() => v.look(v.next)} />{/if}<p class="nums" class:first={!play}>{v.done(v.u.titles)} of {v.u.titles.length} seen</p><span class="push"><Lens {order} /></span></div>
</header>
<style>
  header { position: relative; display: grid; gap: 18px; padding: 100px var(--page) 0; } .row { position: relative; display: flex; flex-wrap: wrap; align-items: center; gap: 8px; min-width: 0; } .row > :global(.button), .row > :global(button) { max-width: 100%; } h1 { font: 800 58px/1 var(--font-sans); letter-spacing: -.028em; } p { font: 650 14px/20px var(--font-sans); color: var(--soft-ink); margin-left: 8px !important; } .first { margin-left: 0 !important; } .push { margin-left: auto; }
  .sky { position: absolute; inset: 0 0 -260px; pointer-events: none; mask-image: linear-gradient(#000 20%, transparent); } .sky img { width: 100%; height: 100%; object-fit: cover; opacity: .5; }
  @media (max-width: 767px) { header { padding-top: 88px; gap: 14px; } h1 { font-size: 34px; } .push { margin: 0; } }
</style>
