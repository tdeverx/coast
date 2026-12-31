<!-- One row design among all of them: what it is, how it looks, and everything it is used for. A press on a use shows the row that way. -->
<script lang="ts">
  import { Cell, Section, Stack, Text } from '../../coastal';
  import Row from './Row.svelte';
  import { wordsOf, type Style } from './styles';
  let { style }: { style: Style } = $props();
  // svelte-ignore state_referenced_locally (each design is drawn by one of its own)
  let look = $state(style.looks[0]!.id);
  const now = $derived(style.looks.find(({ id }) => id === look)!), used = $derived(style.part !== 'unused'), several = $derived(style.looks.length > 1);
</script>

<Stack>
  <Section title={style.name} href="#{style.id}" mark={String(style.n)} list><Text quiet>{style.says}</Text></Section>
  {#key look}<Row of={style.id} {look} on={now.on[0]} />{/key}
  {#if used}<Section title={`Where ${style.name.toLowerCase()} is used`} alone list>{#each style.looks as { id, name, on } (id)}<Cell label={name} line={wordsOf(on)} long pressed={several ? id === look : undefined} onclick={several ? () => (look = id) : undefined} />{/each}</Section>{/if}
</Stack>
