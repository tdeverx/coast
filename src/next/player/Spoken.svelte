<!--
  A film that isn't playing, with something being said, while someone sets how subtitles look in the settings. The options go to the hub, and every change shows on the words at once.
  The picture is the newest movie someone has. What is said is made up.
-->
<script module lang="ts">
  import { startGround, type Ground } from 'coastal/studio';
  /** What it stands on, the next time too. */
  let ground = $state.raw<Ground>(startGround);
</script>
<script lang="ts">
  import { untrack } from 'svelte';
  import { page } from '$app/state';
  import { Cells, Stack, Words, screen, type Wording } from 'coastal';
  import { Background, Studio, type Beside } from 'coastal/studio';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import { useHub } from '../hub/hub.svelte';
  import { allOf } from '../library/lists';
  import { pagesOf } from '../library/pages.svelte';
  import { picturesOf } from '../pictures';
  import Looks from './Looks.svelte';
  import { SAMPLE } from './said';
  let { look = $bindable(), open, onbeside, onclose }: {
    look: Wording;
    /** The side with its options is open. */
    open: boolean;
    onbeside: (beside: Beside | undefined) => void;
    onclose?: () => void;
  } = $props();
  const revision = $derived(contentRevisionKey(page.data, ['tracking'])), list = $derived.by(() => { void revision; return untrack(() => pagesOf(allOf('movie', 'movie', 'added'), revision)); });
  $effect(() => { const mine = list; untrack(() => { if (!mine.known) void mine.first(); }); return () => mine.stop(); });
  const art = $derived(list.items.map((one) => picturesOf(one, true, 'whole')[0]).find(Boolean));
  // Without a picture there is still something to read them on.
  const stood = $derived<Ground>(ground.on === 'art' && !art && list.known ? { ...ground, on: 'dots' } : ground);
  const hub = useHub();
  $effect(() => { if (screen.narrow || (stood.on !== 'dots' && stood.on !== 'none')) return; const was = untrack(() => hub.canvas); hub.canvas = true; return () => { hub.canvas = was; }; });
</script>

{#snippet options()}<Stack><Looks bind:look /><Cells title="Example"><Background bind:ground /></Cells></Stack>{/snippet}
<Studio id="subtitles" title="Subtitles" full low {art} ground={stood} {open} {onbeside} {onclose} {options}><Words {...look}>{SAMPLE}</Words></Studio>
