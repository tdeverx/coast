<!-- A title of a universe on the kit's card, with what it knows about it. -->
<script lang="ts">
  import { Card, Cell, Cells } from '../../coastal';
  import { spell, hours, tall, wide, type Title, type Verse } from './universe.svelte';
  let { verse, title, shape = 'poster', size, place, line, aside, bare = false, onopen, onpoint }: {
    verse: Verse; title: Title; shape?: 'poster' | 'wide'; size?: 'small' | 'card' | 'large'; place?: 'page' | 'side'; line?: string; aside?: boolean; /** Only its picture, for where very many stand together. */ bare?: boolean; onopen?: () => void; onpoint?: (is: boolean) => void;
  } = $props();
  const seen = $derived(verse.seen.has(title.id)), state = $derived(verse.state(title));
</script>

{#snippet menu()}<Cells>
  <Cell icon="info" label="About" onclick={() => (verse.open = title)} />
  {#if state === 'soon' || state === 'away'}<Cell icon={state === 'soon' ? 'bell' : 'download'} label={state === 'soon' ? 'Remind me' : 'Request'} pressed={verse.asked.has(title.id)} onclick={() => verse.ask(title)} />
  {:else}<Cell icon="check" label="Seen" pressed={seen} onclick={() => verse.toggle(title)} />{/if}
</Cells>{/snippet}

<Card name={title.name} art={shape === 'wide' || size === 'large' ? wide(title) : tall(title)} {shape} {size} {place} caption={shape === 'wide' || size === 'large' ? 'inside' : false} line={line ?? `${title.out.slice(0, 4)}, ${spell(hours(title))}`}
  {aside} badges={size === 'small' || bare ? [] : verse.badges(title)} corners={{ 'top-left': ['state'], 'top-right': ['joins'] }} menu={bare ? undefined : menu} onclick={onopen ?? (() => (verse.open = title))} {onpoint} />
