<script lang="ts">
  import MenuPreviewScope from '../../../src/routes/ui-preview/MenuPreviewScope.svelte';
  import RowMenu from './RowMenu.svelte';
  import {librarySortOptions,librarySelections,libraryGenres,gameGenres,librarySegments,type LibrarySurface} from '#lib/library.js';
  import type {FilterGroup} from '#lib/ui/controls/filters.js';
  const {admin=false,medium='watch',options={}}:{admin?:boolean;medium?:LibrarySurface;options?:Record<string,boolean>}=$props();
  const visible=(key:string)=>options[key]!==false;
  let selected=$state<Record<string,string>>({});
  const all={value:'all',label:'All'};
  function pick(label:string, options:FilterGroup['options'],section?:FilterGroup['section']):FilterGroup{
    return {label,options,section,value:selected[label]??options[0].value,change:value=>selected[label]=value};
  }
  const groups=$derived([
    ...(visible('mediaType')?[pick('Media type',medium==='listen'?librarySelections.listen:medium==='read'?[all,{value:'book',label:'Books'},{value:'comic',label:'Comics'}]:[all,{value:'movie',label:'Movies'},{value:'show',label:'Shows'}])]:[]),
    ...(visible('genre')&&['watch','play'].includes(medium)?[pick('Genre',[all,...(medium==='play'?gameGenres:libraryGenres).map(genre=>({value:genre,label:genre}))])]:[]),
    ...(visible('status')?[pick({watch:'Watch status',listen:'Saved',play:'Playthrough status',read:'Reading status'}[medium],
      medium==='listen'?librarySegments.filter(option=>['all','later','favourites'].includes(option.value)):librarySelections[medium],'activity')]:[]),
    ...(visible('relationships')?[pick('Relationships',[all,{value:'collected',label:'Collected'},{value:'later',label:'Later'},{value:'favourite',label:'Favourites'}],'activity')]:[]),
    ...(visible('available')?[pick('Availability',[all,{value:'available',label:{watch:'Available to watch',listen:'Available to listen',play:'Owned',read:'Available to read'}[medium]},{value:'partial',label:'Partial'},{value:'unavailable',label:'Missing'},{value:'unknown',label:'Unknown'}],'access')]:[]),
    ...(visible('source')?[pick('Sources',[all,{value:'home',label:'Preview Jellyfin'},{value:'archive',label:'Preview archive'}],'access')]:[]),
    ...(visible('sort')?[pick('Sort by',librarySortOptions,'order')]:[])
  ]);
</script>

<MenuPreviewScope inline="Options for Library" conditions={{}}>
  <RowMenu title="Library" {admin} {groups} artworkOptions={visible('artwork')} mediaKind={{watch:'screen',listen:'music',play:'game',read:'reading'}[medium] as 'screen'|'music'|'game'|'reading'}
    reset={visible('reset')?{disabled:!Object.keys(selected).length,run:()=>selected={}}:undefined}/>
</MenuPreviewScope>
