<script lang="ts">
  import {onMount,untrack} from 'svelte';
  let {seconds=15,paused=false,oncomplete}:{seconds?:number;paused?:boolean;oncomplete:()=>void}=$props();
  let remaining=$state(untrack(()=>seconds));
  onMount(()=>{
    let last=performance.now(),elapsed=0,finished=false;
    const resetClock=()=>{last=performance.now();};
    const timer=setInterval(()=>{
      if(finished)return;
      const now=performance.now();
      if(!document.hidden&&!paused)elapsed+=now-last;
      last=now;
      remaining=Math.max(0,Math.ceil(seconds-elapsed/1000));
      if(remaining===0){finished=true;clearInterval(timer);oncomplete();}
    },100);
    document.addEventListener('visibilitychange',resetClock);
    return()=>{finished=true;clearInterval(timer);document.removeEventListener('visibilitychange',resetClock);};
  });
</script>

<div class="countdown">
  <span class="digit" aria-hidden="true">{#each [...String(remaining)].reverse() as character,index(index)}<span class="digit-place">{#key character}<span class="glyph">{character}</span>{/key}</span>{/each}</span>
  <span class="sr-only" role="timer" aria-label={`Next episode starts in ${remaining} seconds`}></span>
</div>

<style>
  .countdown{position:absolute;inset:0;z-index:4;display:grid;place-content:center;justify-items:center;gap:8px;color:white;pointer-events:none;transition:opacity var(--fast);}
  .digit{display:flex;flex-direction:row-reverse;align-items:center;justify-content:center;position:relative;overflow:hidden;min-width:calc(2ch + 12px);padding-inline:6px;height:1.2em;font-size:var(--text-playback-countdown);line-height:var(--leading-solid);font-weight:var(--weight-strong);font-variant-numeric:tabular-nums;}
  .digit-place{display:grid;place-items:center;width:1ch;}
  .glyph{grid-area:1/1;display:block;}

  @media(prefers-reduced-motion:no-preference){.glyph{animation:resolve 440ms ease-out both;}}
  @keyframes resolve{from{filter:blur(5px);opacity:0;transform:translateY(15%);}to{filter:none;opacity:1;transform:translateY(0);}}
</style>
