<script lang="ts">
  import CountdownDigits from './CountdownDigits.svelte';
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
  <CountdownDigits value={remaining}/>
  <span class="sr-only" role="timer" aria-label={`Next episode starts in ${remaining} seconds`}></span>
</div>

<style>
  .countdown{position:absolute;inset:0;z-index:4;display:grid;place-content:center;justify-items:center;gap:8px;color:white;pointer-events:none;transition:opacity var(--fast);}
</style>
