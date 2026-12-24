<!-- What every universe has below its timeline: routes through it, what is coming, and where your friends are. -->
<script lang="ts">
  import Strip from '../../sidebar/parts/Strip.svelte'; import Route from './Route.svelte'; import Soon from './Soon.svelte'; import Friend from './Friend.svelte'; import { useVerse } from '../verse.svelte'; const v = useVerse();
</script>
<div class="works">
  <section><h2>Routes</h2><Strip gap={16} bleed={false}>{#each v.u.routes as _, i}<Route {i} />{/each}</Strip></section>
  <div class="pair" class:few={v.soon.length < 3}><section><h2>Coming up</h2><Strip gap={16} bleed={false}>{#each v.soon as t (t.id)}<Soon {t} />{/each}</Strip></section>
  <section class="who"><h2>Friends are up to</h2><div class="people">{#each v.friends as f (f.who)}<Friend {...f} />{/each}</div></section></div>
</div>
<style>.works { position: relative; display: grid; gap: 40px; padding: 40px 0 120px; } section { display: grid; gap: 12px; min-width: 0; align-content: start; } h2 { font: 800 20px/28px var(--font-sans); letter-spacing: -.02em; padding-left: var(--page); } section > :global(.strip) { padding-inline: var(--page); scroll-padding-inline: var(--page); } .pair { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 40px 0; } .few { grid-template-columns: auto minmax(0, 1fr); } .people { display: grid; gap: 8px; padding-inline: var(--page); max-width: 520px; } @media (max-width: 1023px) { .pair, .few { grid-template-columns: minmax(0, 1fr); } .people { max-width: none; } }</style>
