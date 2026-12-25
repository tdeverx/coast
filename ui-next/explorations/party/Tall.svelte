<!-- A party that is yours: the one you are in, or one you said yes to. The film's picture, who is there in a line,
     and under them what, when and what you can do. `open` fills whatever height it is given, with the picture between the two. -->
<script lang="ts">
  import type { Snippet } from 'svelte'; import Plate from '../shared/Plate.svelte'; import Faces from '../../system/Faces.svelte'; import { titles } from '../shared/data'; import { someone } from './party.svelte';
  let { film, who, open = false, label, onclick, line, children }: { film: string; /** Ids, first one on top left. */ who: string[]; /** You are in it now. */ open?: boolean; label: string; onclick?: (e: MouseEvent) => void; line: Snippet; /** Its buttons. */ children: Snippet } = $props();
</script>
<Plate art={film} fade="none" radius="24px" {label} {onclick}><div class="in" class:open>
  <Faces list={who.map(someone)} size={40} max={6} />
  <div class="foot"><span class="two"><strong>{titles[film].name}</strong><span>{@render line()}</span></span>{@render children()}</div>
</div></Plate>
<style>
  .in { position: relative; display: flex; flex-direction: column; align-items: flex-start; justify-content: space-between; gap: 12px; padding: 12px; box-sizing: border-box; border-radius: 24px; } .open { height: 100%; } .in::before { content: ''; position: absolute; inset: 0; border-radius: inherit; background: linear-gradient(rgb(0 0 0 / .1), rgb(0 0 0 / .7)); } .open::before { background: linear-gradient(transparent 45%, rgb(0 0 0 / .7)); } .in > :global(*) { position: relative; }
  .foot { display: flex; align-items: center; gap: 8px; width: 100%; } .foot > :global(*) { flex: none; } .foot > .two { flex: 1 1 0; min-width: 0; padding-left: 4px; text-shadow: 0 1px 8px rgb(0 0 0 / .6); } strong { font: 850 24px/28px var(--font-sans); letter-spacing: -.02em; } .two span { color: rgb(255 255 255 / .88); }
</style>
