<!-- A card in the middle of the page while someone sets it up. The options go to the side of the page, and every change shows on it at once. -->
<script lang="ts">
  import { Swap } from '../../coastal';
  import { Studio, type Beside } from '../../coastal/studio';
  import { kinds, type Kind } from './badges';
  import { hero } from '../for-you/media';
  import { sample } from './titles';
  import Title from './Title.svelte';
  import Where from './Where.svelte';
  let { kind = $bindable(), open, onbeside, onclose }: {
    kind: Kind;
    /** The side with its options is open. */
    open: boolean;
    onbeside: (beside: Beside | undefined) => void;
    onclose?: () => void;
  } = $props();
  let which = $state('all');
  const title = $derived(sample(kind, which));
</script>

{#snippet options()}<Where {kind} onkind={(to) => (kind = to)} sample={which} onsample={(to) => (which = to)} />{/snippet}
<Studio id="card" title={kinds.find(({ id }) => id === kind)!.label} full art={hero.wide} {open} {onbeside} {onclose} {options}>
  <Swap id={title.id} what={{ title, kind }} fit>{#snippet children(now)}<Title title={now.title} kind={now.kind} />{/snippet}</Swap>
</Studio>
