<!--
  Concept piece, not in the kit: one sentence of the greeting, and the one thing you can do about it. The sentence that is read has all of the ink. In the others the words step back, and the names, which is what you press, less so.
-->
<script lang="ts">
  import { Button, Stack, Swap, Text } from '../../../coastal';
  import { from } from '../../for-you/media';
  import { face } from '../../hub-rows/going.svelte';
  import type { Hub } from '../../hub/sidebar.svelte';
  import type { Story } from '../list';
  import type { Welcome } from '../welcome.svelte';
  import Name from './Name.svelte';
  let { story, welcome, hub }: { story: Story; welcome: Welcome; hub: Hub } = $props();
  const said = $derived(welcome.answers[story.id]), kept = $derived(!!welcome.kept[story.id]), read = $derived(welcome.read === story.id);
  /** Someone who is not a friend yet has no page here, so that leads to everyone. */
  const meet = (name: string) => { const id = name.toLowerCase(); hub.meet(hub.friends.of(id) ? id : undefined); };
</script>

<!-- An answer takes the place of the sentence and its buttons in one go, and what is under it closes up. -->
<div role="listitem" data-arrives data-story={story.id}><Swap fit="high" id={story.after && said !== undefined ? String(said) : 'asks'} what={{ said: story.after && said }}>{#snippet children({ said })}
  <Stack gap="nest">
    <p>{#each said === undefined || !story.after ? story.says : said ? story.after.yes : story.after.no as word}{#if typeof word === 'string'}<Text role="title" quiet={!read}>{word}</Text>{:else}<Name text={word.text} {read} round={!!word.who} art={word.who ? face(word.who).art : from(0).find(({ id }) => id === word.title)?.wide} onclick={() => (word.who ? meet(word.who) : word.title && hub.shows?.(word.title))} />{/if}{/each}</p>
    {#if story.act && said === undefined}
      <Stack across="wrap" gap="nest">
        {#if story.act === 'party'}<Button size="small" tinted tone="success" label="Join" onclick={() => welcome.answer(story, true)} /><Button size="small" label="Not today" onclick={() => welcome.answer(story, false)} />
        {:else if story.act === 'friend'}<Button size="small" tinted tone="success" label="Accept" onclick={() => welcome.answer(story, true)} /><Button size="small" label="Decline" onclick={() => welcome.answer(story, false)} />
        {:else if story.act === 'play'}<Button size="small" tinted icon="play" label="Play" onclick={() => { hub.shows?.(story.art); }} />
        {:else if story.act === 'save'}<Button size="small" icon="bookmark" label="Later" pressed={kept} whenOn={{ icon: 'check', label: 'Saved' }} onclick={() => welcome.keep(story.id)} />
        {:else if story.act === 'remind'}<Button size="small" icon="bell" label="Remind me" pressed={kept} whenOn={{ icon: 'check', label: 'We’ll remind you' }} onclick={() => welcome.keep(story.id)} />
        {:else if story.act === 'backstage'}<Button size="small" icon="server" label="Go backstage" onclick={() => { if (hub.place !== 'backstage') hub.go('backstage'); }} />{/if}
      </Stack>
    {/if}
  </Stack>
{/snippet}</Swap></div>

<style>
  /* A line is as high as the pictures in it, so they never push two lines apart. */
  p { --line: calc(var(--size-icon-large) + var(--space-tight)); margin: 0; font: var(--text-title); line-height: var(--line); letter-spacing: var(--tracking-tight); text-wrap: pretty; }
  /* The words between the names run on in one sentence. */
  p > :global(.text) { display: inline; line-height: inherit; }
</style>
