<!-- The values of one kind, drawn where there is something to see. -->
<script lang="ts">
  import { Media, Stack, Text } from '../../index';
  import Token from '../../tools/Token.svelte';
  import { saltglass } from '../made-up';
  import type { Value } from '../read';
  let { values }: { values: Value[] } = $props();
  const role = (name: string) => name.match(/^text-(hero|title|body|small)$/)?.[1] as 'hero' | 'title' | 'body' | 'small' | undefined;
  const shape = (name: string) => name.match(/^shape-(poster|wide|square)$/)?.[1] as 'poster' | 'wide' | 'square' | undefined;
  const drawn = (name: string) => (/^(space|size|width|height|reach)-/.test(name) ? 'length' : /^radius/.test(name) ? 'corner' : /^opacity-/.test(name) ? 'share' : /^(canvas|ink|accent|highlight|success|warning|info|danger|fill-\w+)$/.test(name) ? 'colour' : undefined);
</script>

<Stack across="columns" gap="section">
  {#each values as { name, value, phone, note } (name)}
    <Stack>
      {#if role(name)}<Text role={role(name)}>Night Ferry</Text>{:else if shape(name)}<Media shape={shape(name)} art={shape(name) === 'poster' ? saltglass.tall : saltglass.wide} name="" />{:else if drawn(name)}<Token {name} as={drawn(name)!} />{/if}
      <Stack gap="tight">
        <Text>{name}</Text>
        {#if value}<Text role="small" quiet>{value}{phone ? `, ${phone} on a phone` : ''}</Text>{/if}
        {#if note}<Text role="small" quiet>{note}</Text>{/if}
      </Stack>
    </Stack>
  {/each}
</Stack>
