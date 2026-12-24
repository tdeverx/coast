<!-- What you can do about someone's stream: say something, or end it. -->
<script lang="ts">
  import Button from '../../../components/Button.svelte'; import { useStage, type Stream } from '../stage.svelte'; let { stream }: { stream: Stream } = $props(); const stage = useStage(); let saying = $state(false);
  const sent = $derived(stage.sent[stream.who]);
</script>
<div class="handle"><span>{#if sent}Sent: {sent}{:else}{stream.device}, {stream.mode.toLowerCase()}{/if}</span>
  <div class="acts">{#if saying}{#each ['Restarting in 10 minutes', 'Is it playing well?'] as t}<Button actionSize="small" contentSpec={{ text: t }} onclick={() => { stage.message(stream.who, t); saying = false; }} />{/each}<Button actionSize="small" iconShape="circle" contentSpec={{ icon: 'close', label: 'Never mind' }} onclick={() => saying = false} />
    {:else}<Button actionSize="small" contentSpec={{ text: 'Message', icon: 'broadcast' }} onclick={() => saying = true} /><Button actionSize="small" intent="destructive" contentSpec={{ text: 'Stop', icon: 'stop' }} onclick={() => stage.end(stream.who)} />{/if}</div></div>
<style>.handle { display: grid; gap: 8px; } span { font: var(--detail); padding-left: 4px; text-shadow: 0 1px 6px rgb(0 0 0 / .6); } .acts { display: flex; gap: 6px; flex-wrap: wrap; }</style>
