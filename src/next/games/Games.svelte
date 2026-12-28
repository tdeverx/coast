<!-- What the pages of one game have in common: they ask for the same, and ask again when something changed. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { page } from '$app/state';
  import { Page } from 'coastal';
  import type { GameAnswer } from '#lib/games/pages.js';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import { Known } from '../card/known.svelte';
  import { Asked } from '../makers/asked.svelte';
  import Lost from '../makers/Lost.svelte';
  import Achievements from './Achievements.svelte';
  import Game from './Game.svelte';
  let { id, as = 'game', onname }: { id: string; as?: 'game' | 'achievements'; /** Hears what it is about, for the name of the tab. */ onname?: (name: string) => void } = $props();
  const known = new Known(() => ({ friends: !!page.data.capabilities.social, taste: !!page.data.experimentalCardTasteScores && !!page.data.tastePublication, scope: contentRevisionKey(page.data, ['social']) }));
  $effect(() => known.stop);
  const asked = $derived.by(() => { const path = `games/${id}/page`; return untrack(() => new Asked<GameAnswer>(path)); }), revision = $derived(contentRevisionKey(page.data, ['tracking']));
  $effect(() => { const mine = asked; void revision; untrack(() => void mine.load(mine.stage === 'ready')); return mine.stop; });
  const game = $derived(asked.answer);
  $effect(() => { if (game) { const { name } = game; untrack(() => onname?.(as === 'achievements' ? `Achievements in ${name}` : name)); } });
</script>

{#snippet lost()}<Lost stage={asked.stage === 'ready' ? 'loading' : asked.stage} what="game" onretry={() => asked.load()} />{/snippet}

{#if !game}<Page hero={lost} />
{:else if as === 'achievements'}<Achievements {game} />
{:else}<Game {game} {known} />{/if}
