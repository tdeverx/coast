<!-- The one thing you can do about it. Small under a sentence, full size on a story. -->
<script lang="ts">
  import Button from '../../../components/Button.svelte'; import Reactions from '../../sidebar/parts/Reactions.svelte'; import { titles } from '../../shared/data'; import type { Story } from '../stories'; import { useStage } from '../stage.svelte';
  let { story, big = false }: { story: Story; big?: boolean } = $props(); const stage = useStage(), size = $derived(big ? 'regular' as const : 'small' as const), id = $derived(story.id), saved = $derived(!!stage.saved[id]);
  const keep = () => stage.saved[id] = !stage.saved[id];
  const play = () => { stage.skip(true); stage.say({ art: story.art, text: `${titles[story.art].name} is playing`, line: 'Living room', go: { kind: 'title', id: story.art } }); };
</script>
{#if story.act === 'party'}{#if stage.joined || stage.invite}<div class="do"><Button actionSize={size} contentSpec={{ text: stage.joined ? 'Leave' : 'Join', icon: 'party' }} onclick={() => { if (stage.joined) { stage.leave(); stage.answers.party = false; } else stage.reply('party', true); }} />{#if stage.invite}<Button actionSize={size} contentSpec={{ text: 'Not today' }} onclick={() => stage.reply('party', false)} />{/if}</div>{/if}
{:else if story.act === 'friend'}{#if stage.answers.bea === undefined}<div class="do"><Button actionSize={size} contentSpec={{ text: 'Accept', icon: 'check' }} onclick={() => stage.reply('bea', true)} /><Button actionSize={size} contentSpec={{ text: 'Decline' }} onclick={() => stage.reply('bea', false)} /></div>{/if}
{:else if story.act === 'react'}{#if big}<div class="react"><Reactions id={story.who![0]} /></div>{/if}
{:else if story.act === 'play'}<div class="do"><Button actionSize={size} contentSpec={{ text: 'Play', icon: 'play' }} onclick={play} /><Button actionSize={size} activeMode="action" active={saved} activeIcon="check" activeLabel="Saved" contentSpec={{ text: 'Later', icon: 'bookmark' }} onclick={keep} /></div>
{:else if story.act === 'save'}<div class="do"><Button actionSize={size} activeMode="action" active={saved} activeIcon="check" activeLabel="Saved" contentSpec={{ text: 'Later', icon: 'bookmark' }} onclick={keep} /></div>
{:else if story.act === 'remind'}<div class="do"><Button actionSize={size} activeMode="action" active={saved} activeIcon="check" activeLabel="We’ll remind you" contentSpec={{ text: 'Remind me', icon: 'bell' }} onclick={keep} /></div>
{:else if story.act === 'backstage'}<div class="do"><Button actionSize={size} contentSpec={{ text: 'Go backstage', icon: 'server' }} onclick={() => { stage.skip(); stage.enter(); }} /></div>{/if}
<style>.do { display: flex; gap: 8px; flex-wrap: wrap; } .react { width: min(360px, 100%); }</style>
