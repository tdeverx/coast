<!-- Review tool, only for trying the structure. Says things, switches layers on and off and lists every value. -->
<script lang="ts">
  import { ahead, blurs, device, Button, Dock, Icon, layers, Scroll, Stack, Surface, Swap, Text, type LayerName } from '../../../coastal';
  import { groups as told, type Kind } from '../../notes/kinds';
  import { review } from './state.svelte';
  import { squish } from './squish.svelte';
  import { groups } from './values';

  // Only on a test copy: the glass that stands still over the page guesses where the page will be.
  let guesses = $state(!!import.meta.env.VITE_BLUR_TEST);
  ahead.on = guesses;
  let { say, above }: {
    /** Makes it happen. */
    say: (kind: Kind) => void;
    /** Leaves the foot to what Caption says. */
    above: boolean;
  } = $props();
  $effect(() => squish.watch());
  let open = $state(false), view = $state<'Notes' | 'Layers' | 'Values'>(import.meta.env.VITE_BLUR_TEST ? 'Layers' : 'Notes');
  const front = layers.map((layer) => layer.name).reverse();
  const title = (name: string) => name[0].toUpperCase() + name.slice(1);
  const flip = (name: LayerName) => (review.on[name] = !review.on[name]);
</script>

{#snippet state(words: string)}<Swap what={words}>{#snippet children(now)}<Text role="small" quiet>{now}</Text>{/snippet}</Swap>{/snippet}

<Dock at="left" {above}>
  {#if open}
    <Surface material="glass" size="panel" nest>
      <Swap what={view}>{#snippet children(view)}<Scroll label={view}>
        {#if view === 'Notes'}
          <Stack gap="gap">
            {#each told as group (group.title)}
              <Stack gap="nest">
                <Text as="h3" role="title">{group.title}</Text>
                {#each group.kinds as kind (kind.note.id)}<Surface material="line" onclick={() => say(kind)}><Text>{kind.note.title}</Text></Surface>{/each}
              </Stack>
            {/each}
          </Stack>
        {:else if view === 'Layers'}
          <Stack gap="nest">
            {#if import.meta.env.VITE_BLUR_TEST}
              <Surface material="line" pressed={blurs.away} onclick={() => (blurs.away = !blurs.away)}>
                <Text quiet={!blurs.away}>Where things scroll away</Text>
                {@render state(blurs.away ? 'Progressive blur' : 'Fade')}
              </Surface>
              <Surface material="line" pressed={guesses} onclick={() => (ahead.on = guesses = !guesses)}>
                <Text quiet={!guesses}>Corner glass while scrolling</Text>
                {@render state(guesses ? 'One picture ahead' : 'As it was')}
              </Surface>
              <Surface material="line" pressed={device.struggles > 0} onclick={() => (device.struggles = (device.struggles + 1) % 3)}>
                <Text quiet={!device.struggles}>This device struggles</Text>
                {@render state(['Not at all', 'Fades what scrolls away', 'And half the weather'][device.struggles]!)}
              </Surface>
            {/if}
            <Surface material="line" onclick={() => void squish.copy()}>
              <Text>Copy squish notes</Text>
              {@render state(squish.copied ? 'Copied' : squish.notes.length ? `${squish.notes.length} caught` : 'None caught yet')}
            </Surface>
            <Surface material="line" pressed={review.materials} onclick={() => (review.materials = !review.materials)}>
              <Text quiet={!review.materials}>Materials</Text>
              <Text role="small" quiet>One of each</Text>
            </Surface>
            <Surface material="line" pressed={review.rate} onclick={() => (review.rate = !review.rate)}>
              <Text quiet={!review.rate}>Frame rate</Text>
              {@render state(review.rate ? 'On' : 'Off')}
            </Surface>
            {#each front as name (name)}
              <Surface material="line" pressed={review.on[name]} onclick={name === 'backdrop' ? undefined : () => flip(name)}>
                <Text quiet={!review.on[name]}>{title(name)}</Text>
                {@render state(name === 'backdrop' ? 'The page colour, always there' : review.on[name] ? 'On' : 'Off')}
              </Surface>
            {/each}
          </Stack>
        {:else}
          <Stack gap="gap">
            {#each groups as group (group.title)}
              <Stack gap="nest">
                <Text as="h3" role="title">{group.title}</Text>
                {#each group.values as item (item.name)}
                  <Stack gap="tight">
                    <Text>{item.name}</Text>
                    <Text role="small" quiet>{item.value}{#if item.phone}, on a phone {item.phone}{/if}</Text>
                    {#if item.note}<Text role="small" quiet>{item.note}</Text>{/if}
                  </Stack>
                {/each}
              </Stack>
            {/each}
          </Stack>
        {/if}
      </Scroll>{/snippet}</Swap>
      <Stack across>
        {#each ['Notes', 'Layers', 'Values'] as const as name (name)}<Button material="none" label={name} pressed={view === name} onclick={() => (view = name)} />{/each}
        <Button bare material="none" icon="close" label="Close" onclick={() => (open = false)} />
      </Stack>
    </Surface>
  {:else}
    <Surface material="glass" shape="circle" label="Try things" onclick={() => (open = true)}><Icon name="layers" /></Surface>
  {/if}
</Dock>
