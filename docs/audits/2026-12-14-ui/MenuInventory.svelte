<script lang="ts">
  import {onMount} from 'svelte';
  import MenuPreviewScope from '../../../src/routes/ui-preview/MenuPreviewScope.svelte';
  import PreviewExample from '../../../src/routes/ui-preview/PreviewExample.svelte';
  import {menuConditions,menuEntries} from '../../../src/routes/ui-preview/menu-examples';
  import type {MenuConditions} from '#lib/ui/controls/menu-preview.js';
  import type {LibrarySurface} from '#lib/library.js';
  import RowMenuSpecimen from './RowMenuSpecimen.svelte';

  type Control={id:string;label:string;initial:boolean;requires?:string};
  type Example={id:string;label:string;group:string;controls:Control[]}
    & ({medium:LibrarySurface}|{component:string;scenario:string;inline:string;wrappers?:readonly string[]});
  const dependencies:Record<string,string>={fourK:'requests',existingRequest:'requests',checkIn:'presence',manualCheckIn:'presence'};
  const catalogue:Example[]=[
    ...menuEntries.flatMap(entry=>{
      if(['filter','row-appearance'].includes(entry.value))return [];
      return entry.examples.flatMap((example):Example[]=>!('component' in example)?[]:[{
        id:`${entry.value}:${example.value}`,label:example.label,group:entry.label,
        component:example.component,scenario:example.scenario,inline:entry.inline,wrappers:entry.wrappers,
        controls:menuConditions(entry,example).map(control=>({...control,requires:dependencies[control.id]}))
      }]);
    }),
    ...[['watch','Watch'],['listen','Listen'],['play','Play'],['read','Read']].map(([medium,label]):Example=>({
      id:`row:${medium}`,label,group:'Library & rows',medium:medium as LibrarySurface,
      controls:[
        {id:'mediaType',label:'Media type',initial:medium!=='play'},
        ...(['watch','play'].includes(medium)?[{id:'genre',label:'Genre',initial:true}]:[]),
        {id:'status',label:'Progress or saved state',initial:true},
        {id:'relationships',label:'Relationships',initial:true},
        {id:'available',label:'Availability',initial:true},
        {id:'source',label:'Sources',initial:true},
        {id:'sort',label:'Sort order',initial:true},
        {id:'reset',label:'Reset filters',initial:true},
        {id:'admin',label:'Admin section',initial:false},
        {id:'artwork',label:'Extra artwork choices',initial:true,requires:'admin'},
      ]
    }))
  ];
  const defaultId='media:movie';
  let target=$state(defaultId);
  let overrides=$state<Record<string,boolean>>({});
  const example=$derived(catalogue.find(item=>item.id===target)??catalogue[0]);
  const raw=$derived(Object.fromEntries(example.controls.map(control=>[control.id,overrides[control.id]??control.initial])));
  const values=$derived(Object.fromEntries(example.controls.map(control=>[
    control.id,raw[control.id]&&(!control.requires||raw[control.requires]!==false)
  ])));
  const fixtureKey=$derived(JSON.stringify(values));

  onMount(()=>{
    const host=window as Window & {coastMenuInventory?:{examples:{id:string;label:string;group:string;controls:Control[]}[];defaultId:string}};
    host.coastMenuInventory={defaultId,examples:catalogue.map(({id,label,group,controls})=>({id,label,group,controls}))};
    function update(event:Event){
      const detail=(event as CustomEvent<{target:string;options:Record<string,boolean>}>).detail;
      if(!catalogue.some(item=>item.id===detail?.target))return;
      target=detail.target;
      overrides=detail.options;
    }
    window.addEventListener('coast-menu-inventory',update);
    return ()=>{
      window.removeEventListener('coast-menu-inventory',update);
      delete host.coastMenuInventory;
    };
  });
</script>

<div data-menu-inventory={example.id}>
  {#key example.id}
    {#if 'medium' in example}
      <RowMenuSpecimen medium={example.medium} admin={values.admin} options={values}/>
    {:else}
      {#key fixtureKey}
        <MenuPreviewScope conditions={values as MenuConditions} inline={example.inline} wrappers={example.wrappers}>
          <PreviewExample name={example.component} scenario={example.scenario} initialOpen/>
        </MenuPreviewScope>
      {/key}
    {/if}
  {/key}
</div>

<style>
  [data-menu-inventory]{inline-size:100%;min-inline-size:0}
</style>
