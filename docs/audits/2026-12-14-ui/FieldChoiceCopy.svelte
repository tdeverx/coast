<script lang="ts">
  import type {Snippet} from 'svelte';
  import type {IconName} from '#lib/ui/components/Icon.svelte';
  import type {FieldChoice} from './field-choice';
  import Label from './Label.svelte';
  import './field-note.css';
  const {label,icon,note,detail,detailId,scale='small',image,alignVisuals,branch=false,body,filled,trailing='right',primary=false,danger=false}:{
    label:string;icon?:IconName;note?:string;detail?:string;detailId?:string;
    scale?:FieldChoice['scale'];image?:FieldChoice['image'];alignVisuals?:boolean;branch?:boolean;body?:Snippet;filled?:boolean;trailing?:IconName;primary?:boolean;danger?:boolean;
  }=$props();
</script>

{#if image}
  <img class:thumbnail={image.kind==='thumbnail'} src={image.src} alt=""
    loading="lazy" decoding="async" referrerpolicy="no-referrer"/>
{:else if alignVisuals&&!icon}
  <span class="visual-spacer" aria-hidden="true"></span>
{/if}
<span class="choice-copy">
  {#if body}
    <span class="choice-body" data-label-size={scale} class:danger>
      {#if !image&&icon}<Label {scale} {icon} {filled}/>{/if}
      <span class="choice-body-copy">{@render body()}</span>
    </span>
  {:else}
    <Label {scale} spacing="field" text={label} icon={image?undefined:icon} {filled} tone={danger?'danger':undefined}/>
  {/if}
  {#if detail}<span id={detailId} class="field-note choice-detail">{detail}</span>{/if}
</span>
{#if note}<span class="field-note menu-row-note" class:branch-note={branch} title={branch?note:undefined} aria-hidden="true">{note}</span>{/if}
{#if branch}<span class="choice-end" data-menu-disclosure={primary||undefined} aria-hidden="true"><Label scale="small" icon={trailing}/></span>{/if}

<style>
  .choice-copy { display:grid; flex:1; min-inline-size:0; gap:var(--space-hairline); }
  .choice-body { display:flex;align-items:center;min-inline-size:0;gap:var(--label-gap-field);font-family:var(--font-sans);font-size:var(--label-size);font-weight:var(--label-weight) }
  .choice-body-copy{min-inline-size:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;opacity:var(--field-ink-opacity,.8)}
  .choice-body.danger{color:var(--danger)}
  .choice-end{display:flex;flex:none}
  .choice-detail { white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.15;color:var(--muted);font-size:var(--text-sm); }
  .branch-note { max-inline-size:42%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap; }
  .visual-spacer,img { flex:none; }
  .visual-spacer,img { inline-size:var(--menu-control-icon-size); block-size:var(--menu-control-icon-size); }
  img { object-fit:contain; }
  img.thumbnail { block-size:calc(1.5 * var(--menu-control-icon-size));object-fit:cover;border-radius:var(--segment-inset); }
</style>
