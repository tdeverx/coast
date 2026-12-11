<script lang="ts">
 import Shelf from './Shelf.svelte';
 import DetailCard from './DetailCard.svelte';
 import ReviewCard from './ReviewCard.svelte';
 import Button from './Button.svelte';
 import RowFilter from './RowFilter.svelte';
 import SegmentedControl from './SegmentedControl.svelte';
 import type {DetailRowsModel,DetailFailure} from '../pages/detail-rows';
 let {model,section}:{model:DetailRowsModel;section?:string|null}=$props();
 const insight=$derived(model.insights?.tabs.find(tab=>tab.value===model.insights?.selection));
 const credit=$derived(model.credits?.groups.find(group=>group.value===model.credits?.selection));
 const failureText=(items:DetailFailure[]=[])=>items.map(value=>value.message).join(' ');
 const retryFailures=(items:DetailFailure[]=[])=>Promise.all(items.map(value=>value.retry()));
</script>
{#snippet creditSegments(layeredGlass = false)}<SegmentedControl label="Credits selection" value={model.credits!.selection} onchange={model.credits!.select}
 {layeredGlass} options={model.credits!.groups.map(({value,label,people,busy})=>({value,label,disabled:!busy&&!model.credits!.errors?.length&&!people.length}))} />{/snippet}
{#snippet reviewSegments()}
 {@const reviews = model.reviews!}
 <SegmentedControl label="Review source" value={reviews.selection}
   options={reviews.options}
   onchange={value=>reviews.select?.(value)} />
{/snippet}
{#snippet insightSegments()}<SegmentedControl label="Insights selection" value={model.insights!.selection} onchange={model.insights!.select} options={model.insights!.tabs.map(({value,label,panels,content,busy,confirmed,errors})=>({value,label,disabled:confirmed!==false&&!!panels&&!panels.length&&!content&&!busy&&!errors?.length}))} />{/snippet}
{#if model.credits&&(!section||section==='credits')}
 <Shelf segments={model.credits.groups.length>1?creditSegments:undefined} styleSegment={model.credits.selection} title="Credits" size="circle"
  artworkOptions={false} enrichSocial={false} preserveHeight layout={section?'grid':'row'} href={!section?model.credits.href:undefined}
  onactivate={model.credits.activate} items={credit?.people??[]} error={failureText(model.credits.errors)} retry={()=>retryFailures(model.credits?.errors)}
  hideEmpty={model.credits.hideEmpty??false} busy={credit?.busy}/>
{/if}
{#if model.reviews&&(!section||section==='reviews')}
 <Shelf styleSegment={model.reviews.selection} segments={model.reviews.options.length>1?reviewSegments:undefined} title="Reviews" size="panel" artworkOptions={false} preserveHeight layout={section?'grid':'row'} href={!section?model.reviews.href:undefined} onactivate={model.reviews.activate} busy={model.reviews.busy} hasMore={!!section && !!model.reviews.more} onend={section?model.reviews.more:undefined} itemCount={model.reviews.items.length} error={failureText(model.reviews.errors)} retry={()=>retryFailures(model.reviews?.errors)} hideEmpty={model.reviews.selection==='all'}>
  {#snippet children()}
   {#each model.reviews!.items as review(`${review.source}:${review.id}`)}<ReviewCard {review}/>{/each}

   {#if !section&&model.reviews!.more}<Button emphasis="subtle" disabled={model.reviews!.busy} onclick={model.reviews!.more}>Load more reviews</Button>{/if}
  {/snippet}
 </Shelf>
{/if}
{#if model.insights&&(!section||section==='insights'||section==='activity'&&model.insights.tabs.some(tab=>tab.value==='activity'))}
 <Shelf styleSegment={model.insights.selection} segments={model.insights.tabs.length>1?insightSegments:undefined} title="Insights" size="panel" artworkOptions={false} preserveHeight layout={section?'grid':'row'} href={!section?model.insights.href:undefined} onactivate={model.insights.activate} busy={insight?.busy} error={failureText(insight?.errors)} retry={()=>retryFailures(insight?.errors)}>
  {#snippet controls()}{#if insight?.filters?.length}<RowFilter groups={insight.filters} />{/if}{/snippet}
  {#snippet children()}
   {#each insight?.panels??[] as panel}<DetailCard {...panel} />{/each}
   {@render insight?.content?.()}
  {/snippet}
 </Shelf>
{/if}
