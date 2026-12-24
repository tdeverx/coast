<script module lang="ts">
  export type {FieldChoice} from './field-choice';
  import type {FieldChoice} from './field-choice';
</script>

<script lang="ts">
  import type {IconName} from '#lib/ui/components/Icon.svelte';
  import FieldChoiceCopy from './FieldChoiceCopy.svelte';
  const {label,icon,choice,disabled,note}: {label:string;icon?:IconName;choice:FieldChoice;disabled?:boolean;note?:string}=$props();
  const detailId=$props.id();
</script>

<button type="button" class="menu-row choice" data-field-row data-field-choice {disabled} inert={choice.inactive}
  role={choice.menu?.kind==='action'?'menuitem':choice.menu?.kind==='checkbox'?'menuitemcheckbox':choice.menu?'menuitemradio':undefined} aria-checked={choice.menu&&choice.menu.kind!=='action'?choice.selected:undefined}
  data-menu-keep-open={choice.menu?.keepOpen||undefined}
  aria-label={label} aria-current={!choice.menu&&choice.selected?'true':undefined} aria-describedby={choice.detail?detailId:undefined}
  onmousedown={event=>{if(event.button===0&&!choice.menu)event.preventDefault();}}
  onclick={choice.onselect} onkeydown={choice.onkeydown}>
  <FieldChoiceCopy {label} {icon} {note} scale={choice.scale} image={choice.image}
    alignVisuals={choice.alignVisuals} detail={choice.detail} {detailId}/>
</button>

<style>
  .choice { text-align:start; }
</style>
