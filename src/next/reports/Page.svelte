<!-- The pages about reports in the sidebar, each by its own name: what someone noticed, your own, one of them, and for whoever looks after them all that waits, one to answer, other subtitles and why not. -->
<script lang="ts">
  import type { Who } from 'coastal';
  import type { Hub } from '../hub/hub.svelte';
  import Answer from './Answer.svelte';
  import Find from './Find.svelte';
  import Mine from './Mine.svelte';
  import One from './One.svelte';
  import Tell from './Tell.svelte';
  import Waits from './Waits.svelte';
  import Why from './Why.svelte';
  let { hub, at }: { hub: Hub; /** Like `one:` with the id of a report. */ at: string } = $props();
  const [what, id = ''] = $derived(at.split(':') as [string, string?]), { reports } = $derived(hub);
  const you = $derived.by((): Who | undefined => { const user = hub.user(); return user && { name: user.settings.profile?.displayName || user.username, art: user.settings.profile?.avatar ?? undefined }; });
  const go = (to: string) => { hub.at = [...hub.at, to]; };
  /** To a page this one came by, or in its place. */
  const to = (where: string) => { const before = hub.at.indexOf(where); hub.at = before < 0 ? [where] : hub.at.slice(0, before + 1); };
</script>

{#if what === 'tell'}{#key id}<Tell {id} {reports} onsent={() => to('list')} />{/key}
{:else if what === 'list'}<Mine {reports} {go} />
{:else if what === 'one'}<One {id} {reports} {you} />
{:else if what === 'waits'}<Waits {reports} {go} />
{:else if what === 'answer'}<Answer {id} {reports} {you} {go} />
{:else if what === 'find'}<Find {id} {reports} onfound={() => to(`answer:${id}`)} />
{:else if what === 'why'}<Why {id} {reports} onanswered={() => to('waits')} />{/if}
