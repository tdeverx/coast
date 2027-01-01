<!-- Every page. Nearly all of them are the one page of rows, with what they are about handed to it. What else there is to see something as is the guide, the grid and the canvas of an automation. Not one of them says its own name. -->
<script lang="ts">
  import type { ComponentProps } from 'svelte';
  import { Page } from '../../coastal';
  import Automation from '../automations/One.svelte';
  import { browseOf } from './browse';
  import { useCore, type At } from './core.svelte';
  import Grid from './Grid.svelte';
  import { itemOf } from './items';
  import Listings from './Listings.svelte';
  import { usePlays } from './plays.svelte';
  import Sheet from './Sheet.svelte';
  let { at, second, own, onown }: { at: At; second?: ComponentProps<typeof Sheet>['second']; own?: ComponentProps<typeof Listings>['own']; onown?: (id: string) => void } = $props();
  const core = useCore(), plays = usePlays(), { page } = $derived(at);
  /** What was brought up to the top. It is of this page only, and the bar going somewhere puts it back. */
  let chosen = $state<string>(), rows = $state<ReturnType<typeof Sheet>>();
  const choose = (id?: string) => { chosen = id === chosen ? undefined : id; if (chosen) { if (page === 'title' && core.title?.kind === 'movie') core.look = undefined; rows?.top(); } };
  const sheet = $derived(browseOf(at, core, plays) ?? itemOf(at, { core, plays, chosen, choose }));
  $effect(() => { if (core.look !== undefined && page === 'title') chosen = undefined; });
  /** Along a movie the bar goes to a moment, which the top shows. Along everything else it goes to a part, in its row. */
  const look = $derived(core.title?.kind === 'movie' ? undefined : core.look);
</script>

{#if sheet}<Sheet bind:this={rows} {sheet} {look} second={page === 'for-you' ? second : undefined} />
{:else if page === 'guide'}<Listings {own} {onown} />
{:else if page === 'automation'}{@const { hub } = core.backstage}{@const one = hub.running.automations.one(at.id!)}{#if one}<Automation {hub} {one} drawn automations={hub.running.automations} onback={core.back} onopen={(id) => core.go({ page, id })} />{/if}
{:else}<Page><Grid /></Page>{/if}
