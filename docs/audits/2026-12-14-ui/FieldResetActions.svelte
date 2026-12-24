<script module lang="ts">
  export type FieldResetAction={key:string; label:string; run:(event:MouseEvent)=>void; row?:number};
</script>
<script lang="ts">
  import StrictButton from './StrictButton.svelte';
  const {actions}: {actions:FieldResetAction[]}=$props();
  let below=$state(false);
  function fit(node:HTMLElement){
    const field=node.parentElement!;
    function position(){
      const rect=field.getBoundingClientRect();
      const style=getComputedStyle(node);
      const available=style.direction==='rtl'?rect.left:window.innerWidth-rect.right;
      const needed=(parseFloat(style.getPropertyValue('--space-text'))||2)
        +(node.querySelector('button')?.getBoundingClientRect().width||40)+4;
      below=available<needed;
    }
    const resize=new ResizeObserver(position);
    resize.observe(field);
    window.addEventListener('resize',position,{passive:true});
    window.addEventListener('scroll',position,{capture:true,passive:true});
    position();
    return {destroy(){
      resize.disconnect();
      window.removeEventListener('resize',position);
      window.removeEventListener('scroll',position,true);
    }};
  }
</script>

{#if actions.length}
  <div class="field-reset-actions" class:below use:fit>
    {#each actions as action (action.key)}
      <span style:--reset-row={action.row??0}>
        <StrictButton actionSize="small" finish="clear" iconShape="pill" intent="destructive"
          contentSpec={{icon:'retry',label:action.label}} title={action.label} onclick={action.run}/>
      </span>
    {/each}
  </div>
{/if}

<style>
  .field-reset-actions { position:absolute; inset-inline-start:calc(100% + var(--space-text)); inset-block-start:0; }
  .field-reset-actions > span {
    display:flex;
    position:absolute;
    inset-block-start:calc(var(--editor-menu-frame,var(--menu-frame-inset)) + (var(--field-item-height) - var(--action-small)) / 2 + var(--reset-row) * (var(--field-item-height) + var(--editor-menu-row-gap,var(--menu-inset))));
    inset-inline-start:0;
  }
  .field-reset-actions.below {
    position:static;display:flex;justify-content:flex-end;gap:var(--space-inset);margin-block-start:var(--space-inset);
  }
  .field-reset-actions.below > span {position:static}
</style>
