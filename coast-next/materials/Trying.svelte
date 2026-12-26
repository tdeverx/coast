<!-- Picking a theme, in three ways to compare, and how subtitles look. The whole app changes along, and so does the picture behind. -->
<script lang="ts">
  import { tick, untrack } from 'svelte';
  import { Button, Cell, Cells, Picker, Section, Stack, Swap, Themes as Grid, Words, screen } from '../../coastal';
  import { Studio, type Beside } from '../../coastal/studio';
  import type { Hub } from '../hub/sidebar.svelte';
  import { grounds } from './grounds';
  import Pieces from './Pieces.svelte';
  import Said from './Said.svelte';
  import { wordingOf } from './said';
  import Sharing from './Sharing.svelte';
  import type { Named } from './themes';
  import Tuning from './Tuning.svelte';
  let { hub, about = $bindable(), onbeside, onclose }: {
    hub: Hub;
    /** Subtitles have the page to themselves, over a film. */
    about?: 'words';
    onbeside: (beside: Beside | undefined) => void;
    onclose?: () => void;
  } = $props();
  const themes = $derived(hub.themes);
  const ideas = [{ value: 'side', label: 'In the sidebar', line: 'The grid beside the page' }, { value: 'wall', label: 'A page of its own', line: 'Every theme, large' }, { value: 'stage', label: 'Try it on', line: 'Real pieces, themes along the foot' }] as const;
  let idea = $state<(typeof ideas)[number]['value']>('side'), tunes = $state(false), ground = $state('warm');
  const art = $derived(grounds.find(({ value }) => value === ground)!.art);
  const pick = (one: Named) => themes.pick(one), add = () => { themes.add(); tunes = true; };
  /** The side goes over the page, so what is being changed has to be seen in there. */
  const over = $derived(tunes && screen.narrow);
  /** The other two begin with all of the page to themselves. */
  const swap = async (to: typeof idea) => { tunes = false; about = undefined; idea = to; if (to === 'side') return; await tick(); hub.open = false; };
  // Which idea it is stands beside the search, for as long as this is the page.
  $effect(() => { const mine = choose; untrack(() => { hub.corner = mine; }); return () => { if (hub.corner === mine) hub.corner = undefined; }; });
</script>

{#snippet choose()}<Button icon="layers" label={ideas.find(({ value }) => value === idea)!.label} menu={all} />{/snippet}
{#snippet all()}{#each ideas as { value, label, line } (value)}<Cell {label} {line} pressed={idea === value} onclick={() => swap(value)} />{/each}{/snippet}
{#snippet theirs(one: Named)}
  <Cell icon="sliders" label="Adjust" onclick={() => { pick(one); tunes = true; }} />
  <Cell icon="copy" label="Copy" onclick={() => themes.copy(one)} />
  {#if themes.own.includes(one)}<Cell icon="trash" label="Remove" danger onclick={() => themes.remove(one)} />{/if}
{/snippet}
{#snippet grid(as: 'side' | 'page' | 'row')}<Grid label="Themes" {as} themes={themes.all} value={themes.now?.id} {art} onpick={pick} menu={theirs} add="New" onadd={add} />{/snippet}
{#snippet shown()}<Cells label="Shown on"><Picker icon="image" label="Shown on" options={grounds.map(({ value, label }) => ({ value, label }))} bind:value={() => ground, (to) => { ground = to as string; }} /></Cells>{/snippet}

{#snippet subtitles()}<Cells label="Subtitles"><Cell icon="subtitles" label="Subtitles" value={`${wordingOf(hub.settings.now).size}%`} opens onclick={() => (about = 'words')} /></Cells>{/snippet}
{#snippet wording()}<Stack><Button icon="left" label={idea === 'side' ? 'All themes' : 'Themes'} onclick={() => (about = undefined)} /><Said settings={hub.settings} />{@render shown()}</Stack>{/snippet}

{#snippet beside()}<Swap by="push" id={tunes ? 'tune' : 'grid'} what={{ tunes }}>{#snippet children(now)}{#if now.tunes}<Stack><Button icon="left" label="All themes" onclick={() => (tunes = false)} /><Tuning {themes} ongone={() => (tunes = false)} /></Stack>{:else}<Stack>
  {@render grid('side')}
  <Cells label="This theme"><Cell icon="sliders" label="Adjust" value={themes.now?.name} opens onclick={() => (tunes = true)} /></Cells>
  <Sharing {themes} />
  {@render subtitles()}
  {@render shown()}
</Stack>{/if}{/snippet}</Swap>{/snippet}
{#snippet tuning()}<Stack><Tuning {themes} ongone={() => (tunes = false)} /><Sharing {themes} />{@render subtitles()}{@render shown()}</Stack>{/snippet}
{#snippet adjust()}<Button icon="sliders" label="Adjust" pressed={tunes} onclick={() => (tunes = !tunes)} />{/snippet}
{#snippet foot()}<Section title="Themes" alone aside={hub.open} end={adjust}>{@render grid('row')}</Section>{/snippet}

<!-- Without a key the way out of one idea would be that of the next. -->
{#key about ?? idea}
  {#if about}<Studio id="words" title="Subtitles" full low {art} open={hub.open} {onbeside} onclose={() => { if (idea === 'side') onclose?.(); else about = undefined; }} options={wording}>{#snippet children()}<Words {...wordingOf(hub.settings.now)}>{'You said it only lit when someone was coming home.\nThen someone is.'}</Words>{/snippet}</Studio>
  {:else if idea === 'side'}<Studio id="themes" title="Themes" full {art} open={hub.open} {onbeside} {onclose} options={beside}>{#snippet children(small)}<Pieces {small} />{/snippet}</Studio>
  {:else if idea === 'stage'}<Studio id="tune" title={themes.now?.name ?? 'Theme'} full {art} open={hub.open} {onbeside} onclose={() => (tunes = false)} options={tunes ? tuning : undefined} {foot}>{#snippet children(small)}<Pieces low small={small || screen.phone} />{/snippet}</Studio>
  {:else}<Studio id="tune" title={themes.now?.name ?? 'Theme'} full fill={!over} art={over ? art : undefined} open={hub.open} {onbeside} onclose={() => (tunes = false)} options={tunes ? tuning : undefined}>{#snippet children(small)}{#if small}<Pieces {small} />{:else}<Section title="Themes" list="whole" aside={hub.open} end={adjust}>{@render grid('page')}</Section>{/if}{/snippet}</Studio>{/if}
{/key}
