<!-- A row of For You in which a card grows when someone stays on it. One that is large already plays its trailer where it stands. -->
<script lang="ts">
  import { Section } from '../../coastal';
  import type { Title } from '../search/brain/library';
  import Poster from '../title/Poster.svelte';
  import type { Growing } from './growing.svelte';
  import Large from './Large.svelte';
  let { name, list, growing, look = 'poster', saved, covered = false, onopen, onplay, onsave }: {
    name: string; list: Title[]; growing: Growing; look?: 'poster' | 'wide' | 'large';
    saved: (id: string) => boolean; covered?: boolean;
    onopen: (id: string) => void; onplay: (title: Title, start?: boolean) => void; onsave: (id: string) => void;
  } = $props();
</script>

<Section title={name}>
  {#each list as title (title.id)}
    {#if look === 'large'}<Large {title} {growing} {covered} saved={saved(title.id)} {onopen} {onplay} {onsave} />
    {:else}<Poster {title} saved={saved(title.id)} {onopen} {onplay} {onsave}
      more={{ ...(look === 'wide' && { shape: 'wide', art: title.wide ?? undefined, caption: true }), rests: growing.after.ms, out: growing.is(title, name), onrest: (picture, on) => growing.grow(title, name, picture, on) }} />{/if}
  {/each}
</Section>
