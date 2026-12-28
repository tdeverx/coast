<!-- What one thing of Backstage is and can be set to, one column wide. It stands beside the page, whichever way the page is laid out. -->
<script lang="ts">
  import { Button, Cell, Cells, Field, Picker, Rows, Stack, Switch, Text } from '../../coastal';
  import { from } from '../for-you/media';
  import { always, habits, levels, starters } from '../automations/automations.svelte';
  import { plain } from '../automations/steps';
  import OptionLine from '../automations/OptionLine.svelte';
  import { areas, levels as reach, rightOf, rights, type Level } from '../people/access';
  import { everything, pick } from '../people/joining';
  import { lengths } from '../people/people.svelte';
  import RightLine from '../people/RightLine.svelte';
  import * as pool from '../row-styles/pool';
  import { asker } from '../settings/ask.svelte';
  import Lines from '../settings/Lines.svelte';
  import { another } from '../settings/mine.svelte';
  import Inviting from '../settings/server/Inviting.svelte';
  import Service from '../settings/Service.svelte';
  import { connected } from '../settings/services';
  import type { Stage } from './stage.svelte';
  import Step from './Step.svelte';
  import Thing from './Thing.svelte';
  import { earlier, lotsOf, rooms, type RoomId } from './things.svelte';
  let { id, stage }: { id: string; stage: Stage } = $props();
  const { hub, more } = $derived(stage), { running, settings } = $derived(hub), { people, automations } = $derived(running);
  const [kind, of] = $derived(id.split('/')), service = $derived(kind === 'service' ? connected.find((one) => one.id === of) : undefined), auto = $derived(kind === 'auto' ? automations.one(of!) : undefined);
  const who = $derived(kind === 'person' ? people.one(of!) : undefined), group = $derived(kind === 'group' ? people.group(of!) : undefined), stream = $derived(more.streams.find((one) => one.id === id)), hook = $derived(kind === 'hook' ? more.hooks.find((one) => one.id === of) : undefined);
  const still = $derived(pick(running.invites, { ...everything, status: 'open' }));
  let inviting = $state(false), title = $state(''), line = $state(''), loud = $state(false);
  const tell = () => { if (!title.trim()) return; running.told.unshift({ id: another('told'), title, line, loud }); title = line = ''; loud = false; };
  const make = (from?: (typeof starters)[number]) => stage.page(['automations', automations.make(from)]);
  const acts = [{ value: 'try', label: 'Only tries it out' }, { value: 'ask', label: 'Asks an admin first' }, { value: 'does', label: 'By itself' }];
  const hears = ['New titles', 'Requests', 'What needs an admin', 'What plays'];
  const log = [{ id: 1, icon: 'warning', tone: 'warning', label: 'Trakt answered slowly', when: '18:41' }, { id: 2, icon: 'info', tone: 'info', label: 'Library read, 3 new', when: '18:00' }, { id: 3, icon: 'info', tone: 'info', label: 'Backup made', when: '03:30' }] as const;
  const several = ['screen', 'music', 'games', 'reading', 'parties', 'bitrate', 'requests'];
</script>

{#snippet person(id: string, value?: string)}{@const one = people.one(id)!}<Cell art={one.face} label={one.name} {value} opens onclick={() => stage.further(`person/${id}`)} />{/snippet}
{#snippet timing(id: string, label = 'When')}{@const one = automations.one(id)!}<Cell icon="clock" {label} value={automations.next(one) ?? automations.state(one)} opens onclick={() => stage.further(`auto/${id}`)} />{/snippet}

<Stack>
  {#if ['step', 'place', 'start'].includes(kind!)}<Step {id} {stage} />
  {:else if id === 'backstage'}
    {#if stage.needs.length}<Rows named label="Needs you" notes={stage.needs.slice(0, 3)} />{/if}
    {#if stage.needs.length > 3}<Cells label="The rest"><Cell icon="more" label="All that needs you" value={String(stage.needs.length)} opens onclick={() => stage.further('needs')} /></Cells>{/if}
    <Cells title="Backstage">{#each rooms as one (one.id)}<Cell icon={one.icon} label={one.name} line={stage.of(one.id).filter(({ shape }) => one.id === 'now' || !shape).slice(0, 3).map(({ name }) => name).join(', ')} opens onclick={() => stage.further(`room/${one.id}`)} />{/each}</Cells>
    <Cells title="In passing">
      <Cell icon="pause" label="Pause automations"><Switch bind:on={() => !!automations.paused, (on) => { automations.paused = on ? 'owner' : ''; }} /></Cell>
      <Cell icon="save" label="Back up now" line={running.saved[0] && `Last: ${running.saved[0].when}`} busy={running.busy === 'backup'} onclick={running.backUp} />
    </Cells>
  {:else if kind === 'room'}{@const all = stage.of(of as RoomId)}
    {#if of === 'now'}{@const on = all.filter(({ shape }) => shape)}<Cells title="Watching now">{#each on as one (one.id)}<Thing {one} {stage} line onclick={() => stage.further(one.id)} />{:else}<Cell icon="moon" label="Nobody" />{/each}</Cells>
      <Cells>{#each all.filter(({ shape }) => !shape) as one (one.id)}<Thing {one} {stage} line onclick={() => stage.further(one.id)} />{/each}</Cells>
    {:else}
      {#if all.some(({ shape }) => shape)}<Cells title="Everyone">{#each all.filter(({ shape }) => shape) as one (one.id)}<Thing {one} {stage} line onclick={() => stage.further(one.id)} />{/each}</Cells>{/if}
      {#each lotsOf(all.filter(({ shape }) => !shape)) as part (part.name)}<Cells title={part.name || undefined}>{#each part.all as one (one.id)}<Thing {one} {stage} line onclick={() => stage.further(one.id)} />{/each}</Cells>{/each}
    {/if}
  {:else if id === 'needs'}{#if stage.needs.length}<Rows label="Needs you" notes={stage.needs} />{:else}<Cells label="Needs you"><Cell icon="check" label="Nothing waits" /></Cells>{/if}
  {:else if stream}
    <Cells>{@render person(stream.who)}<Cell icon="tv" label="On" value={stream.on} /><Cell icon="home" label="Where" value={stream.where} /></Cells>
    <Cells title="How it plays"><Cell icon="refresh" label="Picture" value={stream.how} /><Cell icon="broadcast" label="Uses" value={`${stream.mbps} Mbps`} /><Cell icon="hd" label="At most" value={`${settings.now.bitrate} Mbps`} opens onclick={() => stage.further('limits')} /></Cells>
  {:else if id === 'watching'}
    <Cells title="Now">{#each more.streams as one (one.id)}<Cell art={one.art} label={one.name} line={`${people.one(one.who)!.name}, ${one.on}`} value={`${one.mbps} Mbps`} opens onclick={() => stage.further(one.id)} />{:else}<Cell icon="moon" label="Nobody" />{/each}</Cells>
    <Cells title="Earlier">{#each more.earlier as one (one.id)}<Cell art={one.art} label={one.name} line={one.who} value={one.when} />{/each}</Cells>
  {:else if id === 'activity'}<Rows label="What happened" notes={earlier(hub)} />
  {:else if who}{@const fixed = who.role === 'owner'}
    <Cells>
      {#if who.home}<Cell icon="home" label="Profile in" value={`${who.home.of}’s home`} />{:else}<Picker icon="shield" label="Role" disabled={fixed} options={fixed ? [{ value: 'owner', label: 'Owner' }] : [{ value: 'member', label: 'Member' }, { value: 'admin', label: 'Admin' }]} bind:value={() => who.role as string, (to) => people.role(who, to as 'member')} />{/if}
      <Picker icon="friends" label="Group" options={people.groups.map(({ id, name }) => ({ value: id, label: name }))} bind:value={() => who.group, (to) => people.move(who, to as string)} />
      <Picker icon="calendar" label="Member" disabled={fixed} options={lengths.filter(({ value }) => value !== 'tonight')} empty="No end" bind:value={() => who.until ?? '', (until) => (who.until = (until as string) || undefined)} />
      <Cell icon="clock" label="Last here" value={who.seen} />
    </Cells>
    <Cells title="What they can do">{#each several as id (id)}{@const right = rightOf(id)}{@const now = people.can(who, id)}<RightLine {right} value={now.value} line={people.why(who, now)} onreset={who.except[id] ? () => people.back(who, id) : undefined} onchange={(value) => people.except(who, id, value)} />{/each}</Cells>
    <Cells><Cell icon="user" label="Everything else" line="Sign-in, Jellyfin, taking them off" opens onclick={() => stage.page(['people', who.id])} /></Cells>
  {:else if group}
    <Cells title="In this group">{#each people.inside(group.id) as one (one.id)}{@render person(one.id)}{/each}</Cells>
    <Cells title="What they can do">{#each rights.filter(({ id }) => several.includes(id)) as right (right.id)}{@const value = group.rights[right.id]!}<Cell icon={right.icon} label={right.label} value={Array.isArray(value) ? value.join(', ') : right.options.find((one) => one.value === value)?.label} />{/each}<Cell icon="sliders" label="Change it" opens onclick={() => stage.page(['people', group.id])} /></Cells>
  {:else if id === 'joining'}<Lines of="joining" {settings} /><Cells title="By hand"><Cell icon="user" label="Make an account" opens onclick={() => stage.page(['people', 'invites'])} /></Cells>
  {:else if id === 'invites'}
    <Cells>{#each still as one (one.id)}<Cell icon="mail" label={one.name} line={`${people.group(one.group)?.name ?? 'No group'}, until ${one.until}`} value={`${one.used} of ${one.of}`} opens onclick={() => stage.page(['people', 'invites', one.id])} />{/each}</Cells>
    <Cells><Cell icon="list" label="All invites" value={String(running.invites.length)} opens onclick={() => stage.page(['people', 'invites'])} /></Cells>
    <Button tinted wide icon="plus" label="Invite someone" onclick={() => (inviting = true)} />
    <Inviting bind:open={inviting} {running} mine={hub.mine} />
  {:else if id === 'admins'}{@const admin = people.all.find(({ role }) => role === 'admin')}
    <Cells title="Runs the server">{#each people.all.filter(({ role }) => role !== 'member') as one (one.id)}{@render person(one.id, one.role === 'owner' ? 'Owner' : 'Admin')}{/each}</Cells>
    {#if admin}<Cells title="What admins get to" message="The same for every admin.">{#each areas as area (area.id)}<Picker icon={area.icon} label={area.label} options={reach} bind:value={() => admin.areas[area.id] as string, (level) => people.area(area.id, level as Level)} />{/each}<Cell icon="shield" label="Make admins"><Switch bind:on={() => people.makes, (on) => people.letMake(on)} /></Cell></Cells>{/if}
  {:else if id === 'changes'}<Cells>{#each people.did as one (one.id)}<Cell icon="list" label={one.what} line={`${one.who}, ${one.line}`} value={one.when} />{/each}</Cells>
  {:else if service}{#key service.id}<Service {service} on={!!running.services[service.id]} {settings} onchange={(on) => { running.services[service.id] = on; }} />{/key}
    {#each running.lost.filter(({ on }) => on === service.id) as one (one.id)}<Cells title="Found, but not placed"><Cell icon="film" label={one.name} opens /></Cells>{/each}
    {#if service.id === 'jellyfin'}<Cells title="How often">{@render timing('library', 'Library')}{@render timing('history', 'Watch history')}</Cells>{:else if service.id === 'trakt'}<Cells title="How often">{@render timing('trakt', 'Trakt')}</Cells>{:else if service.id === 'steam'}<Cells title="How often">{@render timing('steam', 'Steam')}</Cells>{/if}
  {:else if id === 'another'}
    <Cells><Picker icon="server" label="Kind" options={['Jellyfin', 'Seerr'].map((label) => ({ value: label, label }))} value="Jellyfin" /><Cell icon="globe" label="Address"><Field kind="url" placeholder="https://" autocomplete="off" /></Cell><Cell icon="key" label="API key"><Field kind="password" autocomplete="off" /></Cell></Cells>
    <Button tinted wide label="Connect" onclick={stage.back} />
  {:else if id === 'facts'}<Lines of="facts" {settings} /><Cells>{@render timing('details', 'How often')}<Cell icon="orbit" label="Which worlds" opens onclick={() => stage.further('worlds')} /></Cells>
  {:else if id === 'worlds'}<Cells message={settings.now.worlds ? undefined : 'Off for everyone until you turn it on.'}><Cell icon="orbit" label="Worlds"><Switch bind:on={() => settings.now.worlds as boolean, (on) => { settings.now.worlds = on; }} /></Cell></Cells>
    <Cells title="Which ones" disabled={!settings.now.worlds}>{#each Object.keys(more.worlds) as name (name)}<Cell icon="orbit" label={name}><Switch bind:on={more.worlds[name]!} /></Cell>{/each}</Cells>
  {:else if id === 'pictures'}<Lines of="pictures" {settings} />
  {:else if id === 'missed'}<Cells message="Only from people who share it.">{#each running.missed as one (one.id)}<Cell art={one.title.wide} label={one.title.name} value={one.who === 1 ? '1 person' : `${one.who} people`} />{/each}</Cells>
  {:else if id === 'held'}
    <Rows label="Requests on hold" notes={running.queue.held.map((one) => ({ id: one.id, title: one.title.name, line: `${people.one(one.who)!.name}, ${one.why}`, art: one.title.wide, actions: [{ text: `Send ${one.title.name} now`, icon: 'check', tone: 'success', run: () => running.queue.drop(one.id) }, { text: `Decline ${one.title.name}`, icon: 'close', tone: 'danger', run: () => running.queue.drop(one.id) }] }))} />
    <Cells title="How everyone stands">{#each habits as one (one.id)}{@const them = people.one(one.id)}{#if them}{#snippet menu()}{#each levels as level (level.value)}<Cell label={level.label} pressed={(automations.byHand[one.id] ?? one.level) === level.value} onclick={() => (automations.byHand[one.id] = level.value)} />{/each}{/snippet}<Cell art={them.face} label={them.name} line={`Watched ${one.watched} of the last ${one.of}`} value={levels.find(({ value }) => value === (automations.byHand[one.id] ?? one.level))!.label} {menu} />{/if}{/each}</Cells>
  {:else if auto}
    <Cells>
      <Cell icon="play" label="On"><Switch bind:on={auto.on} /></Cell>
      <Picker icon="shield" label="Acts" bind:value={auto.how} options={auto.about === 'tasks' ? acts.filter(({ value }) => value !== 'ask') : acts} />
      {#if automations.next(auto)}<Cell icon="clock" label="Next" value={automations.next(auto)} />{/if}
      {#if auto.about === 'tasks'}<Cell icon="refresh" label="Run now" onclick={() => automations.now(auto)} />{/if}
    </Cells>
    {#if plain(auto.steps).length}<Cells title="Timing and limits">{#each plain(auto.steps) as { step, option, label } (`${step.id} ${option.id}`)}<OptionLine {step} {option} {label} still={false} may={automations.may(undefined)} />{/each}</Cells>{/if}
    <Cells title="What it did">{#each auto.runs as run (run.id)}{#if stage.auto}<Cell icon="history" label={run.title} line={run.line} value={run.when} pressed={stage.ran === run.id} onclick={() => { stage.ran = stage.ran === run.id ? undefined : run.id; }} />{:else}<Cell icon="history" label={run.title} line={run.line} value={run.when} />{/if}{:else}<Cell icon="history" label="Nothing yet" />{/each}</Cells>
    {#if stage.auto}
      {#if auto.about !== 'tasks'}<Cells title="Leave out"><Picker icon="friends" label="People" empty="Nobody" options={people.all.map(({ id, name, face }) => ({ value: id, label: name, art: face }))} bind:value={auto.skips.people} /><Picker icon="film" label="Titles" empty="None" options={from(0).map(({ id, name, tall }) => ({ value: id, label: name, art: tall }))} bind:value={auto.skips.titles} /></Cells>{/if}
      <Cells>
        {#if !auto.ready}<Cell icon="uppercase" label="Name"><Field bind:value={auto.name} required /></Cell>{/if}
        <Cell icon="key" label="Only the owner changes it"><Switch bind:on={auto.locked} /></Cell>
        <Cell icon="copy" label="Make a copy" onclick={() => stage.page(['automations', automations.copy(auto)])} />
        {#if auto.ready}<Cell icon="retry" label="Back to the default" onclick={() => stage.change(() => automations.reset(auto))} />{:else}<Cell icon="trash" label="Delete" danger onclick={() => { stage.page([]); automations.drop(auto.id); }} />{/if}
      </Cells>
    {:else}<Cells><Cell icon="layers" label="On the canvas" line="Every step, who and what to leave out" opens onclick={() => stage.page(['automations', auto.id])} /></Cells>{/if}
  {:else if id === 'limits'}<Lines of="plays" {settings} /><Cells title="Together">{@render timing('share', 'Share the bandwidth')}</Cells>
  {:else if id === 'vr'}<Lines of="vr" {settings} />
  {:else if id === 'tell'}
    <Stack onsend={tell}>
      <Cells><Cell icon="uppercase" label="Title"><Field required length={80} bind:value={title} /></Cell><Cell icon="list" label="More"><Field kind="lines" note="Optional" bind:value={line} /></Cell><Cell icon="warning" label="Important" line="Shows at once"><Switch bind:on={loud} /></Cell></Cells>
      <Button tinted submit wide label="Send" disabled={!title.trim()} />
    </Stack>
    <Cells title="Up now">{#each running.told as one (one.id)}{#snippet menu()}<Cell icon="trash" label="Take it down" danger onclick={() => { running.told = running.told.filter(({ id }) => id !== one.id); }} />{/snippet}<Cell icon={one.loud ? 'warning' : 'bell'} label={one.title} line={one.line} long {menu} />{:else}<Cell icon="check" label="Nothing" />{/each}</Cells>
  {:else if id === 'mail'}
    <Cells title="Mail server"><Cell icon="globe" label="Address"><Field placeholder="smtp.example.com" autocomplete="off" /></Cell><Picker icon="shield" label="Keeps it private" options={['TLS', 'STARTTLS', 'Nothing'].map((label) => ({ value: label, label }))} value="TLS" /><Cell icon="atSign" label="Username"><Field note="Optional" autocomplete="off" /></Cell><Cell icon="key" label="Password"><Field kind="password" placeholder="Kept, type a new one" autocomplete="off" /></Cell><Cell icon="mail" label="Sends from"><Field kind="email" autocomplete="off" /></Cell></Cells>
    <Cells>{#if more.mail}<Cell icon="checkCircle" tone="success" label="Coast can send email" /><Cell icon="close" label="Stop sending email" danger onclick={() => (asker.now = { title: 'Stop sending email?', message: 'Nobody can sign in with an emailed code or link any more.', yes: 'Stop', danger: true, run: () => { more.mail = false; } })} />{:else}<Cell icon="send" label="Try and connect" onclick={() => { more.mail = true; }} />{/if}</Cells>
  {:else if id === 'hooks'}<Cells>{#each more.hooks as one (one.id)}<Cell icon="link" label={one.name} line={one.to} value={one.on ? 'On' : 'Paused'} opens onclick={() => stage.further(`hook/${one.id}`)} />{/each}</Cells><Button tinted wide icon="plus" label="Add one" onclick={() => { const id = another('hook'); more.hooks.push({ id, name: 'New webhook', to: 'Discord', on: true, hears: ['New titles'] }); stage.further(`hook/${id}`); }} />
  {:else if hook}
    <Cells><Cell icon="play" label="On"><Switch bind:on={hook.on} /></Cell><Cell icon="lowercase" label="Name"><Field bind:value={hook.name} /></Cell><Picker icon="link" label="Kind" options={['Discord', 'ntfy', 'Gotify', 'Home Assistant', 'Something else'].map((label) => ({ value: label, label }))} bind:value={hook.to} /><Cell icon="globe" label="Address"><Field kind="url" placeholder="Kept, type a new one" autocomplete="off" /></Cell><Cell icon="send" label="Send a test" /></Cells>
    <Cells title="What it hears">{#each hears as one (one)}<Cell label={one}><Switch bind:on={() => hook.hears.includes(one), (on) => { hook.hears = on ? [...hook.hears, one] : hook.hears.filter((other) => other !== one); }} /></Cell>{/each}</Cells>
  {:else if id === 'notes'}<Lines of="notes" {settings} />
  {:else if id === 'backup'}
    <Lines of="backup" {settings}>{#snippet first()}<Cell icon="save" label="Back up now" line={running.saved[0] && `Last: ${running.saved[0].when}, ${running.saved[0].size}`} busy={running.busy === 'backup'} onclick={running.backUp} />{@render timing('backup')}{/snippet}<Cell icon="key" label="Recovery certificate" line="To open a backup on another server" value="Made 2 October" /></Lines>
    <Cells title="Kept">{#each running.saved as one (one.id)}<Cell icon="file" label={one.when} value={one.size} />{/each}</Cells>
  {:else if id === 'own'}
    <Cells><Cell icon="pause" label="Pause everything"><Switch bind:on={() => !!automations.paused, (on) => { automations.paused = on ? 'owner' : ''; }} /></Cell></Cells>
    <Cells title="Make one"><Cell icon="plus" label="Start from nothing" onclick={() => make()} />{#each starters as one (one.id)}<Cell icon={one.icon} label={one.name} onclick={() => make(one)} />{/each}</Cells>
    <Cells title="Always running" message="Never waits and can’t be turned off.">{#each always as one (one.label)}<Cell icon={one.icon} label={one.label} />{/each}</Cells>
  {:else if id === 'stats'}<Lines of="stats" {settings} />
  {:else if id === 'log'}<Cells title="Lately">{#each log as { id, icon, tone, label, when } (id)}<Cell {icon} {tone} {label} value={when} />{/each}</Cells><Lines of="log" {settings}><Cell icon="download" label="Download the log" /></Lines>
  {:else if id === 'reach'}<Lines of="reach" {settings} />
  {:else if id === 'develop'}<Lines of="develop" {settings}><Cell icon="clock" label="Time the server" line={running.timed[0] && `${running.timed[0].when}: ${running.timed[0].line}`} busy={running.busy === 'time'} onclick={running.time} /></Lines>
  {:else}<Text quiet>Gone</Text>{/if}
</Stack>
