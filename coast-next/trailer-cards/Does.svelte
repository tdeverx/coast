<!-- What else to do with a title whose trailer plays, beside Learn more. -->
<script lang="ts">
  import { Button } from '../../coastal';
  import { mine } from '../card/yours.svelte';
  import type { Title } from '../search/brain/library';
  import { factsAt } from '../title/library';
  let { title, saved, onplay, onsave }: { title: Title; saved: boolean; onplay: (title: Title, start?: boolean) => void; onsave: (id: string) => void } = $props();
  const liked = $derived(!!{ ...factsAt(title), ...mine.of(title.id) }.liked);
</script>

<Button bare material="none" icon="play" label="Play" onclick={() => onplay(title)} />
<Button bare material="none" icon="bookmark" label="Keep for later" pressed={saved} whenOn={{ label: 'Kept for later' }} onclick={() => onsave(title.id)} />
<Button bare material="none" icon="heart" label="Like" pressed={liked} whenOn={{ label: 'Liked' }} onclick={() => mine.set(title.id, { liked: !liked })} />
