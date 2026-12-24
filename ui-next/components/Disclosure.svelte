<script lang="ts">
  import type {Snippet} from 'svelte';
  import type {IconName} from './internal/Icon.svelte';
  import FieldFrame from './internal/FieldFrame.svelte';
  import DisclosureRow from './internal/DisclosureRow.svelte';
  import FieldItem from './FieldItem.svelte';
  import './internal/field-reveal.css';

  let {label, icon, note, variant='standard', children}: {
    label:string; icon?:IconName; note?:string;
    variant?:'standard'|'grouped'; children:Snippet<[boolean]>;
  }=$props();
  const id=$props.id();
  let expanded=$state(false);
  let trigger=$state<HTMLDivElement>();
  let content=$state<HTMLDivElement>();
  let glassBlockSize=$state<number>();
  let headingFrame=$state<HTMLDivElement>();
  const grouped=$derived(variant==='grouped');
  $effect(()=>{
    const row=headingFrame;
    if(!row)return;
    const measure=()=>{glassBlockSize=row.getBoundingClientRect().height;};
    measure();
    const observer=new ResizeObserver(measure);
    observer.observe(row);
    return ()=>observer.disconnect();
  });

  function toggle() {
    if (expanded && content?.contains(document.activeElement))
      trigger?.querySelector('button')?.focus({preventScroll:true});
    expanded=!expanded;
  }
</script>

{#snippet heading()}
  <div bind:this={headingFrame} data-disclosure-trigger>
    <DisclosureRow {grouped} trigger>
      <FieldItem {label} {icon} bind:pickerRow={trigger}
        picker={{value:note,controls:id,open:expanded,onactivate:toggle}}/>
    </DisclosureRow>
  </div>
{/snippet}

{#snippet reveal()}
  <div {id} bind:this={content} class="reveal" class:open={expanded} inert={!expanded} aria-hidden={!expanded}>
    <div class="clip">
      <div class="nested">
        {@render children(grouped)}
      </div>
    </div>
  </div>
{/snippet}

<div class="disclosure" data-disclosure={variant}>
  <FieldFrame stableFrame framePadding={grouped} plateBlockSize={grouped?undefined:glassBlockSize}>
    <div>{@render heading()}{@render reveal()}</div>
  </FieldFrame>
</div>

<style>
  .disclosure{min-inline-size:0}
  .reveal{display:grid;grid-template-rows:0fr}
  .reveal.open{grid-template-rows:1fr}
  .clip{min-block-size:0;overflow:clip}
  .nested{display:grid;gap:var(--disclosure-gap);padding-block-start:var(--disclosure-gap)}
  [data-disclosure=grouped] .nested{--disclosure-gap:var(--menu-inset)}
  [data-disclosure=standard] .nested{--disclosure-gap:var(--menu-frame-inset)}
  .nested{visibility:hidden}
  .open > .clip > .nested{visibility:visible}
  @media(prefers-reduced-motion:no-preference){
    .reveal{transition:grid-template-rows var(--field-reveal-duration) var(--field-reveal-reverse-ease)}
    .reveal.open{transition-timing-function:var(--field-reveal-ease)}
    /* Move the reveal boundary, never fade or transform a backdrop ancestor.
       Grouped rows can also contain glass controls, such as Toggle or Picker. */
    .nested{transition:visibility 0s linear var(--field-reveal-duration)}
    .open > .clip > .nested{transition:none}
  }
</style>
