<!--
  Shows how far things stand from the side of what they are in, in px: text and icons in one colour, pictures and buttons in another.
  For building only. It draws beside the page, and the glass never sees it.
-->
<script lang="ts">
  type Space = { x: number; y: number; wide: number; high: number; body: boolean; end: boolean };
  let spaces = $state.raw<Space[]>([]);
  const bodies = '.coastal-surface, .bar-pill, .cell[data-fit], .media, .track, .face, .cover';
  const seen = (node: Element) => {
    const box = node.getBoundingClientRect();
    return box.width > 1 && box.top < innerHeight && box.bottom > 0 && node.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  };
  /** Text is as wide as its words, not as the box it stands in. */
  const boxOf = (node: Element) => {
    if (!node.matches('.text')) return node.getBoundingClientRect();
    const words = document.createRange();
    words.selectNodeContents(node);
    return words.getBoundingClientRect();
  };
  function read() {
    const found: Space[] = [];
    for (const root of document.querySelectorAll('.coastal-surface[data-lg-surface], .coastal-surface, .bar-pill, .cell[data-fit]')) {
      if (!seen(root) || root.matches('[data-shape="circle"]')) continue;
      const side = root.getBoundingClientRect();
      const inside = [...root.querySelectorAll(`${bodies}, [data-share]`)].filter((node) => node.parentElement!.closest(bodies) === root && !node.closest('[data-lg-ignore]') && !node.matches('[data-material="line"], [data-material="none"]') && seen(node));
      if (!inside.length) continue;
      const boxes = inside.map((node) => ({ box: boxOf(node), body: node.matches(bodies) }));
      const first = boxes.reduce((a, b) => (b.box.left < a.box.left ? b : a)), last = boxes.reduce((a, b) => (b.box.right > a.box.right ? b : a));
      const at = (one: typeof first) => one.box.top + one.box.height / 2;
      found.push({ x: side.left, y: at(first), wide: first.box.left - side.left, high: first.box.height, body: first.body, end: false });
      // A line that is wider than what it says ends where it ends.
      if (side.right - last.box.right <= side.width / 4) found.push({ x: last.box.right, y: at(last), wide: side.right - last.box.right, high: last.box.height, body: last.body, end: true });
    }
    spaces = found.filter((space) => space.wide > 0);
  }
  $effect(() => {
    const again = setInterval(read, 250);
    read();
    return () => clearInterval(again);
  });
</script>

<svg data-lg-ignore aria-hidden="true">
  {#each spaces as { x, y, wide, high, body, end }, i (i)}
    <g class:body><rect {x} y={y - high / 2} width={wide} height={high} /><text x={end ? x : x + wide} y={y - high / 2} text-anchor={end ? 'start' : 'end'}>{Math.round(wide * 10) / 10}</text></g>
  {/each}
</svg>

<style>
  svg { position: fixed; inset: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none; font: var(--text-small); }
  rect, text { fill: var(--warning); }
  .body > * { fill: var(--success); }
  rect { fill-opacity: var(--opacity-shade); }
</style>
