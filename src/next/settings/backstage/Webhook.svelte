<!-- One place outside of Coast that hears the news of the server, or a new one. It only counts once a message got there, so what is kept is known to work. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Cell, Cells, Field, Picker, Stack, Switch } from 'coastal';
  import { message } from '#lib/ui/client.js';
  import type { Format, NewsKind, Webhook } from '#lib/webhooks/model.js';
  import { asker } from '../../ask.svelte';
  import { told } from '../../notes/told';
  import { blank, changesOf, formatOf, formats, good, news, turned, type Hook } from './webhooks';
  import type { Webhooks } from './webhooks.svelte';
  let { one, webhooks, onopen, onback }: {
    /** The one that is kept. Without it, this adds one. */
    one?: Webhook;
    webhooks: Webhooks;
    onopen: (id: string) => void;
    onback: () => void;
  } = $props();

  let hook: Hook = $state.raw(untrack(() => (one ? { ...blank(), name: one.name, format: one.format, home: one.home } : blank()))), busy = $state(''), wrong = $state('');
  const kind = $derived(formatOf(hook.format)), changes = $derived(one ? changesOf(hook, one) : {});
  const set = (now: Partial<Hook>) => { hook = { ...hook, ...now }; };
  /** Does one thing at a time. What the form did wrong stands under it, the rest is said. */
  async function does(what: string, run: () => Promise<unknown>, form = false) {
    if (busy) return;
    busy = what; if (form) wrong = '';
    try { await run(); } catch (cause) { if (form) wrong = message(cause); else told.say({ icon: 'warning', tone: 'danger', title: `That didn’t work for ${one?.name ?? kind.label}`, line: message(cause) }); } finally { busy = ''; }
  }
  const arrived = (name: string) => told.say({ icon: 'check', tone: 'success', title: 'A test is on its way', line: `Look for it in ${name}` });
  const add = () => { if (good(hook)) void does('form', async () => { const { id, name } = await webhooks.add(hook); arrived(name); onopen(id); }, true); };
  const move = (one: Webhook) => { if (Object.keys(changes).length) void does('form', async () => { const now = await webhooks.change(one.id, changes); set({ address: '', secret: '', home: now.home }); arrived(now.name); }, true); };
  const test = (one: Webhook) => does('test', async () => { await webhooks.test(one.id); arrived(one.name); });
  const pause = (one: Webhook) => does('pause', () => webhooks.change(one.id, { on: !one.on }));
  const rename = (one: Webhook, name: string) => { if (name.trim() && name.trim() !== one.name) { const save = () => webhooks.change(one.id, { name }); save().catch((cause) => told.failed('The name', cause, save)); } };
  const remove = (one: Webhook) => { asker.now = { title: `Remove ${one.name}?`, message: 'It hears nothing of this server any more. What it already has stays there.', yes: 'Remove', danger: true, run: () => void does('remove', async () => { await webhooks.remove(one.id); onback(); }) }; };
</script>

{#snippet where()}
  <Cell icon="globe" label="Address"><Field kind="url" required={!one} length={2048} placeholder={one ? 'Kept, type a new one' : kind.hint} autocomplete="off" bind:value={() => hook.address, (address) => set({ address })} /></Cell>
  {#if kind.key}<Cell icon="key" label={kind.key}><Field kind="password" required={!one && kind.needs} note={kind.needs || one?.hasSecret ? undefined : 'Optional'} length={1024} placeholder={one?.hasSecret ? 'Kept, type a new one' : undefined} autocomplete="off" bind:value={() => hook.secret, (secret) => set({ secret })} /></Cell>{/if}
  {#if kind.home}<Cell icon="home" label="On your own network"><Switch label="On your own network" bind:on={() => hook.home, (home) => set({ home })} /></Cell>{/if}
{/snippet}
{#snippet hears(is: (kind: NewsKind) => boolean, turn: (kind: NewsKind, on: boolean, label: string) => void)}
  <Cells title="What it hears" disabled={busy === 'form'}>{#each news as { value, label, icon, line } (value)}<Cell {icon} {label} {line}><Switch {label} bind:on={() => is(value), (on) => turn(value, on, label)} /></Cell>{/each}</Cells>
{/snippet}

{#if one}
  <Stack>
    <Cells title="Webhook">
      <Cell icon={!one.on ? 'pause' : one.wrong ? 'warning' : 'checkCircle'} tone={!one.on ? undefined : one.wrong ? 'warning' : 'success'} label={!one.on ? 'Paused' : one.wrong ? 'Needs a look' : 'On'} line={(one.on && one.wrong) || one.host} long />
      <Cell icon="lowercase" label="Name"><Field length={100} value={one.name} ondone={(name) => rename(one, name)} /></Cell>
      <Cell icon="send" label="Send a test" busy={busy === 'test'} disabled={!!busy} onclick={() => test(one)} />
      <Cell icon={one.on ? 'pause' : 'play'} label={one.on ? 'Pause' : 'Go on'} busy={busy === 'pause'} disabled={!!busy} onclick={() => pause(one)} />
      <Cell icon="trash" label="Remove" danger busy={busy === 'remove'} disabled={!!busy} onclick={() => remove(one)} />
    </Cells>
  </Stack>
  <Stack>
    {@render hears((kind) => webhooks.hears(one, kind), (kind, on, label) => webhooks.hear(one.id, kind, on, label))}
    <Stack onsend={() => move(one)}>
      <Cells title="Where it goes" disabled={busy === 'form'} message={wrong || undefined} state={wrong ? 'wrong' : undefined}>{@render where()}</Cells>
      <Button tinted submit wide label="Try and save" busy={busy === 'form'} disabled={!Object.keys(changes).length} />
    </Stack>
  </Stack>
{:else}
  <Stack onsend={add}>
    <Cells title="Where it goes" disabled={busy === 'form'} message={wrong || undefined} state={wrong ? 'wrong' : undefined}>
      <Picker label="Kind" options={formats} bind:value={() => hook.format, (to) => { hook = turned(hook, to as Format); }} />
      <Cell icon="lowercase" label="Name"><Field required length={100} bind:value={() => hook.name, (name) => set({ name })} /></Cell>
      {@render where()}
    </Cells>
    {@render hears((kind) => hook.kinds.includes(kind), (kind, on) => set({ kinds: on ? [...hook.kinds, kind] : hook.kinds.filter((other) => other !== kind) }))}
    <Button tinted submit wide label="Try and add" busy={busy === 'form'} disabled={!good(hook)} />
  </Stack>
{/if}
