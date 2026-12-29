<!-- Concept piece, not in the kit: 1 and 2 on a title's own page, where the artwork is there already. `tile` stands on the quiet fill, `open` on the page itself. -->
<script lang="ts">
  import { Avatar, Text } from '../../../coastal';
  import { useNearby } from '../../../coastal/elements/nearby.svelte';
  import { wait, type Review } from '../said';
  import Stars from './Stars.svelte';
  let { one, as, onclick }: { one: Review; as: 'tile' | 'open'; onclick: () => void } = $props();
  const here = useNearby();
</script>

<button type="button" data-as={as} data-corner={as === 'tile' ? '' : undefined} class:aside={here.aside} {onclick} {@attach here.watch}>
  <Stars {one} />
  <span class="words"><Text role={as === 'tile' ? 'title' : 'read'} quiet={!one.words} lines={3}>{one.words ?? wait}</Text></span>
  <span class="who"><Avatar {...one.from} /><Text lines={1}>{one.from.name}</Text></span>
</button>

<style>
  button { --side: var(--size-card); display: flex; flex: none; flex-direction: column; gap: var(--space-gap); width: var(--size-panel); padding: 0; border: 0; background: none; color: inherit; font: inherit; text-align: start; cursor: pointer; transition: background var(--motion), opacity var(--motion); }
  [data-as='tile'] { --corner: var(--radius); height: calc(0.75 * var(--size-card)); padding: var(--space-gap); background: var(--fill-quiet); }
  [data-as='tile']:is(:hover, :focus-visible) { background: var(--fill-ahead); }
  [data-as='open'] { align-self: start; gap: var(--space-nest); }
  .aside { opacity: var(--opacity-rest); }
  [data-as='tile'] .words { flex: 1; min-height: 0; }
  .who { --outer-height: var(--size-control-small); display: flex; align-items: center; gap: var(--space-nest); }
</style>
