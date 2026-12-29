<!--
  Concept piece, not in the kit: one sentence of the briefing, and the one thing you can do about it. The one that is read has all of the ink.
  The same in both forms, only the size of the words is another.
-->
<script lang="ts">
  import { Button, Stack, Swap, Text } from '../../../coastal';
  import { useMotion } from '../../../coastal/materials/linked.svelte';
  import { pointed } from '../../../coastal/materials/pointed';
  import { from } from '../../for-you/media';
  import { face } from '../../hub-rows/going.svelte';
  import type { Hub } from '../../hub/sidebar.svelte';
  import type { Story } from '../list';
  import type { Welcome } from '../welcome.svelte';
  import Name from './Name.svelte';
  let { story, welcome, hub, large = false, on, onread }: { story: Story; welcome: Welcome; hub: Hub; large?: boolean; /** It is the one that is read. */ on: boolean; /** Someone points at it, or is on it with the keyboard. */ onread: () => void } = $props();
  const { follow } = useMotion();
  const said = $derived(welcome.answers[story.id]), kept = $derived(!!welcome.kept[story.id]), size = $derived(large ? 'normal' as const : 'small' as const);
  const meet = (name: string) => hub.meet(name.toLowerCase());
</script>

<div class="line" role="listitem" data-story={story.id} onfocusin={onread} {@attach (node) => pointed(node, (over) => { if (over) onread(); })} {@attach follow('--ink-left', () => (on ? 1 : 0), 'refocus', '')}>
  <Stack gap={large ? 'gap' : 'nest'}>
    <Swap fit="high" id={String(said)} what={{ said }}>{#snippet children({ said })}<Text as="p" role={large ? 'long' : 'title'}>{#if said !== undefined && story.after}{said ? story.after.yes : story.after.no}{:else}{#each story.says as word}{#if typeof word === 'string'}{word}{:else}<Name {large} text={word.text} round={!!word.who} art={word.who ? face(word.who).art : from(0).find(({ id }) => id === word.title)?.wide} onclick={() => (word.who ? meet(word.who) : word.title && hub.shows?.(word.title))} />{/if}{/each}{/if}</Text>{/snippet}</Swap>
    {#if story.act && (said === undefined || !story.after)}
      <Stack across="wrap" gap="nest">
        {#if story.act === 'party'}<Button {size} tinted tone="success" label="Join" onclick={() => welcome.answer(story, true)} /><Button {size} label="Not today" onclick={() => welcome.answer(story, false)} />
        {:else if story.act === 'friend'}<Button {size} tinted tone="success" label="Accept" onclick={() => welcome.answer(story, true)} /><Button {size} label="Decline" onclick={() => welcome.answer(story, false)} />
        {:else if story.act === 'play'}<Button {size} tinted icon="play" label="Play" onclick={() => { welcome.done(); hub.shows?.(story.art); }} /><Button {size} icon="bookmark" label="Later" pressed={kept} whenOn={{ icon: 'check', label: 'Saved' }} onclick={() => welcome.keep(story.id)} />
        {:else if story.act === 'save'}<Button {size} icon="bookmark" label="Later" pressed={kept} whenOn={{ icon: 'check', label: 'Saved' }} onclick={() => welcome.keep(story.id)} />
        {:else if story.act === 'remind'}<Button {size} icon="bell" label="Remind me" pressed={kept} whenOn={{ icon: 'check', label: 'We’ll remind you' }} onclick={() => welcome.keep(story.id)} />
        {:else if story.act === 'backstage'}<Button {size} icon="server" label="Go backstage" onclick={() => { hub.open = true; hub.who = false; if (hub.place !== 'backstage') hub.go('backstage'); }} />{/if}
      </Stack>
    {/if}
  </Stack>
</div>

<style>
  .line { --ink-left: 1; --stays: color-mix(in srgb, var(--canvas) calc((var(--opacity-shade) + var(--ink-left) * (100% - var(--opacity-shade)))), transparent); pointer-events: auto; text-wrap: pretty; }
  /* Only the words step back. A mask on glass would leave it with nothing behind it. */
  .line :global(p) { mask-image: linear-gradient(var(--stays), var(--stays)); }
</style>
