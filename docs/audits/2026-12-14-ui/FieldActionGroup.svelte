<script lang="ts">
  import type {Snippet} from 'svelte';
  import type {IconName} from '#lib/ui/components/Icon.svelte';
  import Label from './Label.svelte';
  const {label,icon,describedBy,children,busy,distribution}:{label:string;distribution?:'even';icon?:IconName;describedBy?:string;children:Snippet;busy?:boolean}=$props();
  function move(event:KeyboardEvent){
    if(!['ArrowLeft','ArrowRight'].includes(event.key)||event.defaultPrevented)return;
    const root=event.currentTarget as HTMLElement;
    const controls=[...root.querySelectorAll<HTMLElement>('[data-field-group-control]:not(:disabled,[aria-disabled=true])')];
    const index=controls.findIndex(control=>control===event.target);
    if(index<0||controls.length<2)return;
    const rtl=getComputedStyle(root).direction==='rtl';
    const forward=(event.key==='ArrowRight')!==rtl;
    event.preventDefault();
    event.stopPropagation();
    const next=controls[(index+(forward?1:-1)+controls.length)%controls.length];
    next.focus({preventScroll:true});
    next.scrollIntoView({inline:'nearest',block:'nearest'});
  }
</script>
<div class="menu-row" data-field-row data-field-action-group data-field-action-distribution={distribution} data-menu-interactive
  role="group" aria-label={label} aria-describedby={describedBy} aria-busy={busy||undefined} onkeydown={move}>
  <span class="caption field-caption" data-field-action-caption aria-hidden="true">
    <Label scale="small" spacing="field" text={label} {icon}/>
  </span>
  <div class="rail" data-field-action-rail>{@render children()}</div>
</div>

<style>
  .caption{display:inline-flex;align-items:center;flex:1 1 0;min-inline-size:0}
  .rail{
    display:flex;flex:0 0 auto;flex-wrap:nowrap;align-items:center;justify-content:flex-end;
    min-inline-size:0;gap:var(--field-action-gap);
    padding-block:clamp(0px,calc((var(--field-item-height) - var(--field-action-hit-size)) / 2),var(--field-action-rail-inset));
    overflow:visible;
  }
</style>
