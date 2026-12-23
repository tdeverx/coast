<script lang="ts">import type { Snippet } from 'svelte'; import { useNav, type Nav } from '../system/hub.svelte'; let { children }: { children: Snippet<[Nav]> } = $props(); const nav = useNav();</script>
{@render children(nav)}
