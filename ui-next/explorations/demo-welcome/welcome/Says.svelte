<!-- A sentence whose names can be pressed. They open in the hub, so you never lose your place. -->
<script lang="ts">
  import Face from '../../../system/Face.svelte'; import { people, wide } from '../../shared/data'; import { clock } from '../../sidebar/system/hub.svelte'; import type { Story } from '../stories'; import { useStage } from '../stage.svelte';
  let { story }: { story: Story } = $props(); const stage = useStage(); const n = $derived(stage.waitingOn.length);
</script>
{#if story.after && stage.answers[story.id]}{story.after}{:else}{#each story.say as w}{#if typeof w === 'string'}{w}{:else}<button class="word" type="button" data-art-host onclick={e => stage.open(w.go, e)}>{#if w.who}<Face person={people[w.who]} size={28} dot={false} />{:else if w.art}<img data-art src={wide(w.art)} alt="" />{/if}{w.t}</button>{/if}{/each}{#if story.id === 'party'}{#if stage.invite}, for another <b class="nums">{clock(stage.invite.seconds)}</b>.{:else}.{/if}{/if}{#if story.id === 'server' && n}{' '}{n === 1 ? 'One request is' : `${n === 2 ? 'Two' : n} requests are`} waiting for you.{/if}{/if}
<style>
  b { color: var(--invite-gold); font-weight: 800; }
  .word { display: inline-flex; align-items: center; gap: .3em; vertical-align: -.18em; height: 1.3em; padding: 0; margin-inline: 1px; border: 0; background: none; color: #fff; font: inherit; font-weight: 800; letter-spacing: -.025em; cursor: pointer; border-radius: 9px; transition: scale var(--move); } .word:hover { scale: 1.03; } .word:active { scale: .98; }
  .word img { width: 1.55em; height: 1em; object-fit: cover; border-radius: .28em; } .word :global(.face) { width: 1em; height: 1em; }
</style>
