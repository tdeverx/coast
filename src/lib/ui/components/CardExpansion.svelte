<script lang="ts">
  import Dialog from './Dialog.svelte';
  import {promoteCard,type CardOrigin} from '../card-expansion';
  let {card,origin,open=$bindable(false),label}:{card:HTMLElement|undefined;origin?:CardOrigin;open:boolean;label:string}=$props();
  let visible=$state(false);
  $effect(()=>{if(open)visible=true;});

</script>
<Dialog bind:open={visible} title={label} wide edgeToEdge unframed onrequestclose={()=>open=false}>
  {#snippet heading()}{/snippet}
  <div class="expansion-slot" class:closing={!open} use:promoteCard={{card,origin,open,onclosed:()=>visible=false}}></div>
</Dialog>
<style>
 .expansion-slot{position:relative;min-width:0;overflow:visible;border-radius:var(--media-card-corner-radius);}
 :global(.dialog.unframed)::backdrop{background:transparent;backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);opacity:1;transition:opacity 200ms ease-out;}
 :global(.dialog.unframed:has(.expansion-slot.closing))::backdrop{opacity:0;}
 @starting-style{:global(.dialog.unframed)::backdrop{opacity:0;}}
 @media(prefers-reduced-motion:reduce){:global(.dialog.unframed)::backdrop{transition:none;}}
</style>
