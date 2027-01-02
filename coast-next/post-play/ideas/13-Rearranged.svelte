<!-- 13. No new screen: For You itself, put in the order of this moment. Your stars first, then what comes next, what you are in, what is like it, and what is featured. It scrolls like any page. -->
<script module lang="ts">
  export const idea = { group: 'What comes next', name: 'For You, rearranged', says: 'For You itself in the order of this moment: stars, what is next, what you are in, what is like it. It scrolls.' };
</script>
<script lang="ts">
  import { Button, Card, Rating, Stack, Text } from '../../../coastal';
  import { Back, Pic, picks, progress, shelf, type Now } from '../lib';
  let { now }: { now: Now } = $props();
  const it = $derived(now.it), next = $derived(it.next);
</script>

<Back art={it.still} soft dark foot={false} />
<div class="page">
  <div class="first">
    <Stack gap="gap"><Stack gap="nest"><Text quiet>You just watched</Text><Text as="h2" role="hero">{it.name}</Text></Stack><div class="stars"><Rating label="Your rating" bind:value={now.stars} /></div></Stack>
    <div class="upnext"><Pic art={next.title.wide} /><Stack gap="nest"><Text quiet>{next.why}</Text><Text role="title">{next.title.kind === 'show' ? next.name : next.title.name}</Text><Text role="read" lines={2}>{next.story}</Text><Stack across gap="gap"><Button material="clear" icon="play" label="Play now" onclick={now.again} /><Text quiet counts>{now.starts}</Text></Stack></Stack></div>
  </div>
  {#snippet row(title: string, wide: boolean, list: { id: string; name: string; tall: string; wide: string; line?: string }[])}<section><Text as="h3" role="title">{title}</Text><div class="row">{#each list as one (one.id)}<Card shape={wide ? 'wide' : 'poster'} art={wide ? one.wide : one.tall} name={one.name} caption={wide} line={one.line} onclick={() => {}} />{/each}</div></section>{/snippet}
  {@render row('Carry on', true, progress)}
  {@render row(`Because you watched ${it.title.name}`, false, shelf.slice(20, 32))}
  {@render row('Featured this week', true, picks.slice(0, 6))}
  {@render row('Your friends just finished', false, shelf.slice(32, 44))}
</div>

<style>
  .page { position: absolute; inset: 0; display: grid; align-content: start; gap: var(--space-section); padding: var(--mini-high) 0 var(--space-section) var(--space-edge); overflow: hidden auto; scrollbar-width: none; }
  .first { display: grid; gap: var(--space-section); }
  .upnext { display: grid; grid-template-columns: var(--size-panel) minmax(0, 1fr); align-items: center; gap: var(--space-gap); max-width: calc(2.5 * var(--size-panel)); }
  .stars { zoom: 1.6; }
  section { display: grid; gap: var(--space-gap); }
  .row { display: flex; gap: var(--space-gap); }
</style>
