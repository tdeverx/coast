<!-- Twenty ideas to try in the sidebar: ten for the theme picker, ten for subtitles. Pick by number. -->
<script lang="ts">
  import { Segmented, Stack, Text } from '../../coastal';
  import type { Values } from '../settings/list.svelte';
  import type { Themes } from '../materials/themes.svelte';
  import { saidIdeas, themeIdeas } from './ideas';
  let { kind = 'theme', themes, settings }: { kind?: 'theme' | 'said'; themes: Themes; settings: Values } = $props();
  // The address says which one, as `#theme-3` or `#subtitles-2`, so a link leads to it.
  const [, word, number] = /^#(theme|subtitles)-(\d+)$/.exec(typeof location === 'undefined' ? '' : location.hash) ?? [];
  let of = $state<'theme' | 'said'>(word ? (word === 'theme' ? 'theme' : 'said') : kind), at = $state({ theme: word === 'theme' ? Number(number) : 1, said: word === 'subtitles' ? Number(number) : 1 });
  const all = $derived(of === 'theme' ? themeIdeas : saidIdeas), idea = $derived(all[Math.max(1, Math.min(all.length, at[of])) - 1]);
  $effect(() => { try { history.replaceState(null, '', `#${of === 'theme' ? 'theme' : 'subtitles'}-${at[of]}`); } catch { /* a page that may not change its address */ } });
</script>

<Stack>
  <div class="top">
    <Segmented label="What to design" options={[{ value: 'theme', label: 'Theme' }, { value: 'said', label: 'Subtitles' }]} bind:value={() => of, (to) => (of = to as 'theme' | 'said')} />
    {#if all.length > 1}<Segmented label="Idea" options={all.map((_, i) => ({ value: String(i + 1), label: String(i + 1) }))} bind:value={() => String(at[of]), (to) => (at[of] = Number(to))} />{/if}
    {#if idea}<div class="name"><Text role="title" as="h2">{at[of]}. {idea.name}</Text><Text role="small" quiet>{idea.line}</Text></div>{/if}
  </div>
  <div class="look">{#if idea}{#key idea}{@const Look = idea.look as import('svelte').Component<{ themes: Themes; settings: Values }>}<Look {themes} {settings} />{/key}{/if}</div>
</Stack>

<style>
  .top { display: grid; gap: var(--space-gap); justify-items: start; }
  .name { display: grid; gap: var(--space-tight); }
  /* Much in here is pulled about, and a pull must not select what it passes over. */
  .look { -webkit-user-select: none; user-select: none; }
  .look :global(img) { pointer-events: none; }
</style>
