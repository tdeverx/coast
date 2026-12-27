<!-- A card someone sent from what they watched. The picture is in front, pressed it turns to what they wrote, with their face on the stamp. -->
<script lang="ts">
  import { Text } from './kit';
  let { place, art, name, face, text, day, lean = 0 }: { place: string; art: string; name: string; face?: string; text: string; day: string; lean?: number } = $props();
  let over = $state(false);
</script>
<button class="post" class:over style:--lean="{lean}deg" aria-label="{name} from {place}: {text}" onclick={() => (over = !over)}>
  <span class="both">
    <span class="face front" data-corner><img src={art} alt="" draggable="false" /><span class="edge" data-corner></span><span class="from">Greetings from</span><span class="place" style:--art="url('{art}')" style:--many={place.length}>{place}</span></span>
    <span class="face back" data-corner><span class="wrote"><span class="hand">{text}</span><Text>{name}</Text></span><span class="rule"></span><span class="right"><span class="stamp">{#if face}<img src={face} alt="" />{/if}</span><svg viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="21" /><circle cx="30" cy="30" r="15" /><text x="30" y="33" text-anchor="middle">{day}</text><path d="M50 22h16M51 28h16M51 34h16M50 40h16" /></svg><i></i><i></i><i></i></span></span>
  </span>
</button>
<style>
  .post { --high: calc(var(--size-card) * 1.05); flex: none; width: calc(var(--high) * 1.5); height: var(--high); padding: 0; border: 0; background: none; color: var(--ink); perspective: 1200px; cursor: pointer; rotate: var(--lean); transition: rotate 420ms cubic-bezier(.2,.8,.2,1), translate 420ms cubic-bezier(.2,.8,.2,1); }
  .post:hover { rotate: 0deg; translate: 0 -6px; }
  .both { display: block; position: relative; width: 100%; height: 100%; transform-style: preserve-3d; transition: transform 700ms cubic-bezier(.3,1.2,.4,1); } .over .both { transform: rotateY(180deg); }
  .face { --corner: calc(var(--radius) * .7); --side: var(--high); position: absolute; inset: 0; overflow: hidden; backface-visibility: hidden; -webkit-backface-visibility: hidden; }
  .front > img { width: 100%; height: 100%; object-fit: cover; }
  .edge { position: absolute; inset: 0; --corner: calc(var(--radius) * .7); --side: var(--high); border: var(--space-nest) solid #f3ead8; }
  .from { position: absolute; left: var(--space-edge); top: var(--space-edge); font: italic 600 20px/1 Georgia, serif; text-shadow: 0 1px 6px rgb(0 0 0 / .8); rotate: -3deg; }
  .place { position: absolute; inset-inline: var(--space-edge); bottom: var(--space-edge); text-align: center; text-transform: uppercase; font: 800 calc(var(--high) * 1.75 / var(--many))/1 var(--font); letter-spacing: -.03em; color: #f3ead8; filter: drop-shadow(0 2px 0 rgb(0 0 0 / .55)) drop-shadow(0 8px 14px rgb(0 0 0 / .5)); }
  .back { transform: rotateY(180deg); display: grid; grid-template-columns: 1fr 1px 1fr; gap: var(--space-gap); padding: var(--space-edge); background: #f3ead8; color: #2b2a33; text-align: start; }
  .wrote { display: flex; flex-direction: column; justify-content: space-between; } .hand { font: italic 500 17px/1.4 Georgia, serif; }
  .rule { background: #2b2a33; opacity: .2; } .right { position: relative; display: flex; flex-direction: column; justify-content: flex-end; gap: 18px; } i { height: 1px; background: #2b2a33; opacity: .25; }
  .stamp { position: absolute; top: 0; right: 0; width: 34%; aspect-ratio: 5 / 6; padding: 5px; background: #fff; box-shadow: 0 1px 4px rgb(0 0 0 / .25); -webkit-mask: radial-gradient(circle at 50% 50%, transparent 2.2px, #000 2.6px) -4px -4px / 8px 8px, linear-gradient(#000 0 0) center / calc(100% - 7px) calc(100% - 7px) no-repeat; mask: radial-gradient(circle at 50% 50%, transparent 2.2px, #000 2.6px) -4px -4px / 8px 8px, linear-gradient(#000 0 0) center / calc(100% - 7px) calc(100% - 7px) no-repeat; } .stamp img { width: 100%; height: 100%; object-fit: cover; }
  svg { position: absolute; top: 10%; right: 18%; width: 46%; overflow: visible; fill: none; stroke: #2b2a33; stroke-width: 1.3; opacity: .6; } text { fill: #2b2a33; stroke: none; font: 800 7px var(--font); }
</style>
