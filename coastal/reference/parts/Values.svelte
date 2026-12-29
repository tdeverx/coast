<!-- The values of one kind, drawn where there is something to see. -->
<script lang="ts">
  import { Cell, Cells, Field, Media, Stack, Text, World } from '../../index';
  import Token from '../../tools/Token.svelte';
  import { ferry, saltglass, sun } from '../made-up';
  import type { Value } from '../read';
  let { values }: { values: Value[] } = $props();
  const role = (name: string) => (name === 'text-hero-long' ? 'long' as const : name.match(/^text-(hero|title|body|read|small)$/)?.[1] as 'hero' | 'title' | 'body' | 'read' | 'small' | undefined);
  /** What the sizes are tried with. */
  let words = $state('Night Ferry');
  const shape = (name: string) => name.match(/^shape-(poster|wide|square)$/)?.[1] as 'poster' | 'wide' | 'square' | undefined;
  const drawn = (name: string) => (/^(space|size|width|height|reach)-/.test(name) ? 'length' : /^radius/.test(name) ? 'corner' : /^opacity-/.test(name) ? 'share' : /^(canvas|ink|accent|highlight|success|warning|info|danger|fill-\w+)$/.test(name) ? 'colour' : undefined);
</script>

{#if values.some(({ name }) => role(name))}<Stack across="columns"><Cells label="Try it"><Cell icon="uppercase" label="Sample text"><Field bind:value={words} /></Cell></Cells></Stack>{/if}
<Stack across="columns" gap="section">
  {#each values as { name, value, phone, note } (name)}
    <Stack>
      {#if role(name)}<Text role={role(name)}>{words}</Text>{:else if shape(name)}<Media shape={shape(name)} art={shape(name) === 'poster' ? saltglass.tall : saltglass.wide} name="" />{:else if name === 'shape-wall'}<World as="wall" name="Tidewater" arts={[saltglass.tall, ferry.tall, sun.tall]} />{:else if drawn(name)}<Token {name} as={drawn(name)!} />{/if}
      <Stack gap="tight">
        <Text>{name}</Text>
        {#if value}<Text role="small" quiet>{value}{phone ? `, ${phone} on a phone` : ''}</Text>{/if}
        {#if note}<Text role="small" quiet>{note}</Text>{/if}
      </Stack>
    </Stack>
  {/each}
</Stack>
