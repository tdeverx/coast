<script lang="ts">
  import Label from './Label.svelte';
  import OperationProgress from '#lib/ui/components/OperationProgress.svelte';

  type Item = {
    label:string; value:string|number|null; detail?:string; comparison?:string;
    text?:boolean; href?:string; external?:boolean; fraction?:number;
  };
  let { items, layout }: {items:Item[]; layout:'rows'|'grid'} = $props();
</script>

<dl class:metrics={layout==='grid'} data-display={layout}>
  {#each items as item}
    {@const value=typeof item.value==='number'?item.value.toLocaleString():item.value??'No data'}
    <div>
      <dt>
        {#if layout==='grid' && item.href}
          <Label text={item.label} href={item.href}/>
        {:else}
          <Label text={item.label}/>
        {/if}
      </dt>
      <dd class:missing={item.value===null}>
        {#if layout==='rows' && item.href && value && item.value!==null}
          <Label href={item.href} text={value} external={item.external}/>
        {:else}
          <Label text={value} scale={layout==='rows'?'regular':item.text?'large':'heading'}/>
        {/if}
        {#if item.detail}<small>{item.detail}</small>{/if}
        {#if item.comparison}<small>{item.comparison}</small>{/if}
        {#if item.fraction!=null && Number.isFinite(item.fraction)}
          {@const fraction=Math.max(0,Math.min(1,item.fraction))}
          <OperationProgress label={item.label} processed={fraction} total={1} valueText={Math.round(fraction*100)+'%'}/>
        {/if}
      </dd>
    </div>
  {/each}
</dl>

<style>
  dl,dl>div,dd{display:grid;min-width:0;margin:0;overflow-wrap:anywhere}
  dt,dd{min-width:0}
  dt,small,.missing{color:var(--muted)}
  dd{gap:var(--space-inset);font-variant-numeric:tabular-nums}
  small{font-size:var(--text-sm);line-height:var(--leading-normal)}
  dl:not(.metrics)>div{grid-template-columns:minmax(0,1fr) minmax(0,1.8fr);gap:var(--space-group);align-items:baseline}
  dl:not(.metrics)>div+div{margin-top:var(--space-group);padding-top:var(--space-group);border-top:var(--space-hairline) solid var(--line)}
  dl:not(.metrics) dd{text-align:end;justify-items:end}
  .metrics{grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--space-section) var(--space-panel);align-items:start}
  .metrics>div{gap:var(--space-tight)}
  .metrics dd{gap:var(--space-tight)}
</style>
