<script lang="ts">import type { Who } from './lore'; let { who, size = 64 }: { who: Who; size?: number } = $props();</script>
<svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="50" fill={who.hue} /><g transform="translate(18 18) scale(.64)">{#if who.id === 'Peter'}<path d={who.sign} fill="none" stroke={who.ink} stroke-width="6" />{:else}<path d={who.sign} fill={who.ink} fill-rule="evenodd" />{/if}</g></svg>
<style>svg { display: block; flex: none; }</style>
