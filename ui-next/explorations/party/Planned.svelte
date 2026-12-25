<!-- A party you have said yes to. The one tall card in the sidebar, so it stands out: you are expected. -->
<script lang="ts">
  import Plate from '../shared/Plate.svelte'; import Faces from '../../system/Faces.svelte'; import Button from '../../components/Button.svelte'; import { useNav } from '../sidebar/system/hub.svelte'; import { titles } from '../shared/data'; import { planned, someone, useParty } from './party.svelte';
  const party = useParty(), nav = useNav(), name = titles[planned.title].name;
</script>
<Plate art={planned.title} fade="none" radius="24px" label={`${name}, ${planned.when}. You are going`} onclick={e => nav.go({ kind: 'title', id: planned.title }, e)}><div class="in">
  <Faces list={planned.people.map(someone)} size={40} />
  <div class="foot"><span class="two"><strong>{name}</strong><span>{planned.when}</span></span><span class="no"><Button actionSize="regular" intent="destructive" contentSpec={{ text: 'Can’t go' }} onclick={() => party.going = false} /></span></div>
</div></Plate>
<style>
  .in { position: relative; display: flex; flex-direction: column; align-items: flex-start; justify-content: space-between; height: 200px; padding: 12px; box-sizing: border-box; border-radius: 24px; } .in::before { content: ''; position: absolute; inset: 0; border-radius: inherit; background: linear-gradient(transparent 45%, rgb(0 0 0 / .7)); } .in > :global(*) { position: relative; }
  .no { flex: none; --button-persistent-fill: color-mix(in srgb, var(--danger) 28%, transparent); } .foot { display: flex; align-items: flex-end; gap: 12px; width: 100%; } .two { flex: 1 1 0; min-width: 0; padding-left: 4px; text-shadow: 0 1px 8px rgb(0 0 0 / .6); } strong { font: 850 24px/28px var(--font-sans); letter-spacing: -.02em; } .two span { color: rgb(255 255 255 / .88); }
</style>
