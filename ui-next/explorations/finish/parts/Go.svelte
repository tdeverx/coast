<!-- The main button. It says what it does now: count, start, read, or wait for the day. -->
<script lang="ts">
  import Button from '../../../components/Button.svelte'; import type { Flow } from '../flow.svelte'; let { flow, from }: { flow: Flow; from?: () => Element | null } = $props();
  const n = $derived(flow.c.next), text = $derived(n.waiting ? flow.saved ? 'We’ll remind you' : n.go : flow.counting ? `${n.go} in ${flow.left}` : n.go), icon = $derived(n.waiting ? flow.saved ? 'check' as const : 'bell' as const : n.go === 'Read' ? 'library' as const : 'play' as const);
</script>
<div class="go"><span class="nums" data-main><Button actionSize="regular" contentSpec={{ text, icon }} onclick={() => flow.play(from?.() ?? null)} /></span>
  {#if flow.counting}<Button actionSize="regular" finish="clear" iconShape="circle" contentSpec={{ icon: 'pause', label: 'Wait, don’t start by itself' }} onclick={() => flow.hold()} />{/if}</div>
<style>.go { display: flex; gap: 8px; } .go span { display: contents; }</style>
