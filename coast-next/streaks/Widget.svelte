<!-- What every widget does the same: it knows how large it is, comes once it is near, and hears which part a pointer or the arrow keys are on. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { nearScreen } from '../../coastal/materials/near';
  import { resized } from '../../coastal/materials/resized';
  import { useSpring } from '../../coastal/materials/spring';
  import type { Take } from './streak';
  let { label, many, children }: { label: string; many: number; children: Snippet<[Omit<Take, 'streak'>]> } = $props();
  let w = $state(0), h = $state(0), near = $state(false), grown = $state(0), lit = $state<number>(), lift = $state(0);
  const grows = useSpring('refocus', 0, () => { grown = Math.min(many, grows.value); });
  const lifts = useSpring('carry', 0, () => { lift = lifts.value; if (!on && lift < 0.01) lit = undefined; });
  let on = false;
  const point = (to?: number) => {
    if (to === undefined) { if (on) { on = false; lifts.to(0); } return; }
    if (on && to === lit) return;
    on = true; lit = to; lifts.at(0); lifts.to(1);
  };
  const box: Attachment<HTMLElement> = (node) => {
    const off = resized(() => { w = node.clientWidth; h = node.clientHeight; }, node), past = nearScreen(node, (is) => { near = is; });
    return () => { off(); past(); };
  };
  // by hand: a little more than all of them, so the last one is there before the spring rests
  $effect(() => { if (near && w) grows.to(many + 0.5); });
  $effect(() => () => { grows.stop(); lifts.stop(); });
  const over = (event: PointerEvent) => { const at = (event.target as Element).closest('[data-time]')?.getAttribute('data-time'); point(at ? Number(at) : undefined); };
  const keys = (event: KeyboardEvent) => {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!by) return;
    event.preventDefault(); point(Math.min(many - 1, Math.max(0, (lit ?? many) + by)));
  };
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
<div class="widget" role="group" aria-label={label} tabindex="0" {@attach box} onpointermove={over} onpointerdown={over} onpointerleave={() => point()} onkeydown={keys} onblur={() => point()}>
  {#if near && w}{@render children({ w, h, grown, lit, lift })}{/if}
</div>

<style>
  .widget { position: relative; width: 100%; height: 100%; border-radius: var(--radius); }
</style>
