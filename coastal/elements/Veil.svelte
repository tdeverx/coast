<!--
  A picture that holds something back until it is `open`: the `picture` of a `Card`. The card stays the same card, only what is on it changes.
  Seen from too near, in a sleeve with a few words on it, as the letters of a line, as the shape of a sound, with another picture on its back, run together with the ones beside it, under snow like a channel that is not tuned in yet, with what people felt along it, as nothing but its colours, or in an envelope.
-->
<script lang="ts">
  import { useMotion } from '../materials/linked.svelte';
  import Blurred from '../materials/Blurred.svelte';
  import Shade from '../materials/Shade.svelte';
  import Text from './Text.svelte';
  let { art, as = 'close', open = false, shape = 'poster', text = '', back, peaks = [], felt = [], at = [0.5, 0.5] }: {
    art: string;
    /** `close`: a small part of it, very large. `sleeve`: in a sleeve in its own colours. `words`: only through the letters of `text`. `sound`: only through bars as high as `peaks`. `turn`: what is on its `back`. `melt`: it runs over into the pictures on both sides. `snow`: under snow, as between two channels. `felt`: with what people felt standing along its foot, where in it they did. `through`: only through the letters of `text`, and nearer until it is all there. `stripes`: only its colours, from side to side. `letter`: in an envelope with `text` on it. */
    as?: 'close' | 'sleeve' | 'words' | 'sound' | 'turn' | 'melt' | 'snow' | 'felt' | 'through' | 'stripes' | 'letter';
    /** All of the picture is there. For a `turn`, its back. */
    open?: boolean;
    /** The same as the card has. */
    shape?: 'poster' | 'wide' | 'square';
    /** What stands on a `sleeve`, one thing on each line, the line of `words`, a name to look `through`, what the `letter` is about, or what the back of a `turn` is called. */
    text?: string;
    /** The other picture of a `turn`. */
    back?: string;
    /** How loud it is, one for each bar, from 0 to 1. */
    peaks?: number[];
    /** What was felt in it: `at` from its beginning to its end, from 0 to 1, by how `many`. */
    felt?: { sign: string; at: number; many: number }[];
    /** Which part `close` shows, from the left and from the top, from 0 to 1. */
    at?: [number, number];
  } = $props();
  const id = $props.id();
  const { share, fade } = useMotion(), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  /** by hand: more do not fit under the picture */
  const PILE = 6;
  const put = (values: Record<string, number>) => (node: HTMLElement) => { for (const [name, much] of Object.entries(values)) node.style.setProperty(name, String(much)); };
  /** Every grain is ink, and only how much of it differs. It is drawn anew for as long as there is any of it. */
  const snows = (canvas: HTMLCanvasElement) => {
    const brush = canvas.getContext('2d')!, { width, height } = canvas, ink = new Option().style;
    ink.color = getComputedStyle(canvas).color; brush.fillStyle = getComputedStyle(canvas).color;
    const draw = () => { brush.clearRect(0, 0, width, height); for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) { brush.globalAlpha = Math.random() ** 2; brush.fillRect(x, y, 1, 1); } }; // by hand: more dark than light
    draw();
    if (still) return;
    const timer = setInterval(() => { if (!open) draw(); }, 60); // by hand: as fast as a real one flickers
    return () => clearInterval(timer);
  };
</script>

<span class="veil" data-as={as} data-shape={shape} data-corner={as === 'turn' || as === 'melt' ? undefined : ''} {@attach share('--open', () => open, as === 'turn' ? 'carry' : 'push')} {@attach put({ '--x': at[0], '--y': at[1] })}>
  {#if as === 'turn'}
    <span class="both">
      <span class="side" data-corner><img src={art} alt="" draggable="false" /></span>
      <span class="side other" data-corner><img src={back ?? art} alt="" draggable="false" />{#if text}<span class="cover"><Shade edge="top" /></span><span class="said"><Text role="title">{text}</Text></span>{/if}</span>
    </span>
  {:else if as === 'melt'}
    <span class="spread" data-corner><img src={art} alt="" draggable="false" /></span>
  {:else}
    <img src={art} alt="" draggable="false" />
    {#if as === 'sleeve'}
      <span class="sleeve"><img class="field" src={art} alt="" draggable="false" /><span class="cover shade"></span><span class="said">{#each text.split('\n') as line (line)}<Text role="title">{line}</Text>{/each}</span></span>
    {:else if as === 'snow'}<span class="snow" {@attach fade(() => !open, 'push')}><canvas width="240" height="135" {@attach snows}></canvas></span>
    {:else if as === 'felt'}<span class="cover foot"><Shade edge="bottom" /></span>{#each felt as one (one.at)}<span class="pile" {@attach put({ '--at': one.at })}>{#each { length: Math.min(PILE, one.many) }, i}<span class="feels" {@attach put({ '--deep': i })}><Text role="title">{one.sign}</Text></span>{/each}</span>{/each}
    {:else if as === 'through'}<svg class="name" viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" aria-hidden="true" data-lg-ignore><mask {id}><rect width="160" height="90" fill="white" fill-opacity="0.82" /><text x="80" y="45" fill="black">{text}</text></mask><rect class="sheet" width="160" height="90" mask="url(#{id})" /></svg>
    {:else if as === 'letter'}<span class="envelope"><Blurred {art} /><span class="paper"></span><span class="said middle"><Text role="title">{text}</Text></span></span><span class="flap"><Blurred {art} /><span class="paper"></span></span>
    {:else if as === 'words' || as === 'sound'}
      <img class="again" src={art} alt="" draggable="false" data-lg-ignore />
      <!-- The glass cannot draw how one layer colours another, so it only sees the picture itself. -->
      <span class="cut" data-lg-ignore>{#if as === 'words'}<span class="line"><Text role="long">{text}</Text></span>{:else}{#each peaks as peak, i (i)}<span class="bar" {@attach put({ '--peak': peak })}></span>{/each}{/if}</span>
    {/if}
  {/if}
</span>

<style>
  .veil { --open: 0; --x: 0.5; --y: 0.5; --tall: var(--outer-card, var(--size-card)); --corner: var(--outer-corner, var(--radius)); --side: var(--tall); position: relative; display: block; height: var(--tall); aspect-ratio: var(--shape-poster); max-width: calc(100vw - 2 * var(--space-edge)); overflow: hidden; }
  [data-shape='wide'] { aspect-ratio: var(--shape-wide); }
  [data-shape='square'] { aspect-ratio: var(--shape-square); }
  img { position: absolute; inset: 0; display: block; width: 100%; height: 100%; object-fit: cover; }
  .cover { position: absolute; inset: 0; }
  .shade { background: color-mix(in srgb, var(--canvas) calc(100% * 0.35), transparent); } /* by hand: only as dark as large words need */
  .said { position: absolute; inset: var(--space-gap); display: grid; align-content: start; gap: var(--space-tight); }

  /* by hand: near enough that it could be anything, and still a clue */
  [data-as='close'] > img { transform-origin: calc(var(--x) * 100%) calc(var(--y) * 100%); transform: scale(calc(1 + (1 - var(--open)) * 5)); }

  /* The sleeve is drawn off upwards. by hand: what is on it is so large that only its colours are left */
  .sleeve { position: absolute; inset: 0; overflow: hidden; transform: translateY(calc(var(--open) * -100%)); }
  .field { transform: scale(12); }

  /* What is black on it takes the picture away, what is ink lets it through, and ink is all there is once it is open. */
  [data-as='words'], [data-as='sound'] { --corner: calc(var(--radius) * max(var(--open), 0.05)); isolation: isolate; } /* by hand: no corner at all cannot be drawn */
  [data-as='words'] > img, [data-as='sound'] > img { clip-path: inset(calc((1 - var(--open)) * var(--size-line))); }
  .again { mix-blend-mode: screen; }
  .cut { position: absolute; inset: 0; display: flex; align-items: center; color: var(--ink); background: color-mix(in srgb, var(--ink) calc(var(--open) * 100%), var(--canvas)); mix-blend-mode: multiply; }
  .line { width: 100%; }
  .bar { --peak: 1; flex: 1; height: calc((var(--peak) + (1 - var(--peak)) * var(--open)) * 100%); margin-inline: calc((1 - var(--open)) * var(--size-line)); border-radius: var(--radius-round); background: var(--ink); }

  .veil[data-as='turn'], .veil[data-as='melt'] { overflow: visible; }
  [data-as='turn'] { perspective: calc(4 * var(--tall)); } /* by hand: from how far it is seen */
  .both { position: absolute; inset: 0; transform-style: preserve-3d; transform: rotateY(calc(var(--open) * 0.5turn)); }
  .side { position: absolute; inset: 0; overflow: hidden; backface-visibility: hidden; }
  .other { transform: rotateY(0.5turn); }

  /* It reaches past its card on both sides, and comes up softly over the end of the one before. Its own end is under the next one. Once it is open it draws back into the card. */
  .spread { --shut: calc(1 - var(--open)); --reach: calc(var(--shut) * 2 * var(--space-gap)); --soft: calc(var(--shut) * 3 * var(--space-gap)); --corner: calc(var(--radius) * max(var(--open), 0.05)); position: absolute; inset: 0 calc(-1 * (var(--reach) + var(--soft))) 0 calc(-1 * var(--reach)); overflow: hidden; mask-image: linear-gradient(to right, transparent, var(--canvas) var(--soft), var(--canvas) calc(100% - var(--soft)), transparent); } /* by hand: no corner at all cannot be drawn */

  .snow { position: absolute; inset: 0; opacity: 0; visibility: hidden; background: var(--canvas); }
  canvas { display: block; width: 100%; height: 100%; image-rendering: pixelated; }

  /* They lie on each other along the foot, and jump up when it is pointed at, the upper ones furthest. by hand: how far, and how close they lie */
  .pile { --at: 0; position: absolute; bottom: var(--space-nest); left: calc(var(--space-nest) + var(--at) * (100% - var(--size-control))); }
  .feels { --deep: 0; position: absolute; bottom: 0; transform: translateY(calc(-1 * var(--deep) * (0.65 + 0.6 * var(--open)) * var(--size-icon))); } /* by hand: as said above */

  /* Nearer and nearer, until one is through the letter in the middle. */
  .name { position: absolute; inset: 0; width: 100%; height: 100%; transform: scale(calc(1 + var(--open) * var(--open) * 40)); } /* by hand: until no letter is left in sight */
  .sheet { fill: var(--canvas); }
  text { font: var(--text-title); letter-spacing: var(--tracking-tight); text-anchor: middle; dominant-baseline: central; }

  /* A thin line out of the middle of it, drawn out over its whole height. by hand: so thin that nothing in it can be told apart */
  [data-as='stripes'] > img { transform: scaleY(calc(1 + (1 - var(--open)) * (1 - var(--open)) * 120)); }

  /* The flap opens first, and then what is in it comes out. */
  [data-as='letter'] { --first: min(1, calc(2 * var(--open))); --then: max(0, calc(2 * var(--open) - 1)); }
  .envelope, .flap { position: absolute; inset: 0; overflow: hidden; transform: translateY(calc(var(--then) * 100%)); }
  .paper { position: absolute; inset: 0; background: color-mix(in srgb, var(--ink) calc(0.16 * 100%), transparent); } /* by hand: paper, in the colours of the picture */
  .middle { align-content: center; justify-items: center; text-align: center; inset: calc(100% / 2) var(--space-gap) 0; }
  .flap { --down: calc(0.5 * 100%); clip-path: polygon(0 0, 100% 0, calc(0.5 * 100%) var(--down)); transform-origin: top; transform: translateY(calc(var(--then) * 2 * 100%)) scaleY(calc(1 - 2 * var(--first))); } /* by hand: down to the middle */
  .flap > .paper { background: color-mix(in srgb, var(--ink) calc(0.36 * 100%), transparent); } /* by hand: a little lighter than what it lies on */
</style>
