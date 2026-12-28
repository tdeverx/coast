<!-- Your friends in a row, whoever is here first. -->
<script lang="ts">
  import { Card, Section } from '../../coastal';
  import { useCore } from '../core/core.svelte';
  import { names, someone } from './data';
  let { title = 'Friends', but, alike = false }: { title?: string; /** Whose page it is. */ but?: string; alike?: boolean } = $props();
  const core = useCore(), all = $derived(names.filter((name) => name !== but).map(someone));
</script>

<Section {title} steps>{#each all as { name, face, now, match } (name)}<Card shape="circle" caption {name} line={!alike && now ? `On ${now.thing.title!.name}` : `${match}% alike`} art={face.art} onclick={() => core.go({ page: 'profile', id: name })} />{/each}</Section>
