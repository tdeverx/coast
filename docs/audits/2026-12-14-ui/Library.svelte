<script>
  import PreviewExample from '../../../src/routes/ui-preview/PreviewExample.svelte';
  import MenuPreviewScope from '../../../src/routes/ui-preview/MenuPreviewScope.svelte';
  import { emptyCustomisation } from '../../../src/routes/ui-preview/props';
  import AuthSurface from '#lib/auth/ui/AuthSurface.svelte';
  import DialogSpecimen from './DialogSpecimen.svelte';
  import { library } from './library.mjs';

  const { query, state:index } = $props();
  const design = query.get('design');
  const variant = design ? Object.values(library[design])[index] : null;
  const name = variant?.reference ?? design ?? query.get('reference');
  const scenario = variant?.scenario ?? query.get('scenario') ?? 'default';
  let values = $state({...variant?.props});
  const custom = $derived(variant?.props ? {...emptyCustomisation(), props:values,slots:variant.slots??{}} : undefined);
</script>

{#snippet specimen()}
  <PreviewExample {name} {scenario} {custom} options={values} initialOpen
    onprop={(key,value)=>values[key]=value}/>
{/snippet}

<main class="library-example">
  {#if query.has('after') && design==='Dialog'}
    <DialogSpecimen {index}/>
  {:else if query.has('after') && ['MetricGrid','FactList','ActivityHeader'].includes(name)}
    <div class="sample-frame"><AuthSurface><div class="sample-inset">{@render specimen()}</div></AuthSurface></div>
  {:else if query.has('after') && name==='WorkMenu'}
    <MenuPreviewScope inline="Actions for " conditions={{}}>
      {@render specimen()}
    </MenuPreviewScope>
  {:else}
    {@render specimen()}
  {/if}
</main>

<style>
  .library-example {min-width:0;width:100%;padding:16px;}
  .sample-frame{width:min(100%,400px);margin-inline:auto}
  .sample-inset{padding:var(--space-panel)}
  .sample-inset :global(.component-specimen){width:100%;min-height:0;justify-items:stretch}
  .sample-inset :global(.reference-example){width:100%}
</style>
