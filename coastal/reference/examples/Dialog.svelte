<script module lang="ts">
  import type { About } from '../examples';
  const lose = { title: 'Remove from history?', message: 'Night Ferry goes from your history. Your place in the film is kept.' };
  export const about: About = {
    screen: true, base: { open: true, ...lose }, same: ['alert'],
    more: [{ title: 'inside', all: {
      question: { inside: 'question' },
      form: { inside: 'form', title: 'Plan a party', message: undefined },
      'more than fits': { inside: 'long', title: 'Review the import', message: 'Look through the changes before they go into your library.' },
    } }],
  };
</script>
<script lang="ts">
  import { Bar, Button, Cell, Cells, Dialog, Field, Frame, Stack, Switch, Text } from '../../index';
  import Behind from '../parts/Behind.svelte';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
  const { inside = 'question', ...rest } = $derived(options);
  const close = () => change('open', false);
</script>

{#snippet form()}
  <Cells material="fill" disabled={rest.busy}>
    <Cell icon="calendar" label="Date"><Field kind="date" value="2026-12-31" required /></Cell>
    <Cell icon="clock" label="Time"><Field kind="time" value="20:30" required /></Cell>
    <Cell icon="friends" label="Ask friends"><Switch on /></Cell>
  </Cells>
{/snippet}
{#snippet long()}{#each [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as group (group)}<Stack gap="tight"><Text as="h3">Group {group}</Text><Text role="read" quiet>New titles and the ones you had are looked at apart. What has no match stays as it is.</Text></Stack>{/each}{/snippet}

{#snippet content()}<Behind />
  <Dialog {...rest} bind:open={() => rest.open, (open) => change('open', open)} onsend={inside === 'form' ? close : undefined} children={inside === 'form' ? form : inside === 'long' ? long : undefined}>
    {#snippet actions()}
      <Button material="fill" label="Cancel" disabled={rest.busy} onclick={close} />
      {#if inside === 'question'}<Button material="fill" tinted danger label="Remove" busy={rest.busy} onclick={close} />
      {:else if inside === 'form'}<Button material="fill" tinted submit label="Plan it" busy={rest.busy} />
      {:else}<Button material="fill" tinted label="Apply" busy={rest.busy} onclick={close} />{/if}
    {/snippet}
  </Dialog>
{/snippet}
{#snippet bar()}<Bar>{#snippet end()}<Button icon="layers" label="Dialog" opens="dialog" onclick={() => change('open', true)} />{/snippet}</Bar>{/snippet}
<Frame {content} {bar} />
