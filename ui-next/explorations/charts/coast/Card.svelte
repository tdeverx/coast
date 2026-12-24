<!-- A kit chart wearing Coast's approved controls. -->
<script lang="ts">
  import type { Snippet } from 'svelte'; import Frame from '../kit/Frame.svelte'; import Button from '../../../components/Button.svelte'; import SegmentedControl from '../../../components/SegmentedControl.svelte'; import type { Table } from '../kit/scale';
  let { ranges, range = $bindable(''), onrange, extra, tools: _tools, ...frame }: { title: string; value: string; note: string; empty?: string; plain?: boolean; table: Table; ranges?: { value: string; label: string }[]; range?: string; onrange?: (v: string) => void; extra?: Snippet; tools?: never; lead?: Snippet; foot?: Snippet; children: Snippet } = $props();
  let asTable = $state(false);
</script>
<div class="card"><Frame {...frame} {asTable}>
  {#snippet tools()}{@render extra?.()}{#if ranges}<SegmentedControl options={ranges} bind:value={range} onchange={onrange} label={frame.title} />{/if}<Button actionSize="small" finish="clear" activeMode="action" active={asTable} activeIcon="close" activeLabel="Show the chart" contentSpec={{ icon: 'list', label: 'Show as a table' }} onclick={() => asTable = !asTable} />{/snippet}
</Frame></div>
<style>.card { container-type: inline-size; min-width: 0; }</style>
