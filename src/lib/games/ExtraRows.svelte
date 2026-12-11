<script lang="ts">
 import {untrack} from 'svelte';
 import type {GameInsights} from './enrichment';
 import Shelf from '#lib/ui/components/Shelf.svelte';
 import SegmentedControl from '#lib/ui/components/SegmentedControl.svelte';
 let {data,busy,ready,error,activate,retry,href,section,relationship}:{data:GameInsights;busy:boolean;ready:boolean;error:string;activate:()=>void;retry:()=>unknown;href:(section:string)=>string;section?:string|null;relationship?:string|null}=$props();
 let selection=$state(untrack(()=>relationship??'Similar games'));
 const groups=$derived([...new Set(data.related.map(item=>item.relationship))]);
 const selected=$derived(groups.includes(selection)?selection:groups[0]);
</script>
{#snippet segments(layeredGlass=false)}<SegmentedControl label="Related titles selection" {layeredGlass} value={selected??''} options={groups.map(value=>({value,label:value}))} onchange={value=>selection=value}/>{/snippet}
{#if !section||section==='related'}<Shelf title="Related titles" mediaKind="game" items={data.related.filter(entry=>entry.relationship===selected)}
 layout={section?'grid':'row'} href={!section?`${href('related')}&relationship=${encodeURIComponent(selected??'')}`:undefined} segments={groups.length>1?segments:undefined}
 styleSegment={selected} {busy} onactivate={activate} hideEmpty={ready&&!data.related.length} {error} {retry}/>{/if}
