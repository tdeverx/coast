<script lang="ts">
  import {
    coinView,
    bakeMaps,strike,
    estimateDepth
  } from '../../../../../renderers/awards/index.js';
  import {untrack} from 'svelte';
  import type {AwardView, Design, Extend, Inscription, Maps,Face} from '../../../../../renderers/awards/index.js';
  type PreviewMap = Pick<Maps,'height'|'normal'>;
  let {form, design, inscription, moving, side, maps=$bindable(), processing=$bindable(), retry=0, extend, onready}:{form:string;design?:Design;inscription:Inscription;moving:boolean;side?:Face;maps?:PreviewMap[];processing?:string;retry?:number;extend?:Extend;onready?:(view:AwardView|undefined,stage?:HTMLElement)=>void}=$props();
  let stage=$state<HTMLDivElement>(), view=$state.raw<AwardView>(), marks=$state.raw<ReturnType<typeof strike>>(), message=$state('');
  const coin=$derived(form==='coin');
  const finish={base:1,rim:.5,inscription:1,front:.4,back:.6};
  $effect(()=>{
    const host=stage, mint=coin;
    if (!host || host.dataset.coin !== String(mint)) return;
    const bases=mint ? untrack(()=>{
      const dies=strike(inscription); marks=dies;
      return dies.map((_,i)=>bakeMaps(null,i,dies));
    }) : [];
    maps=mint ? bases : undefined;
    let instance:AwardView|undefined;
    try {
      instance=coinView(host,bases,extend);
      instance.illuminate(20);
      if (mint) instance.setWear([.05,.03]);
      for (const [target,matte] of Object.entries(finish)) instance.setFinish(target,target==='rim'?'reverse':'proof',matte,1);
      message='';
      view=instance;
    } catch {message='This award needs WebGL 2 to display its 3D preview.';}
    return ()=>{onready?.(undefined);instance?.destroy();view=undefined;};
  });
  const front=$derived(design?.front), back=$derived(design?.scene);
  let applied:Inscription|undefined;
  $effect(()=>{
    const current=inscription;
    if (!coin || !view) {applied=undefined;return;}
    if (applied && applied!==current) {
      const dies=strike(current);marks=dies;
      const bases=dies.map((_,i)=>bakeMaps(null,i,dies));
      view.setMint(bases);maps=bases;
    }
    applied=current;
  });
  $effect(()=>{
    if (view && design) {
      view.setStyle(form,design);
      onready?.(view,stage);
    }
  });
  $effect(()=>{if (view) view.setMotion(moving);});
  $effect(()=>{
    if(!view || !side || !['coin','ticket','card'].includes(form))return;
    view.showFace(side==='back'?1:0);
  });
  $effect(()=>{
    retry;
    const owner=view, dies=marks;
    const items=[front,back];
    if (!coin || !owner || !dies || items.some(item=>!item)) {processing='';return;}
    let active=true;
    async function emboss(){
      processing='Preparing embossed artwork…';
      let failed=false;
      const updates=[];
      for (const [index,art] of items.entries()) {
        try {art!.depthFrame ??= await estimateDepth(art!.frame);} catch {failed=true;}
        if(!active)return;
        const map=bakeMaps(art!,index,dies!);
        updates.push({index,map:map.normal,height:map.height,mask:map.mask});
      }
      if(!active)return;
      maps=updates.map(update=>({normal:update.map,height:update.height}));
      owner!.refresh(updates);
      processing=failed?'Depth unavailable. Showing luminance relief.':'';
    }
    emboss().catch(()=>{if(active)processing='Could not prepare the relief.';});
    return ()=>{active=false;};
  });
  export function reset() {view?.reset(); if(side==='back') view?.showFace(1);}
  export function flip() {view?.flip();}
</script>
{#key coin}
<!-- svelte-ignore a11y_no_noninteractive_tabindex (Arrow keys rotate the preview.) -->
<div class="award-stage" data-coin={String(coin)} bind:this={stage} role="region" aria-label="3D award. Drag or use arrow keys to rotate." tabindex="0">
  <canvas aria-hidden="true"></canvas>
  {#if message}<p role="status">{message}</p>{/if}
</div>
{/key}
<style>
  .award-stage {position:relative;width:100%;height:100%;min-height:0;touch-action:none;cursor:grab;}
  .award-stage:active {cursor:grabbing;}
  canvas {display:block;width:100%;height:100%;}
  p {position:absolute;inset:45% 0 auto;text-align:center;}
</style>
