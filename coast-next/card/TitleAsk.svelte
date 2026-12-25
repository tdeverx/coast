<!-- What the menu of a title has to ask first: a day, who it is for, or whether you are sure. -->
<script module lang="ts">
  export type Ask = 'watched' | 'again' | 'request' | 'request4k' | 'cancel' | 'decline' | 'unwatch' | 'reset' | 'history' | 'list' | 'link' | 'vrchat' | 'recommend' | 'plan';
</script>
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Cell, Cells, Dialog, Field, Picker, Switch } from '../../coastal';
  import { people } from '../hub/people';
  import type { Made } from './badges';
  import { words } from './titles';
  import { mine } from './yours.svelte';
  let { ask, name, id, kind, seasons, onclose }: { ask: Ask; name: string; id: string; kind: Made; /** Which seasons to ask for. */ seasons: number[]; onclose: () => void } = $props();
  let open = $state(true);
  const say = $derived(words[kind]);
  const close = () => { open = false; };
  const set = (change: Parameters<typeof mine.set>[1]) => { mine.set(id, change); close(); };

  // In your own time, not in the server's.
  const two = (number: number) => String(number).padStart(2, '0'), today = new Date();
  let date = $state(`${today.getFullYear()}-${two(today.getMonth() + 1)}-${two(today.getDate())}`), time = $state(untrack(() => (ask === 'plan' ? '20:30' : `${two(today.getHours())}:${two(today.getMinutes())}`)));
  const at = () => new Date(`${date}T${time}`);
  let called = $state(''), taken = $state(false), server = $state('home'), sharp = $state(untrack(() => ask === 'request4k')), friend = $state('');
  let hours = $state('6'), after = $state(false), track = $state(false), made = $state(false), party = $state(false), specials = $state(false);
  const friends = people.filter(({ id }) => id !== 'morgan');
  const which = $derived(kind === 'series' && seasons.length ? `This asks for season${seasons.length > 1 ? 's' : ''} ${new Intl.ListFormat('en-GB').format([...seasons].sort().map(String))}.` : undefined);

  const sure: Partial<Record<Ask, { title: string; message: string; no?: string; yes: string; safe?: boolean; run: () => void }>> = untrack(() => ({
    cancel: { title: 'Cancel this request?', message: `${name} is no longer asked for.`, no: 'Keep it', yes: 'Cancel request', run: () => set({ request: undefined }) },
    decline: { title: 'Decline this request?', message: `Whoever asked for ${name} hears about it.`, yes: 'Decline', run: () => set({ request: 'declined' }) },
    unwatch: { title: `Mark as not ${say.done}?`, message: `Your place in ${name} goes. When you ${say.done} it stays in your history.`, yes: `Mark as not ${say.done}`, safe: true, run: () => set({ watched: false, left: undefined }) },
    reset: { title: 'Forget your place?', message: `${name} starts from the beginning again. Your history stays.`, yes: 'Forget', run: () => set({ left: undefined, behind: undefined }) },
    history: { title: 'Remove from history?', message: `Every time you ${say.done} ${name} goes. Your rating stays.`, yes: 'Remove', run: () => set({ watched: false, last: undefined, again: undefined }) },
  }));
  const question = $derived(sure[ask]);
</script>

{#snippet back()}<Button label="Cancel" onclick={close} />{/snippet}
{#snippet when()}
  <Cell icon="calendar" label="Date"><Field kind="date" bind:value={date} required /></Cell>
  <Cell icon="clock" label="Time"><Field kind="time" bind:value={time} required /></Cell>
{/snippet}

{#if question}
  <Dialog bind:open alert title={question.title} message={question.message} {onclose}>
    {#snippet actions()}<Button label={question.no ?? 'Cancel'} onclick={close} /><Button tinted danger={!question.safe} label={question.yes} onclick={question.run} />{/snippet}
  </Dialog>
{:else if ask === 'watched' || ask === 'again'}
  {@const again = ask === 'again'}
  <Dialog bind:open title={again ? `${say.verb} ${name} again` : kind === 'album' ? `Log ${name}` : `Mark ${name} as ${say.done}`} message={again ? 'Only what comes after that counts. Your history stays.' : undefined} {onclose}
    onsend={() => { if (again) set({ again: at() }); else if (kind === 'album') set({ last: at() }); else { mine.watched(id, at()); close(); } }}>
    <Cells material="fill">{@render when()}{#if kind === 'series' && !again}<Cell icon="layers" label="Include specials"><Switch bind:on={specials} /></Cell>{/if}</Cells>
    {#snippet actions()}{@render back()}<Button tinted submit label={again ? 'Start' : kind === 'album' ? 'Log it' : say.mark} />{/snippet}
  </Dialog>
{:else if ask === 'plan'}
  <Dialog bind:open title={`Plan ${name}`} {onclose} onsend={() => set({ planned: at() })}>
    <Cells material="fill">{@render when()}<Cell icon="party" label="Plan a party"><Switch bind:on={party} /></Cell></Cells>
    {#snippet actions()}{@render back()}<Button tinted submit label="Save" />{/snippet}
  </Dialog>
{:else if ask === 'request' || ask === 'request4k'}
  <Dialog bind:open title={`Request ${name}`} message={[which, 'You hear about it as soon as it is there.'].filter(Boolean).join(' ')} {onclose} onsend={() => set({ request: 'asked' })}>
    <Cells material="fill">
      <Picker icon="server" label="Server" bind:value={server} options={[{ value: 'home', label: 'Home' }, { value: 'attic', label: 'Attic' }]} />
      <Cell icon="hd" label="In 4K"><Switch bind:on={sharp} /></Cell>
    </Cells>
    {#snippet actions()}{@render back()}<Button tinted submit label="Request" />{/snippet}
  </Dialog>
{:else if ask === 'list'}
  <Dialog bind:open title="Create a list" {onclose} onsend={() => { if (mine.begin(called.trim(), id)) close(); else taken = true; }}>
    <Cells material="fill" state={taken ? 'wrong' : undefined} message={taken ? 'You already have a list with this name.' : undefined}>
      <Cell icon="list" label="Name"><Field bind:value={called} required onchange={() => (taken = false)} /></Cell>
    </Cells>
    {#snippet actions()}{@render back()}<Button tinted submit label="Create" disabled={!called.trim()} />{/snippet}
  </Dialog>
{:else if ask === 'recommend'}
  <Dialog bind:open title={`Recommend ${name}`} {onclose}>
    <Cells material="fill">{#each friends as one (one.id)}<Cell art={one.face} label={one.name} pressed={friend === one.id} onclick={() => (friend = one.id)} />{/each}</Cells>
    {#snippet actions()}{@render back()}<Button tinted label="Send" disabled={!friend} onclick={close} />{/snippet}
  </Dialog>
{:else}
  <Dialog bind:open title={ask === 'vrchat' ? `Share ${name} to VRChat` : `Share ${name}`} message={made ? 'Anyone with this link can play it until it expires.' : 'Anyone with the link can play it, without signing in.'} {onclose} onsend={() => (made = true)}>
    <Cells material="fill">
      {#if made}<Cell icon="link" label="Link"><Field readonly value="https://coast.example/s/7f3k" /></Cell>
      {:else}
        <Cell icon="clock" label="Expires in"><Field kind="number" bind:value={hours} min={1} max={24} required note="hours" /></Cell>
        <Cell icon="closeCircle" label="Close after playback"><Switch bind:on={after} /></Cell>
        <Cell icon="history" label="Count as watched by you"><Switch bind:on={track} /></Cell>
      {/if}
    </Cells>
    {#snippet actions()}{#if made}<Button danger label="Take it back" onclick={close} /><Button tinted label="Done" onclick={close} />{:else}{@render back()}<Button tinted submit label="Create" />{/if}{/snippet}
  </Dialog>
{/if}
