<script lang="ts">
  import type {Snippet} from 'svelte';
  import type {FilterGroup,FilterReset} from '#lib/ui/controls/filters.js';
  import type {ArtworkPriority,MediaCardArtwork,MediaCardOverlay,MediaCardShape} from '#lib/ui/types.js';
  import Button from '#lib/ui/components/Button.svelte';
  import FieldItem from './FieldItem.svelte';
  import MenuFilterItems from './MenuFilterItems.svelte';
  import MenuFieldBranch from './MenuFieldBranch.svelte';
  import RowArtworkItems from './RowArtworkItems.svelte';

  let {title,groups=[],reset,actions,admin=false,artworkOptions=true,mediaKind='screen',
    overridePriority=$bindable(null),overrideShape=$bindable(null),
    overrideArtwork=$bindable(null),overrideOverlay=$bindable(null)}:{
    title:string;groups?:FilterGroup[];reset?:FilterReset;actions?:Snippet;admin?:boolean;artworkOptions?:boolean;
    mediaKind?:'screen'|'music'|'game'|'reading';overridePriority?:ArtworkPriority|null;
    overrideShape?:MediaCardShape|null;overrideArtwork?:MediaCardArtwork|null;overrideOverlay?:MediaCardOverlay|null;
  }=$props();
  let menu=$state<Button>();
  export function openAt(point:{x:number;y:number}){menu?.openAt(point);}
</script>

<Button menu panel compactFieldMenu bind:this={menu} icon="more" label={`Options for ${title}`} title="Row options">
  <MenuFilterItems {groups}/>
  {#if reset}
    {#if groups.length}<div class="menu-divider" role="separator"></div>{/if}
    <FieldItem label="Reset filters" icon="refresh" disabled={reset.disabled}
      choice={{selected:false,menu:{kind:'action',keepOpen:false},onselect:()=>{reset?.run();}}}/>
  {/if}
  {#if actions}
    {#if groups.length||reset}<div class="menu-divider" role="separator"></div>{/if}
    {@render actions()}
  {/if}
  {#if admin}
    {#if groups.length||reset||actions}<div class="menu-divider" role="separator"></div>{/if}
    <MenuFieldBranch label="Admin" icon="shield">
      <RowArtworkItems {artworkOptions} {mediaKind} bind:overridePriority bind:overrideShape bind:overrideArtwork bind:overrideOverlay/>
    </MenuFieldBranch>
  {/if}
</Button>
