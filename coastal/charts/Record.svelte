<!--
  An album as the record itself. Each track is a band as wide as it is long, cut deeper the more it is played, and a scratch marks one that is often skipped. The needle goes where someone points, and then it plays.
-->
<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import Media from '../elements/Media.svelte';
  import { useLink, useMotion } from '../materials/linked.svelte';
  import { resized } from '../materials/resized';
  import type { Track } from './data';
  let { tracks, art, on }: {
    tracks: Track[];
    /** The sleeve, on the label in the middle. */
    art: string;
    /** The track the needle is on. */
    on?: number;
  } = $props();
  const { follow } = useMotion(), link = useLink();
  /** All in parts of a hundred. The disc leaves room for the arm on the right. by hand: where the record, its label, the post and the arm are, in a box of 100 */
  const middle = { x: 45, y: 55 }, outer = 43, inner = 18, post = { x: 94, y: 9 }, arm = 62, between = 0.8;
  const bands = $derived.by(() => {
    const all = tracks.reduce((sum, { length }) => sum + length, 0) || 1, room = outer - inner - between * (tracks.length - 1);
    let edge = outer;
    return tracks.map(({ length }) => { const wide = (length / all) * room, band = { r: edge - wide / 2, wide }; edge -= wide + between; return band; });
  });
  /** How far the arm is turned for its needle to be this far from the middle. */
  const swing = (r: number) => {
    const far = Math.hypot(post.x - middle.x, post.y - middle.y), home = Math.atan2(middle.y - post.y, middle.x - post.x);
    // by hand: half a turn, in degrees
    return ((home - Math.acos(Math.min(1, Math.max(-1, (far * far + arm * arm - r * r) / (2 * far * arm))))) * 180) / Math.PI;
  };

  /** The grooves, in the ink. */
  const cut: Attachment<HTMLCanvasElement> = (canvas) => {
    const draw = () => {
      // by hand: sharper than three times costs more than it shows
      const size = canvas.clientWidth, dense = Math.min(3, devicePixelRatio || 1), pen = canvas.getContext('2d'), most = Math.max(1, ...tracks.map(({ value }) => value));
      if (!pen || !size) return;
      canvas.width = canvas.height = Math.round(size * dense);
      const part = canvas.width / (2 * outer);
      pen.strokeStyle = getComputedStyle(canvas).color;
      pen.translate(canvas.width / 2, canvas.width / 2);
      pen.scale(part, part);
      bands.forEach(({ r, wide }, i) => {
        // by hand: one groove about every two px
        const deep = tracks[i].value / most, lines = Math.max(2, Math.round((wide * size) / (2 * outer) / 1.9));
        for (let line = 0; line <= lines; line += 1) {
          pen.beginPath();
          // by hand: how dark a groove is: darker the more it is played, and no two alike
          pen.globalAlpha = (0.1 + 0.8 * deep ** 1.25) * (0.72 + 0.28 * Math.sin(line * 2.3 + i));
          // by hand: and how wide
          pen.lineWidth = ((0.7 + 0.5 * deep) * 2 * outer) / size;
          pen.arc(0, 0, r - wide / 2 + (wide * line) / lines, 0, 2 * Math.PI);
          pen.stroke();
        }
        // by hand: skipped more than one time in four is often
        if ((tracks[i].skips ?? 0) <= 0.25) return;
        // by hand: where the scratch lies, somewhere else on each track
        const at = 2.5 + i * 0.23, point = (turn: number, to: number) => [Math.cos(turn) * to, Math.sin(turn) * to] as const;
        pen.beginPath(); pen.globalAlpha = 1; pen.lineWidth = 0.5; pen.lineCap = 'round';
        // by hand: and how far round it runs
        pen.moveTo(...point(at, r - wide / 2)); pen.lineTo(...point(at + 0.05, r + wide / 2)); pen.stroke();
      });
    };
    return resized(draw, canvas);
  };
  /** It turns for as long as the needle is down, once in 1.8 seconds, as a record does. */
  const turns: Attachment<HTMLElement> = (node) => {
    let turn = 0;
    $effect(() => {
      if (on === undefined || link.still) return;
      // by hand: one turn takes 1.8 s, as a record does
      return link.run((dt) => { turn = (turn + dt / 1.8) % 1; node.style.setProperty('--turn', `${turn}turn`); return true; }, { places: false });
    });
  };
</script>

<span class="deck">
  <span class="disc" style:--left={(middle.x - outer) / 100} style:--top={(middle.y - outer) / 100} style:--across={(2 * outer) / 100} {@attach turns}><canvas {@attach cut}></canvas><span class="label"><Media shape="circle" size="fill" {art} name="" /></span><span class="hole"></span></span>
  <svg viewBox="0 0 100 100" aria-hidden="true">
    {#each bands as { r, wide }, i (i)}<circle class="band" class:on={on === i} data-i={i} cx={middle.x} cy={middle.y} {r} stroke-width={wide + between} />{/each}
    <!-- by hand: at rest the needle stands 7 outside the record -->
    <g transform={`translate(${post.x} ${post.y})`}><g class="arm" {@attach follow('--swing', () => swing(on === undefined ? outer + 7 : bands[on].r), 'carry', 'deg')}>
      <!-- by hand: the head is the last 5 of the arm -->
      <line x1="-7" y1="0" x2={arm} y2="0" /><line class="weight" x1="-6.500" y1="0" x2="-3.500" y2="0" /><line class="head" x1={arm - 5} y1="0" x2={arm - 0.5} y2="0" />
    </g><circle class="post" r="3.600" /><circle class="pin" r="1.300" /></g>
  </svg>
</span>

<style>
  .deck { position: absolute; inset: 0; }
  .disc { --left: 0; --top: 0; --across: 1; --turn: 0turn; position: absolute; left: calc(var(--left) * 100%); top: calc(var(--top) * 100%); width: calc(var(--across) * 100%); height: calc(var(--across) * 100%); border-radius: var(--radius-round); background: var(--canvas); rotate: var(--turn); }
  canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
  /* by hand: the label, as far in as the innermost groove */
  .label { position: absolute; inset: calc(100% * 0.32); }
  /* by hand: the hole in its middle */
  .hole { position: absolute; inset: calc(100% * 0.485); border-radius: var(--radius-round); background: var(--canvas); }
  svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; fill: none; }
  .band { stroke: transparent; pointer-events: stroke; }
  .band.on { stroke: var(--fill-quiet); }
  .arm { --swing: 0.25turn; transform: rotate(var(--swing)); transform-origin: 0 0; stroke: var(--ink); stroke-width: 1.3; stroke-linecap: round; pointer-events: none; }
  .weight { stroke-width: 5; }
  .head { stroke-width: 3.2; }
  .post { fill: var(--ink); }
  .pin { fill: var(--canvas); }
</style>
