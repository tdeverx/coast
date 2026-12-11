<script lang="ts">
 import DetailCard from '#lib/ui/components/DetailCard.svelte';
 import Button from '#lib/ui/components/Button.svelte';
 import {useClient,reportFailure} from '#lib/ui/client-context.js';
 import {createMutation} from '#lib/ui/mutation.svelte.js';
 import {useRetention} from '#lib/ui/retention.js';
 import {liquidGlass} from '#lib/ui/materials/glass.js';
 import {getContext} from 'svelte';
 import {shelfArtworkReflection,paintShelfReflection,type ShelfArtworkReflection} from '#lib/ui/shelves/artwork-reflection.js';
 import type {GameAchievement} from './enrichment';
 let {achievement,gameId,onchange}:{achievement:GameAchievement;gameId:string;onchange:()=>unknown}=$props();
 const {change,feedback}=useClient();
 const mutation=createMutation(async()=>{},feedback.notify,useRetention());
 reportFailure(()=>mutation.error);
 function save(unlocked:boolean|null){return mutation.run(async()=>{await change(`games/${gameId}/achievements/${achievement.achievementId}`,{unlocked});await onchange();},unlocked===null?'Manual achievement state cleared.':unlocked?'Achievement marked unlocked.':'Achievement marked locked.');}
 const reflections=getContext<ShelfArtworkReflection|undefined>(shelfArtworkReflection);
 function reflectIcon(image:HTMLImageElement){
  $effect(()=>{
   const target=reflections?.forItem(achievement.id),source=achievement.icon;if(!target||!source)return;
   let stop=()=>{};
   function draw(){if(image.getAttribute('src')!==source||!image.naturalWidth)return;stop();const canvas=paintShelfReflection(image,{contain:true});if(canvas)stop=target!.layer.add(canvas,target!.column,{width:image.clientWidth,offset:image.parentElement!.offsetLeft});}
   image.addEventListener('load',draw);if(image.complete)draw();
   return()=>{image.removeEventListener('load',draw);stop();};
  });
 }
</script>
<DetailCard title={achievement.name} leadingLayout="inline" leadingSize={112} obscured={!achievement.unlocked}>
 {#snippet leading()}{#if achievement.icon}<div class="achievement-icon glass" use:liquidGlass={{variant:'clear',renderer:'css',optics:false,surface:{fillOpacity:0,blur:0,refraction:0,brightness:100,saturation:100}}}><img src={achievement.icon} alt="" loading="lazy" {@attach reflectIcon}/></div>{/if}{/snippet}
 <p>{achievement.description}</p>
 {#snippet menu()}
  <Button item icon="check" disabled={mutation.busy||achievement.unlocked===true} onclick={()=>save(true)}>Mark unlocked</Button>
  <Button item icon="close" disabled={mutation.busy||achievement.unlocked===false} onclick={()=>save(false)}>Mark locked</Button>
  {#if achievement.manual}<div class="menu-divider" role="separator"></div><Button item icon="refresh" disabled={mutation.busy} onclick={()=>save(null)}>Clear manual state</Button>{/if}
 {/snippet}
</DetailCard>
<style>
 .achievement-icon{width:112px;height:112px;border-radius:max(0px,calc(var(--detail-card-radius) - var(--detail-card-art-inset,8px)));}
 .achievement-icon img{display:block;width:100%;height:100%;object-fit:contain;border-radius:inherit;}
 @media(prefers-reduced-motion:no-preference){.achievement-icon{transform-origin:center;transition:transform var(--card-hover-duration,320ms) ease-out;}.achievement-icon:hover{transform:scale(var(--media-card-hover-scale,1.03));}}
</style>
