<!-- Every look of one piece side by side, option by option. -->
<script lang="ts">
  import { Stack, Text } from '../../index';
  import Screen from '../../tools/Screen.svelte';
  import type { Entry } from '../read';
  import { aboutOf, looks, screenOf } from '../state.svelte';
  import Shown from './Shown.svelte';
  let { entry }: { entry: Entry } = $props();
  const about = $derived(aboutOf(entry));
  let screen = $state(innerWidth);
</script>

<svelte:window bind:innerWidth={screen} />
{#if about.screen}
  <Stack>
    {#if screen > 640}<Screen src={screenOf(entry.name, about.base ?? {})} label={entry.name} />{/if}
    <Screen phone src={screenOf(entry.name, about.base ?? {})} label="{entry.name} on a phone" />
  </Stack>
{:else}
  {#each looks(entry) as { title, all } (title)}
    <Stack>
      {#if title}<Text as="h3">{title}</Text>{/if}
      <Stack across={about.wide ? 'columns' : 'wrap'}>
        {#each all as { name, options } (name)}<Stack gap="nest"><Shown name={entry.name} {options} /><Text role="small" quiet>{name}</Text></Stack>{/each}
      </Stack>
    </Stack>
  {/each}
{/if}
