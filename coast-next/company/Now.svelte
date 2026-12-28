<!-- What someone is on right now, on its wide picture. Whoever is Open can be joined without asking. -->
<script lang="ts">
  import Title from '../card/Title.svelte';
  import { useCore } from '../core/core.svelte';
  import * as pool from '../row-styles/pool';
  import type { Someone } from './data';
  import { useCompany } from './state.svelte';
  let { who, named = false }: { who: Someone; /** The row doesn't say who it is. */ named?: boolean } = $props();
  const core = useCore(), company = useCompany(), on = $derived(who.now!), joined = $derived(company.joined(who.name));
  const says = $derived(joined ? (on.open ? 'You’re in' : 'You asked to join') : `${on.at}, ${on.left} min left`);
</script>

<Title title={pool.card(on.thing.title!, named ? `${who.name}, ${says[0]!.toLowerCase()}${says.slice(1)}` : says)} wide caption kind={on.thing.title!.kind === 'show' ? 'series' : 'film'} onopen={() => core.open(on.thing.id)}
  more={{ badges: [{ id: 'who', faces: [who.face], label: who.name }], corners: { 'top-left': ['who'] }, action: { icon: joined ? 'check' : 'party', label: joined ? `Leave ${who.name}` : on.open ? `Join ${who.name}` : `Ask to join ${who.name}`, onclick: () => company.join(who.name) } }} />
