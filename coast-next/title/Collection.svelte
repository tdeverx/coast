<!-- Many titles as one, like a universe: a large card that leads to all of them. It has nothing of its own to keep or like, so there is no menu. -->
<script lang="ts">
  import { Card } from '../../coastal';
  import { wideOf, type Title } from '../search/brain/library';
  let { name, inside, art, onopen }: { name: string; inside: Title[]; art?: Title; onopen: () => void } = $props();
</script>

<Card size="large" shape="wide" icon="orbit" {name} art={wideOf(art) || undefined} line={`Universe, ${inside.length} in your library`} leads={{ icon: 'orbit', label: 'See all' }} onclick={onopen} />
