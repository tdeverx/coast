<!-- A page of Backstage in the sidebar, by its address: one of its parts, or something in one. Only for an admin, which whoever draws it sees to. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { Cell, Cells, screen, Stack } from 'coastal';
  import Trouble from '../../Trouble.svelte';
  import Again from '../../Again.svelte';
  import { levelOf, openAreas, type AdminArea } from '#lib/auth/admin-areas.js';
  import type { Hours as Played, Window } from '#lib/auth/rights.js';
  import All from '../../automations/All.svelte';
  import Kind from '../../automations/Kind.svelte';
  import Automation from '../../automations/Settings.svelte';
  import Standing from '../../automations/Standing.svelte';
  import { forAdmins } from '../../automations/words';
  import type { Hub } from '../../hub/hub.svelte';
  import Account from '../../people/Account.svelte';
  import type { Schedule } from '../../people/hours';
  import Hours from '../../people/Hours.svelte';
  import Invite from '../../people/Invite.svelte';
  import Invites from '../../people/Invites.svelte';
  import Inviting from '../../people/Inviting.svelte';
  import JoiningLines from '../../people/Joining.svelte';
  import People from '../../people/People.svelte';
  import type { Setting } from '../kinds';
  import Lines from '../Lines.svelte';
  import SettingLine from '../Setting.svelte';
  import { server } from '../list';
  import { connected } from '../services';
  import Backups from './Backups.svelte';
  import Connection from './Connection.svelte';
  import Jobs from './Jobs.svelte';
  import Mail from './Mail.svelte';
  import Missed from './Missed.svelte';
  import { canvasOf, isCanvas, lines, partOf, sees, type Line, type PartId } from './parts';
  import type { Rest } from './rest.svelte';
  import type { Running } from './running.svelte';
  import Linking from './Linking.svelte';
  import Speed from './Speed.svelte';
  import Split from './Split.svelte';
  import Splits from './Splits.svelte';
  import Unmatched from './Unmatched.svelte';
  import Until from './Until.svelte';
  import Watched from './Watched.svelte';
  import Webhook from './Webhook.svelte';
  import { formatOf, stateOf } from './webhooks';
  import { wordOf } from './words';
  import Works from './Works.svelte';
  import Worlds from './Worlds.svelte';
  import Writing from './Writing.svelte';
  let { hub, running, rest, at }: { hub: Hub; running: Running; rest: Rest; /** Its address. */ at: string } = $props();
  // One that leaves goes on showing what it was, so all of it goes by the address it was made for.
  const address = untrack(() => at), [area, kind = '', id, deeper] = address.split('/'), part = partOf(address, untrack(() => running).about) === address ? (address as PartId) : undefined;
  const { kept, settings, watching } = untrack(() => running), { people, connections, webhooks, joining, splits } = untrack(() => rest);
  // The areas the owner closed for admins are not shown. What an admin may only look at, the server refuses to change and says so.
  // A part can be there for one thing out of another area, so what needs the area itself asks with `open`.
  const me = $derived(hub.user()), may = (area: AdminArea) => levelOf(me, me?.areas ?? openAreas, area), there = (address: string) => sees(address, may), open = (area: AdminArea) => may(area) !== 'hidden';

  // Each page asks for what it shows, and what is known already stays while that is read again.
  const wants = { settings: !!part || ['server', 'services'].includes(area!), kept: area === 'automations' || (part && part !== 'people'), people: area === 'people', services: area === 'services', webhooks: part === 'messages' || kind.startsWith('webhook'), splits: area === 'services' && ['split', 'unmatched'].includes(kind) };
  $effect(() => untrack(() => {
    if (wants.settings && may('server') !== 'hidden') running.look(settings);
    if (wants.kept && may('automations') !== 'hidden') running.look(kept);
    if (wants.people && may('people') !== 'hidden') running.look(people);
    if (wants.services && may('services') !== 'hidden') running.look(connections);
    if (wants.webhooks && may('services') !== 'hidden') running.look(webhooks);
    if (wants.splits && may('services') !== 'hidden') running.look(splits);
  }));
  $effect(() => (wants.kept ? kept.watch() : undefined));

  /** Further in, or back to a page this one came by. */
  const go = (to: string) => { const before = hub.at.indexOf(to); hub.at = before < 0 ? [...hub.at, to] : hub.at.slice(0, before + 1); };
  /** In place of this one, which is done. */
  const instead = (to: string) => { const before = hub.at.slice(0, -1); hub.at = before.includes(to) ? before.slice(0, before.indexOf(to) + 1) : [...before, to]; };
  const toPeople = (...path: string[]) => go(['people', ...path].join('/')), auto = (id: string) => go(`automations/${id}`);
  const canvas = $derived(page.url.pathname);
  const toCanvas = (href: string) => { if (screen.narrow) hub.close(); running.leaves(page.url); void goto(href); }, onCanvas = (id: string) => toCanvas(canvasOf(id));
  const made = (id: string) => { auto(id); onCanvas(id); };

  const known = new Map(server.flatMap(({ groups }) => groups).flatMap(({ settings }) => settings).map((one): [string, Setting] => [one.id, one]));
  const says = ({ id, says }: Line) => {
    if (id === 'automations/waiting') { const many = kept.view.held.length + kept.view.asked.filter((one) => forAdmins(one, kept.all)).length; return many ? `${many} waiting` : undefined; }
    const setting = says && settings.config ? known.get(says) : undefined;
    return setting && wordOf(setting, settings.value(setting));
  };
  const mine = $derived(part ? lines.filter((one) => one.part === part && there(one.id)) : []), own = $derived(mine.filter(({ inside }) => !inside)), sets = $derived(mine.filter(({ inside }) => inside));

  const one = $derived(area === 'services' ? connections.one(kind) : undefined), service = $derived(one ? connections.service(one) : connected.find((service) => service.id === kind));
  const hook = $derived(kind.startsWith('webhook-') ? webhooks.one(kind.slice('webhook-'.length)) : undefined);
  const automation = $derived(area === 'automations' ? kept.one(kind) : undefined);
</script>

{#snippet line(one: Line)}<Cell icon={one.icon} label={one.label} line={one.line} value={says(one)} opens onclick={() => (isCanvas(one.id.split('/')) ? toCanvas(`/backstage/${one.id}`) : go(one.id))} />{/snippet}
<!-- What of a part leads to a page of its own. -->
{#snippet ways(title?: string, label = 'More', some = own)}{#if some.length}<Cells {title} {label}>{#each some as one (one.id)}{@render line(one)}{/each}</Cells>{/if}{/snippet}
<!-- The settings that stand right in a part, each group under its name. -->
{#snippet sits()}{#if sets.length}<Until stage={settings.stage} what="These settings" again={() => void settings.load()}>{#each sets as { id } (id)}{@const group = id.split('/')[1]!}<Lines of={group} {settings}>{#if group === 'log'}<Cell icon="download" label="Download the log" href="/api/v1/diagnostics?download" />{/if}</Lines>{/each}</Until>{/if}{/snippet}
{#snippet autos(of: 'requests' | 'playback' | 'messages')}{#if may('automations') !== 'hidden' && kept.stage === 'ready'}<Kind {of} title="Automations" {kept} onopen={auto} onmake={made} />{/if}{/snippet}
{#snippet hours(value: Played, disabled: boolean, onchange: (value: Played) => void, everyone?: { on: boolean; onchange: (on: boolean) => void })}<Hours value={value.windows as Schedule[]} zone={value.zone ?? ''} {disabled} {everyone} onchange={(windows, zone) => onchange({ windows: windows as Window[], zone: zone || undefined })} />{/snippet}
{#snippet joins()}<JoiningLines {joining} onopen={toPeople} />{#if there('people/joining')}<Until stage={settings.stage} what="These settings" again={() => void settings.load()}><Lines of="joining" {settings} /></Until>{/if}{/snippet}
{#snippet gone(thing: string, what: string, to: string)}<Trouble stage="gone" what={thing}><Cells label="Where to"><Cell icon="left" label={what} onclick={() => instead(to)} /></Cells></Trouble>{/snippet}

{#if part === 'requests'}<Stack>
    <Cells title="Requests">
      {#if hub.may().requests && open('requests')}<Cell icon="ticket" label="All requests" value={hub.going.total ? `${hub.going.total} waiting` : undefined} opens onclick={() => hub.ask('people')} />{/if}
      {#each own as one (one.id)}{@render line(one)}{/each}
    </Cells>
    {#if hub.may().looks}<Cells title="Reports"><Cell icon="flag" label="All reports" value={hub.reports.total ? `${hub.reports.total} waiting` : undefined} opens onclick={() => hub.report('waits')} /></Cells>{/if}
    {@render autos('requests')}
  </Stack>
{:else if part === 'services'}<Stack>
    {#if open('services')}<Until stage={connections.stage} what="The services" again={() => void connections.load()}><Cells title="Connected to">
      {#each connected as service (service.id)}{@const there = connections.of(service)}
        {#each there as one (one.id)}<Cell icon={service.icon} label={service.name} line={one.name === service.name ? service.for : one.name} long value={one.enabled ? 'Connected' : 'Paused'} opens onclick={() => go(`services/${one.id}`)} />
        {:else}{#if connections.may(service)}<Cell icon={service.icon} label={service.name} line={service.for} long opens onclick={() => go(`services/${service.id}`)} />{/if}{/each}
      {/each}
      <!-- There can be more than one server of these. -->
      {#each connected.filter((service) => connections.of(service).length && service.asks.some(({ id }) => id === 'address')) as service (service.id)}<Cell icon="plus" label={`Another ${service.name}`} opens onclick={() => go(`services/${service.id}`)} />{/each}
    </Cells></Until>{/if}
    {@render sits()}
  </Stack>
{:else if part === 'library'}<Stack>{@render ways('Titles')}{@render sits()}</Stack>
{:else if part === 'playback'}<Stack>{@render sits()}{@render autos('playback')}{@render ways()}</Stack>
{:else if part === 'messages'}<Stack>
    {@render ways('From you')}
    {#if open('services')}<Cells title="Webhooks">
      {#if webhooks.stage === 'failed'}<Again what="Your webhooks" onretry={() => void webhooks.load()} />
      {:else}
        {#each webhooks.all as one (one.id)}<Cell icon={formatOf(one.format).icon} label={one.name} line={one.host} value={stateOf(one)} opens onclick={() => go(`services/webhook-${one.id}`)} />{/each}
        <Cell icon="plus" label="Add a webhook" line="News of your server, sent to Discord and more" long busy={webhooks.stage === 'loading'} opens onclick={() => go('services/webhook')} />
      {/if}
    </Cells>{/if}
    {@render sits()}
    {@render autos('messages')}
  </Stack>
{:else if part === 'automations'}{#if open('automations')}<Until stage={kept.stage} what="Automations" again={() => void kept.load()}><All {kept} onopen={auto} onmake={made}><Works {running} onopen={go} />{@render ways()}</All></Until>{:else}<Stack>{@render ways()}</Stack>{/if}
{:else if part === 'server'}<Stack>{@render ways()}{@render sits()}</Stack>
{:else if !there(address)}<Trouble stage="closed" />
{:else if address === 'people/invites'}<Invites {joining} onopen={(id) => toPeople('invites', id)} oninvite={() => toPeople('invite')} />
{:else if address === 'people/invite'}<Inviting {joining} ondone={() => instead('people/invites')} />
{:else if address === 'people/account'}<Account {joining} ondone={(id?: string) => { void people.load(true); instead(id ? `people/person/${id}` : 'people'); }} />
{:else if area === 'people' && kind === 'invites'}<Invite id={id!} onrenewed={(id) => instead(`people/invites/${id}`)} onperson={(id) => toPeople('person', id)} ongroup={(id) => toPeople('group', id)} />
{:else if area === 'people'}<People {people} path={address.split('/').slice(1)} onpath={(to) => toPeople(...to)} onmade={(to) => instead(['people', ...to].join('/'))} ongone={hub.out} {hours}>{@render joins()}</People>
{:else if address === 'server/jobs'}<Jobs still={may('server') !== 'change'} />
{:else if address === 'server/speed'}<Speed />
{:else if address === 'services/unmatched'}<Unmatched {splits} onlink={may('services') === 'change' ? (show, season) => go(`services/split/new/${show}/${season}`) : undefined} />
{:else if area === 'services' && kind === 'split'}<Until stage={splits.stage} what="The split shows" again={() => void splits.load()}>
    {@const split = id && id !== 'new' ? splits.one(id) : undefined}{@const still = may('services') !== 'change'}
    {#if !id}<Splits {splits} {still} onopen={(path) => go(`services/split/${path}`)} />
    {:else if id === 'new' && !still}<Linking {splits} show={deeper} season={address.split('/')[4]} ondone={hub.out} />
    {:else if split}<Split one={split} {splits} {still} onback={hub.out} />
    {:else}{@render gone('link', 'Split shows', 'services/split')}{/if}
  </Until>
{:else if address === 'requests/missed'}<Missed />
{:else if address === 'server/watched'}<Watched {running} {watching} />
{:else if area === 'automations'}<Until stage={kept.stage} what="Automations" again={() => void kept.load()}>
    {#if kind === 'waiting'}<Standing {kept} />
    {:else if automation}<Automation one={automation} {kept} there={canvas === canvasOf(kind)} oncanvas={onCanvas} onopen={(id) => instead(`automations/${id}`)} ongone={() => { hub.out(); if (canvas === canvasOf(kind)) void goto('/for-you'); }} />
    {:else}{@render gone('automation', 'All automations', 'automations')}{/if}
  </Until>
{:else if kind.startsWith('webhook')}<Until stage={webhooks.stage} what="The webhooks" again={() => void webhooks.load()}>
    {#if hook || kind === 'webhook'}<Stack><Webhook one={hook} {webhooks} onopen={(id) => instead(`services/webhook-${id}`)} onback={hub.out} /></Stack>{:else}{@render gone('webhook', 'Messages', 'messages')}{/if}
  </Until>
{:else}<Until stage={settings.stage} what="These settings" again={() => void settings.load()}><Stack>
    {#if kind === 'mail'}<Mail />
    {:else if kind === 'write'}<Writing ondone={hub.out} />
    {:else if kind === 'worlds'}<Cells label="Worlds"><SettingLine setting={known.get('worlds')!} {settings} back /></Cells>{#if settings.config?.system.worlds}<Worlds />{/if}
    {:else if kind === 'backup'}<Backups {settings} onauto={open('automations') ? () => auto('backup') : undefined} />
    {:else}<Until stage={connections.stage} what="The services" again={() => void connections.load()}>
      {#if service && (one || connections.may(service))}<Stack><Connection {service} {one} {connections} still={may('services') !== 'change'} onopen={(id) => instead(`services/${id}`)} onback={hub.out} /></Stack>{:else}{@render gone('service', 'Services', 'services')}{/if}
    </Until>{/if}
  </Stack></Until>{/if}
