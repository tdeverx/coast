<!-- The pages about requests in the sidebar, each by its own name: how much of a title, which seasons, your list with how you stand, one of them, and for whoever answers who asked, their request and why not. -->
<script lang="ts">
  import { Stack } from 'coastal';
  import Stands from '../automations/Mine.svelte';
  import type { Hub } from '../hub/hub.svelte';
  import Answer from './Answer.svelte';
  import Ask from './Ask.svelte';
  import Mine from './Mine.svelte';
  import One from './One.svelte';
  import People from './People.svelte';
  import Pick from './Pick.svelte';
  import Why from './Why.svelte';
  let { hub, at }: { hub: Hub; /** Like `one:` with the id of a request. */ at: string } = $props();
  const [what, id = ''] = $derived(at.split(':') as [string, string?]), { requests } = $derived(hub);
  const go = (to: string) => { hub.at = [...hub.at, to]; };
  /** To a page this one came by, or in its place. */
  const to = (where: string) => { const before = hub.at.indexOf(where); hub.at = before < 0 ? [where] : hub.at.slice(0, before + 1); };
  // svelte-ignore state_referenced_locally
  const changing = requests.mine?.find((one) => one.id === at.split(':')[1]);
</script>

{#if what === 'ask'}<Ask {id} {requests} {go} onsent={() => to('list')} />
{:else if what === 'pick'}<Pick {id} {requests} onsent={() => to('list')} />
{:else if what === 'change' && changing}<Pick id={changing.item.id} change={changing} {requests} onsent={hub.out} />
{:else if what === 'list'}<Stack gap="section"><Mine {requests} {go} />{#if !hub.settings.account.managed}<Stands listed onopen={(id) => (requests.mine?.some((one) => one.id === id) ? () => go(`one:${id}`) : undefined)} />{/if}</Stack>
{:else if what === 'one'}<One {id} {requests} {go} onmore={(mediaId) => { const ask = `ask:${mediaId}`; if (hub.at.includes(ask)) to(ask); else go(ask); }} onout={hub.out} />
{:else if what === 'people'}<People {requests} {go} />
{:else if what === 'answer'}<Answer {id} {requests} {go} onanswered={() => to('people')} />
{:else if what === 'why'}<Why {id} {requests} onanswered={() => to('people')} />{/if}
