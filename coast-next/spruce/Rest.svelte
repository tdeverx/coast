<!-- The rows every page of a title ends with, as they are approved: friends, cast and crew, trailers, more like this and about. An idea says which, and in what order. -->
<script lang="ts" module>
  export type Row = 'story' | 'friends' | 'cast' | 'trailers' | 'set' | 'alike' | 'about';
</script>
<script lang="ts">
  import { Card, Cell, Cells, Rows, Section, Text, screen } from '../../coastal';
  import type { Title } from '../search/brain/library';
  import { alike, pageOf } from '../title/library';
  import { set } from './data';
  import type { Does } from './ideas.svelte';
  import Posters from './Posters.svelte';
  let { title, does, rows = ['story', 'friends', 'cast', 'trailers', 'alike', 'about'], quiet = false, clip, onclip }: {
    title: Title; does: Does; rows?: Row[];
    /** Friends say that they saw it, and not what they made of it, for someone who still has to see it. */
    quiet?: boolean;
    /** The trailer that is on top of the page now. */
    clip?: string; onclip?: (id: string) => void;
  } = $props();
  const page = $derived(pageOf(title.id)?.page ?? {});
  const friends = $derived((page.friends ?? []).slice(0, 3).map((one) => (quiet && / gave it /.test(one.title) ? { ...one, title: `${one.title.split(' gave')[0]} has seen it`, line: 'You see the stars once you have' } : one)));
</script>

{#each rows as row (row)}
  {#if row === 'story'}{#if screen.narrow && title.story}<Section title="Story" list><Text as="p" role="read">{title.story}</Text></Section>{/if}
  {:else if row === 'friends'}{#if friends.length}<Section title="Friends" list>{#each friends as friend (friend.id)}<Rows label={friend.title} notes={[friend]} />{/each}</Section>{/if}
  {:else if row === 'cast'}{#if page.people?.length}<Section title="Cast and crew" href="#people">{#each page.people as { name, as, art } (name)}<Card shape="circle" caption {name} line={as} {art} onclick={() => does.meet(name)} />{/each}</Section>{/if}
  {:else if row === 'trailers'}{#if page.clips?.length}<Section title="Trailers">{#each page.clips as one (one.id)}<Card shape="wide" caption name={one.name} art={one.art} badges={clip === one.id ? [{ id: 'here', icon: 'eye', bare: true, label: 'Shown at the top' }] : []} corners={{ 'top-right': ['here'] }} action={onclip && { icon: 'play', label: `Play ${one.name}`, onclick: () => onclip(one.id) }} onclick={() => onclip?.(one.id)} />{/each}</Section>{/if}
  {:else if row === 'set'}<Section title={set.name} href="#14"><Posters all={set.titles} {does} /></Section>
  {:else if row === 'alike'}<Section title="More like this" href="#alike"><Posters all={alike(title).filter(({ id }) => !set.titles.some((one) => one.id === id)).slice(0, 12)} {does} /></Section>
  {:else if page.about?.length}<Section title="About" list><Cells label="Details">{#each page.about.filter(({ value }) => value) as { icon, label, value } (label)}<Cell {icon} {label} {value} />{/each}</Cells></Section>{/if}
{/each}
