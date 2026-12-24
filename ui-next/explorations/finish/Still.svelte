<!-- Only for art/make-stills.mjs: one award on nothing. -->
<script lang="ts">
  import Thing from './awards/Thing.svelte'; import { awardOf, cases, stillOf, type Award } from './cases'; let { id }: { id: string } = $props(); let ready = $state(false), thing = $state<Thing>();
  const extra: Record<string, [Award, string, string]> = { 'coin-silver': [{ form: 'coin', name: 'Opening Night', how: '', edition: 'silver' }, 'kestrel-station', 'Kestrel Station'], 'ticket-premiere': [{ form: 'ticket', name: 'Milestone', how: '', edition: 'premiere' }, 'amber-route', 'The Amber Route'], 'stamp-engraved': [{ form: 'stamp', name: 'First class', how: '', edition: 'engraved' }, 'parallax-motel', 'Parallax Motel'] };
  const c = cases.find(x => x.award && (id === `coin-${x.id}` || stillOf(x.award) === id)), [award, art, of] = extra[id] ?? [awardOf(c!, id.startsWith('coin') ? 'coin' : 'own')!, c!.art, c!.kind === 'album' || c!.kind === 'book' ? c!.name : c!.of];
</script>
<div class="still" data-ready={ready}><Thing bind:this={thing} {award} {art} {of} onready={() => { if (award.form !== 'ticket') thing?.act(); setTimeout(() => ready = true, 2600); }} /></div>
<style>:global(html), :global(body.after) { background: none !important; } .still { position: fixed; inset: 0; }</style>
