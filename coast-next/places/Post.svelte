<!--
  A card someone sent from what they watched, as large as any wide card and on the blurred paper of a ticket. It lies a little askew until it is pointed at. No glass comes over it, as glass can neither lean nor turn. Pressed, it turns to what they wrote.
-->
<script lang="ts">
  import { Blurred, Shade, Text, put, useAnswer, useMotion, useNearby } from './kit';
  let { place, art, name, face, text, day, lean = 0 }: { place: string; art: string; name: string; face?: string; text: string; day: string; lean?: number } = $props();
  const { share } = useMotion(), here = useNearby(), answer = useAnswer(() => true, () => false);
  let over = $state(false);
</script>
<div class="post" {@attach here.watch} {@attach put({ '--lean': lean })} {@attach share('--near', () => here.near || over, 'push')}>
  <span class="card" {@attach share('--aside', () => here.aside, 'refocus')}><span class="both" {@attach share('--over', () => over, 'carry')}>
    <span class="side" data-corner><Blurred {art} paper /><span class="print" data-corner><img src={art} alt="" draggable="false" /><Shade edge="bottom" /><Shade edge="top" /></span><span class="from"><Text role="title">Greetings from</Text></span><span class="place"><Text role="hero">{place}</Text></span><span class="dim"></span></span>
    <span class="side back" data-corner><Blurred {art} paper /><span class="wrote"><Text role="title">{text}</Text><Text>{name}</Text></span><span class="line"></span><span class="right"><span class="stamp">{#if face}<img src={face} alt="" draggable="false" />{/if}</span><Text role="small" quiet>{day}</Text></span><span class="dim"></span></span>
  </span></span>
  <button class="hit" type="button" data-corner aria-label="{name} from {place}: {text}" aria-pressed={over} onclick={() => (over = !over)} {@attach answer.watch}></button>
</div>
<style>
  /* by hand: it lies as far askew as a pile does, and straight once it is pointed at */
  .post { --near: 0; --lean: 0; --tall: var(--outer-card, var(--size-card)); position: relative; flex: none; rotate: calc(var(--lean) * (1 - var(--near)) * 0.004turn); }
  .card { --aside: 0; position: relative; display: block; height: var(--tall); aspect-ratio: var(--shape-wide); max-width: calc(100vw - 2 * var(--space-edge)); perspective: calc(4 * var(--tall)); } /* by hand: how near you stand to it */
  .both { --over: 0; position: absolute; inset: 0; transform-style: preserve-3d; transform: rotateY(calc(var(--over) * 0.5turn)); }
  .side { --corner: var(--radius); --side: var(--tall); position: absolute; inset: 0; overflow: hidden; backface-visibility: hidden; background: var(--fill-quiet); }
  /* The edge of paper is the nested gap, and its corner runs along. */
  .print { --corner: calc(var(--radius) - var(--space-nest)); --side: calc(var(--tall) - 2 * var(--space-nest)); position: absolute; inset: var(--space-nest); overflow: hidden; }
  img { display: block; width: 100%; height: 100%; object-fit: cover; }
  .from { position: absolute; top: var(--space-edge); left: var(--space-edge); }
  .place { position: absolute; inset: auto var(--space-edge) var(--space-edge); }
  .dim { position: absolute; inset: 0; background: color-mix(in srgb, var(--canvas) calc(var(--aside) * var(--opacity-shade)), transparent); }
  .back { transform: rotateY(0.5turn); }
  .wrote { position: absolute; inset: var(--space-gap) auto var(--space-gap) var(--space-gap); width: calc(100% * 0.56); display: flex; flex-direction: column; justify-content: space-between; } /* by hand: more room for the words than for the stamp */
  .line { position: absolute; inset-block: var(--space-gap); left: calc(100% * 0.64); width: var(--size-line); background: var(--fill-quiet); } /* by hand: as said above */
  .right { position: absolute; inset: var(--space-gap) var(--space-gap) auto auto; display: grid; justify-items: end; gap: var(--space-nest); }
  /* by hand: the bites along its edge, half as large as the holes of a ticket */
  .stamp { --bite: var(--space-tight); display: grid; width: var(--width-least); height: var(--width-least); background: var(--ink); mask: radial-gradient(circle, transparent calc(var(--bite) / 2), var(--canvas) calc(var(--bite) / 2 + var(--size-line) / 4)) calc(var(--bite) * -1) calc(var(--bite) * -1) / calc(2 * var(--bite)) calc(2 * var(--bite)), linear-gradient(var(--canvas), var(--canvas)) center / calc(100% - 2 * var(--bite)) calc(100% - 2 * var(--bite)) no-repeat; }
  .stamp > img { width: calc(100% - 2 * var(--space-tight)); height: calc(100% - 2 * var(--space-tight)); margin: auto; }
  .hit { --corner: var(--radius); --side: var(--tall); position: absolute; inset: 0; padding: 0; border: 0; background: none; cursor: pointer; pointer-events: auto; }
</style>
