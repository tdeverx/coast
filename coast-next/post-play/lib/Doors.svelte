<!-- Three doors, and no more: the next one, something you are in the middle of, something new for you. The one you point at opens. -->
<script lang="ts">
  import { Button, Stack, Text, Title } from '../../../coastal';
  import { useMotion } from '../../../coastal/materials/linked.svelte';
  import Back from './Back.svelte';
  import { picks, progress } from './data';
  import type { Now } from './now.svelte';
  let { now }: { now: Now } = $props();
  const { share, fade } = useMotion(), it = $derived(now.it);
  let open = $state(0);
  const doors = $derived([
    { says: it.next.why, title: it.next.title, art: it.next.art, part: it.kind === 'episode' ? it.next.name : undefined, line: it.next.facts.join(', '), story: it.next.story, note: now.starts, does: 'Play now' },
    { says: 'Carry on with', title: progress[0]!, art: progress[0]!.large!, part: undefined, line: progress[0]!.line, story: progress[0]!.story, note: '', does: 'Resume' },
    { says: `New for you, ${picks[2]!.match}% match`, title: picks[2]!, art: picks[2]!.large!, part: undefined, line: picks[2]!.why, story: picks[2]!.story, note: '', does: 'Play' },
  ]);
</script>

<div class="doors">
  {#each doors as { says, title, art, part, line, story, note, does }, i (i)}
    <!-- svelte-ignore a11y_no_static_element_interactions (each door has its own button) -->
    <section onpointerenter={() => { open = i; }} {@attach share('--open', () => open === i, 'push')}>
      <Back {art} />
      <div class="words"><Stack gap="gap"><Text quiet>{says}</Text><div class="name"><Title as="h2" name={title.name} logo={title.logo} /></div>{#if part}<Text role="title">{part}</Text>{/if}<Text quiet lines={1}>{line}</Text><div class="more" {@attach fade(() => open === i, 'refocus')}><Stack gap="gap"><div class="story"><Text role="read" lines={3}>{story}</Text></div><Stack across gap="gap"><Button material="clear" icon="play" label={does} onclick={now.again} />{#if note}<Text quiet counts>{note}</Text>{/if}</Stack></Stack></div></Stack></div>
    </section>
  {/each}
</div>

<style>
  .doors { position: absolute; inset: 0; display: flex; gap: var(--space-tight); }
  section { --open: 0; position: relative; flex: calc(1 + 1.6 * var(--open)) 1 0; min-width: 0; overflow: hidden; }
  .words { position: absolute; inset: auto var(--space-edge) calc(var(--space-edge) + var(--size-control) + var(--space-gap)); }
  .more { opacity: 0; visibility: hidden; }
  .story { max-width: var(--width-read); }
  .name { max-width: min(var(--size-panel), 100%); }
</style>
