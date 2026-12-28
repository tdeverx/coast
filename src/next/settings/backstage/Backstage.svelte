<!-- Running the server, as a page: a tab for each area, and the page of one service. Only for an admin, which whoever draws it sees to. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Empty, Page, Section, Segmented, Stack, Swap, Waiting } from 'coastal';
  import Account from '../../people/Account.svelte';
  import Invite from '../../people/Invite.svelte';
  import Invites from '../../people/Invites.svelte';
  import Inviting from '../../people/Inviting.svelte';
  import JoiningLines from '../../people/Joining.svelte';
  import { Joining } from '../../people/joined.svelte';
  import Hours from '../../people/Hours.svelte';
  import type { Schedule } from '../../people/hours';
  import People from '../../people/People.svelte';
  import Automations from '../../automations/Automations.svelte';
  import type { Hours as Played, Window } from '#lib/auth/rights.js';
  import Lines from '../Lines.svelte';
  import { connected } from '../services';
  import Connection from './Connection.svelte';
  import { Connections } from './connections.svelte';
  import Machine from './Machine.svelte';
  import Mail from './Mail.svelte';
  import Writing from './Writing.svelte';
  import { Server } from './installation.svelte';
  import Services from './Services.svelte';
  import { page } from '$app/state';
  import { levelOf, openAreas, type AdminArea } from '#lib/auth/admin-areas.js';
  import type { SessionUser } from '#lib/server/auth/index.js';
  import { tabs as every } from './tabs';
  import Webhook from './Webhook.svelte';
  import { Webhooks } from './webhooks.svelte';
  import Worlds from './Worlds.svelte';
  let { path, onpath }: { /** The tab, and what is open in it. */ path: string[]; onpath: (path: string[]) => void } = $props();
  // The areas the owner closed for admins are not shown. What an admin may only look at, the server refuses to change and says so.
  const who = $derived(page.data.user as SessionUser | undefined);
  const tabs = $derived(every.filter(({ value }) => levelOf(who, who?.areas ?? openAreas, value as AdminArea) !== 'hidden'));
  const settings = new Server(), connections = new Connections(), webhooks = new Webhooks(), joining = new Joining();
  const tab = $derived(tabs.some(({ value }) => value === path[0]) ? path[0]! : tabs[0]?.value ?? 'people');
  $effect(() => untrack(() => void settings.load()));
  // What is connected is asked for once someone looks.
  let asked = false;
  $effect(() => { if (tab === 'services' && !asked) { asked = true; untrack(() => { void connections.load(); void webhooks.load(); }); } });

  const stage = $derived(tab !== 'services' || settings.stage === 'failed' ? settings.stage : connections.stage === 'ready' ? settings.stage : connections.stage);
  const again = () => { if (settings.stage === 'failed') void settings.load(); if (connections.stage === 'failed') void connections.load(); };
  /** What is open in the services: one of them, or what it takes to connect one more. */
  const at = $derived.by(() => {
    if (tab !== 'services' || !path[1] || stage !== 'ready') return undefined;
    const one = connections.one(path[1]), service = one ? connections.service(one) : connected.find(({ id }) => id === path[1]);
    return service && (one || connections.may(service)) ? { id: path[1], service, one } : undefined;
  });
  /** What is open of joining: a form, all invites, or one of them. */
  const joins = $derived(tab === 'people' && ['invite', 'invites', 'account'].includes(path[1] ?? '') ? { page: path[1]!, id: path[1] === 'invites' ? path[2] : undefined } : undefined);
  const mails = $derived(tab === 'server' && path[1] === 'mail' && stage === 'ready');
  const writes = $derived(tab === 'server' && path[1] === 'write' && stage === 'ready');
  const worlds = $derived(tab === 'services' && path[1] === 'worlds' && stage === 'ready');
  /** A new webhook, or one of them. One that is gone is the list again. */
  const hook = $derived.by(() => {
    if (tab !== 'services' || stage !== 'ready' || webhooks.stage !== 'ready' || !path[1]?.startsWith('webhook')) return undefined;
    const one = webhooks.one(path[1].slice('webhook-'.length));
    return one || path[1] === 'webhook' ? { one } : undefined;
  });
  const people = (...to: string[]) => onpath(['people', ...to]);
  const services = () => onpath(['services']);
</script>

{#snippet end()}<Segmented label="Backstage" options={tabs} bind:value={() => tab, (to) => onpath([to])} />{/snippet}
{#snippet waiting()}<Waiting as="tiles" />{/snippet}
{#snippet failed()}<Empty sky="fog" title="These settings can’t be reached" line="Coast did not answer. Try again in a moment."><Button material="clear" icon="refresh" label="Try again" onclick={again} /></Empty>{/snippet}

{#snippet hours(value: Played, disabled: boolean, onchange: (value: Played) => void)}<Hours value={value.windows as Schedule[]} zone={value.zone ?? ''} {disabled} onchange={(windows, zone) => onchange({ windows: windows as Window[], zone: zone || undefined })} />{/snippet}
{#snippet joined()}<Stack><Lines of="joining" {settings} /></Stack><JoiningLines {joining} onopen={people} />{/snippet}

<!-- People draws its own pages: who is there, one of them, a group, the admins. Joining stands on its first page. -->
{#if tab === 'people' && !joins && stage === 'ready'}<People path={path.slice(1)} onpath={(to) => people(...to)} {end} {hours}>{@render joined()}</People>
{:else if tab === 'automations'}<Automations path={path.slice(1)} onpath={(to) => onpath(['automations', ...to])} {end} />
{:else}
<Swap by="push" id={at?.id ?? (joins ? path.join('/') : mails ? 'mail' : writes ? 'write' : worlds ? 'worlds' : hook ? path[1]! : 'tabs')} what={{ at, joins, mails, writes, worlds, hook }}>{#snippet children({ at, joins, mails, writes, worlds, hook })}
  <Page>
    {#if joins?.id}<Invite id={joins.id} onrenewed={(id: string) => people('invites', id)} onperson={(id: string) => people('person', id)} ongroup={(id: string) => people('group', id)} />
    {:else if joins?.page === 'invites'}<Invites {joining} onopen={(id) => people('invites', id)} oninvite={() => people('invite')} />
    {:else if joins?.page === 'invite'}<Inviting {joining} ondone={() => people('invites')} />
    {:else if joins}<Account {joining} ondone={(id?: string) => (id ? people('person', id) : people())} />
    {:else if mails}<Section title="Mail server" list><Mail /></Section>
    {:else if writes}<Section title="Write to everyone" list><Writing ondone={() => onpath(['server'])} /></Section>
    {:else if worlds}<Section title="Worlds" list><Worlds /></Section>
    {:else if hook}<Section title={hook.one?.name ?? 'A new webhook'} list><Webhook {...hook} {webhooks} onopen={(id) => onpath(['services', `webhook-${id}`])} onback={services} /></Section>
    {:else if at}
      <Section title={at.one?.name ?? at.service.name} list><Connection {...at} {connections} onopen={(id) => onpath(['services', id])} onback={services} /></Section>
    {:else}
      <Section title="Backstage" list alone {end} shown={tab} instead={stage === 'loading' ? waiting : stage === 'failed' ? failed : undefined}>{#snippet children(tab)}
        {#if tab === 'services'}<Services {connections} {webhooks} {settings} onopen={(id) => onpath(['services', id])} />
        {:else}<Machine {settings} onopen={(id) => onpath(['server', id])} />{/if}
      {/snippet}</Section>
    {/if}
  </Page>
{/snippet}</Swap>
{/if}
