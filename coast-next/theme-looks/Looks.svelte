<!-- Four looks for the theme picker, as wide as the sidebar. The names on top switch between them, and what can be done is the same in each. -->
<script lang="ts">
  import { Button, Cell, Cells, Field, Segmented } from '../../coastal';
  import type { Themes } from '../materials/themes.svelte';
  import Beads from './Beads.svelte';
  import Posters from './Posters.svelte';
  import Strips from './Strips.svelte';
  import Slabs from './Slabs.svelte';
  let { themes }: { themes: Themes } = $props();
  const looks = { slabs: Slabs, posters: Posters, strips: Strips, beads: Beads };
  let look = $state<keyof typeof looks>('slabs'), tunes = $state(false), pastes = $state(false), words = $state(''), copied: string | undefined = $state();
  const Now = $derived(looks[look]);
  const wrong = $derived(!!words.trim()), did = $derived(!!themes.now && copied === themes.now.id);
  const put = (next: string) => { words = next; if (themes.paste(next)) { words = ''; pastes = false; } };
  const add = () => { themes.add(); tunes = true; };
</script>

<div class="looks">
  <Segmented label="Look" options={Object.keys(looks).map((value) => ({ value, label: value[0]!.toUpperCase() + value.slice(1) }))} bind:value={() => look as string, (to) => { look = to as typeof look; }} />
  <div class="does">
    <Button icon="sliders" label="Adjust" pressed={tunes} onclick={() => (tunes = !tunes)} />
    <span class="rest"></span>
    <Button bare icon={did ? 'check' : 'copy'} label={did ? 'Copied' : 'Copy this theme'} onclick={async () => { const { now } = themes; if (now && await themes.copy(now)) copied = now.id; }} />
    <Button bare icon="link" label="Paste a theme" pressed={pastes} onclick={() => (pastes = !pastes)} />
  </div>
  {#if pastes}<Cells label="Paste a theme" state={wrong ? 'wrong' : undefined} message={wrong ? 'That isn’t a theme from Coast.' : undefined}><Cell icon="link" label="Paste one"><Field placeholder="coast-theme" bind:value={() => words, put} /></Cell></Cells>{/if}
  {#key look}<Now {themes} {tunes} onadd={add} />{/key}
</div>

<style>
  .looks { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-gap); pointer-events: auto; }
  .does { display: flex; align-items: center; gap: var(--space-nest); }
  .rest { flex: 1; }
</style>
