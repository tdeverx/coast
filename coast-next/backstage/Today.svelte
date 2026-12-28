<!-- Backstage as Coast has it now, to compare with: four tabs, each a wall of settings in columns. -->
<script lang="ts">
  import { Cell, Cells, Page, Section, Segmented, Stack, Swap } from '../../coastal';
  import Automations from '../automations/Overview.svelte';
  import Standing from '../automations/Standing.svelte';
  import Everyone from '../people/Everyone.svelte';
  import People from '../people/Overview.svelte';
  import Joining from '../settings/server/Joining.svelte';
  import Machine from '../settings/server/Machine.svelte';
  import Services from '../settings/server/Services.svelte';
  import type { Stage } from './stage.svelte';
  let { stage }: { stage: Stage } = $props();
  const { hub, more } = $derived(stage), { running, settings, mine } = $derived(hub);
  let tab = $state('people');
  const tabs = [{ value: 'people', label: 'People' }, { value: 'automations', label: 'Automations' }, { value: 'services', label: 'Services' }, { value: 'server', label: 'Server' }];
  const to = (path: string[]) => (path.length > 1 ? stage.page(path) : (tab = path[0]!)), sees = () => true;
</script>

{#snippet end()}<Segmented label="Backstage" options={tabs} bind:value={tab} />{/snippet}
<Page>
  <Section title="Backstage" list alone {end} shown={tab}>{#snippet children(tab)}
    {#if tab === 'people'}<People people={running.people} onopen={(id) => to(['people', id])} />
    {:else if tab === 'automations'}<Automations automations={running.automations} onopen={(id) => to(['automations', id])} />
    {:else if tab === 'services'}<Services {running} {settings} onopen={to} /><Cells title="Webhooks">{#each more.hooks as one (one.id)}<Cell icon="link" label={one.name} line={one.to} opens onclick={() => stage.open(`hook/${one.id}`)} />{/each}<Cell icon="plus" label="Add one" opens /></Cells>
    {:else}<Machine {running} {settings} {sees} onopen={to} /><Cells title="Email"><Cell icon="mail" label="Mail server" value="Works" opens onclick={() => stage.open('mail')} /><Cell icon="send" label="Write to everyone" opens onclick={() => stage.open('tell')} /></Cells>{/if}
  {/snippet}</Section>
  <Swap what={tab === 'people' || tab === 'automations' ? tab : undefined}>{#snippet children(tab)}<Stack gap="section">
    {#if tab === 'people'}<Everyone people={running.people} onopen={(id) => to(['people', id])} /><Joining {running} {settings} {mine} onopen={(...path) => to(['people', ...path])} />{:else}<Standing automations={running.automations} queue={running.queue} />{/if}
  </Stack>{/snippet}</Swap>
</Page>
