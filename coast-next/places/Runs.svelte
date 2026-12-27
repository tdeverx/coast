<!-- Several things someone keeps up, each as a number the artwork shows through, with a dot for every time. Pointed at, the pictures behind the number go by. -->
<script lang="ts">
  import { Heads, Text } from './kit';
  let { many, name, line, arts, faces = [] }: { many: number; name: string; line: string; arts: string[]; faces?: { name: string; art?: string }[] } = $props();
  const id = $props.id();
  let long = $state(60);
  const measure = (node: SVGTextElement) => { const read = () => { const box = node.getBBox(); long = box.x + node.getComputedTextLength() + 8; }; read(); void document.fonts.ready.then(read); };
</script>
<div class="runs">
  <svg viewBox="0 0 {long} 100" role="img" aria-label={String(many)}><clipPath {id}><text x="-4" y="97" {@attach measure}>{many}</text></clipPath><g clip-path="url(#{id})"><rect width="100%" height="100%" fill="#777" /><g class="reel" style:--many={arts.length}>{#each [...arts, arts[0]!] as art, i (i)}<image href={art} x={i * 178} width="179" height="100" preserveAspectRatio="xMidYMid slice" />{/each}</g><rect width="100%" height="100%" fill="#fff" opacity=".16" /></g></svg>
  <span class="dots" style:--of={Math.min(many, 12)}>{#each { length: Math.min(many, 12) }, i (i)}<i></i>{/each}</span>
  <div class="words">{#if faces.length}<Heads {faces} />{/if}<span><Text>{name}</Text><Text role="small" quiet>{line}</Text></span></div>
</div>
<style>
  .runs { flex: none; display: grid; gap: var(--space-gap); padding-inline-end: var(--space-gap); }
  svg { height: calc(var(--size-card) * 1.15); overflow: hidden; } text { font: 800 132px/1 var(--font); letter-spacing: -.055em; font-variant-numeric: tabular-nums lining-nums; }
  .reel { animation: by calc(var(--many) * 2.6s) linear infinite paused; } .runs:hover .reel { animation-play-state: running; } @keyframes by { to { transform: translateX(calc(var(--many) * -178px)); } }
  .dots { display: grid; grid-template-columns: repeat(var(--of), 1fr); gap: var(--space-tight); } i { height: var(--space-tight); border-radius: var(--radius-round); background: var(--ink); opacity: var(--opacity-rest); } i:last-child { opacity: 1; }
  .words { min-height: var(--size-control); display: flex; align-items: center; gap: var(--space-nest); }
</style>
