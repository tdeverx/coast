<!-- What stands in anything that opens over the page: the hero of a title or an episode, and its rows. -->
<script lang="ts">
  import { Hero, screen } from '../../coastal';
  import type { Pick } from '../title/play';
  import type { Title } from '../search/brain/library';
  import Doings from './Doings.svelte';
  import { type Going, type Step } from './going.svelte';
  import { leadOf } from './leads';
  import Rest from './Rest.svelte';
  let { step, going, here, small = false, full = false, near = true, onplay }: {
    step: Step; going: Going; here: boolean;
    /** A card with one row. */
    small?: boolean;
    /** All of it on one screen, with its row along the foot. */
    full?: boolean;
    /** Its row is only there when it is this one, or the one before or after it. */
    near?: boolean;
    onplay: (title: Title, pick?: Pick, start?: boolean) => void;
  } = $props();
  const lead = $derived(leadOf(step));
</script>

{#snippet actions()}<Doings {step} {going} whole={small} {onplay} />{/snippet}
{#snippet row()}<Rest {step} {going} brief {onplay} />{/snippet}
<Hero titles={[lead]} covered={!here} {full} row={full && near ? row : undefined} {actions} />
{#if !full}<Rest {step} {going} brief={small} story={screen.narrow && !small} {onplay} />{/if}
