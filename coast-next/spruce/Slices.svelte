<!-- Episodes as the slices that are approved: narrow, and one of them open. What stands before one, like a season or a day, is a large number with the picture in it. -->
<script lang="ts">
  import { Rank, Strip, type Corners } from '../../coastal';
  import Titled from '../card/Title.svelte';
  import type { Title } from '../search/brain/library';
  import type { Episode, Season } from '../title/pages';
  import { yoursOf } from '../title/play';
  import type { Does } from './ideas.svelte';
  type One = { season: Season; at: number; episode: Episode };
  let { title, all, open = $bindable(), chosen, before, does, onchoose }: {
    title: Title; all: One[];
    /** The one that is wide. */
    open?: string;
    /** The one the top of the page is about. */
    chosen?: string;
    before?: (one: One) => { place: number | string; label?: string; art?: string } | undefined;
    does: Does; onchoose: (id: string) => void;
  } = $props();
  const none: Corners = { 'top-left': ['watched'], 'top-right': [], 'bottom-left': [], 'bottom-right': [] };
  const day = (date?: Date) => date?.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
</script>

{#each all as one (one.episode.id)}
  {@const { episode, at, season } = one}{@const wide = open === episode.id}{@const now = yoursOf(episode)}{@const sealed = !now.watched && !now.left}{@const first = before?.(one)}
  {#snippet slice()}<Strip name={episode.name} line={now.comes ? day(episode.out) : `Episode ${at + 1}`} short={String(at + 1)} art={episode.art} open={wide} {sealed}>{#snippet children(picture)}<Titled guide wide here={wide && chosen === episode.id} kind="episode" owner more={{ picture, slim: !wide, onpoint: (is) => { if (is && !sealed) open = episode.id; }, corners: wide ? { 'top-left': ['comes', 'watched'] } : none }} title={{ id: episode.id, name: episode.name, wide: episode.art ?? '', tall: '', out: episode.out, facts: episode.facts }} onopen={() => { if (wide) onchoose(episode.id); else open = episode.id; }} onplay={(start) => does.play(title, start, { season, at })} />{/snippet}</Strip>{/snippet}
  {#if first}<Rank {...first}>{@render slice()}</Rank>{:else}{@render slice()}{/if}
{/each}
