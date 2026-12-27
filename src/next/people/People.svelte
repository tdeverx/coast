<!-- The People pages of Backstage: who is on the server, their groups, what each can do, and what admins get to. Only for an admin, which whoever draws it sees to. -->
<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import { Button, Cell, Cells, Dialog, Empty, Page, Section, Swap, Waiting } from 'coastal';
  import type { Hours } from '#lib/auth/rights.js';
  import { message } from '#lib/ui/client.js';
  import { told } from '../notes/told';
  import { changesLine, nameOf, people as many, type Someone } from './access';
  import Admins from './Admins.svelte';
  import Everyone from './Everyone.svelte';
  import Group from './Group.svelte';
  import Overview from './Overview.svelte';
  import { People, type Moving } from './roster.svelte';
  import Person from './Person.svelte';
  import Profile from '../settings/yours/Profile.svelte';
  let { path, onpath, end, hours, children }: {
    /** What follows `people` in Backstage. */
    path: string[]; onpath: (path: string[]) => void;
    /** Stands beside the title of the first page, like the tabs of Backstage. */
    end?: Snippet;
    /** Draws the hours someone can play in, and hands over what changed. Without it they are only shown. */
    hours?: Snippet<[value: Hours, disabled: boolean, onchange: (value: Hours) => void]>;
    /** More on the first page. */
    children?: Snippet;
  } = $props();
  const people = new People();
  $effect(() => untrack(() => void people.load()));

  /** Where it is, once it is known who and what there is. */
  const at = $derived.by(() => {
    const [kind, id] = path;
    if (people.stage !== 'ready') return { id: people.stage };
    if (kind === 'everyone' || kind === 'admins') return { id: kind };
    if (kind === 'person' && id) { const who = people.one(id), inside = path[2] === 'home' && path[3] ? path.slice(3) : undefined; return { id: [kind, id, ...(inside ?? [])].join(' '), who, inside, gone: !who }; }
    if (kind === 'group' && id) { const group = people.group(id), making = id === 'new' && people.may.change; return { id: `group ${id}`, group, making, gone: !group && !making }; }
    return { id: 'all' };
  });

  // Moving someone says first what changes for them.
  let moving: Moving = $state.raw({ to: null, moves: [] }), open = $state(false), looking = $state(false), sending = $state(false), wrong = $state('');
  const place = $derived(people.group(moving.to)?.name ?? 'no group'), some = $derived(moving.moves.filter(({ changes }) => changes.length));
  const look = async (who: Someone[], to: string | null) => {
    if (looking || !who.length) return;
    looking = true; wrong = '';
    try { moving = await people.look(who, to); open = true; } catch (cause) { told.failed(who.length === 1 ? `Moving ${nameOf(who[0]!)}` : 'Moving them', cause); } finally { looking = false; }
  };
  const move = async () => {
    if (sending) return;
    sending = true; wrong = '';
    try {
      const stayed = await people.move(moving);
      if (!stayed.length) { open = false; return; }
      wrong = stayed[0]!.why;
      // Only whoever is not there yet, as it is now.
      moving = await people.look(stayed.map(({ who }) => who), moving.to);
    } catch (cause) { wrong = message(cause); } finally { sending = false; }
  };
  const whom = $derived(moving.moves.length === 1 ? nameOf(moving.moves[0]!.who) : many(moving.moves.length));
</script>

{#snippet waiting()}<Waiting as="tiles" />{/snippet}
{#snippet closed()}<Empty sky="fog" title="Not open to you" line="The owner decides which parts of the server an admin sees." />{/snippet}
{#snippet failed()}<Empty sky="fog" title="People can’t be reached" line="Coast did not answer. Try again in a moment."><Button material="clear" icon="refresh" label="Try again" onclick={() => void people.load()} /></Empty>{/snippet}
{#snippet gone()}<Empty sky="clear" title="Not here any more" line="Someone may have deleted it."><Button material="clear" icon="friends" label="Everyone" onclick={() => onpath(['everyone'])} /></Empty>{/snippet}

<Swap by="push" id={at.id} what={at}>{#snippet children(at)}
  <Page>
    {#if at.id === 'loading' || at.id === 'closed' || at.id === 'failed'}<Section title="People" list {end} alone={!!end} instead={at.id === 'loading' ? waiting : at.id === 'closed' ? closed : failed}>{''}</Section>
    {:else if at.gone}<Section title="People" list instead={gone}>{''}</Section>
    {:else if at.who && at.inside}{@const { who, inside } = at}{@const homes = people.home(who.id)}
      {#snippet profile()}<Profile path={inside} user={{ id: who.id }} {homes} whose={nameOf(who)} disabled={!who.mayChange} onopen={(id) => onpath(['person', who.id, 'home', ...inside, id])} onback={() => onpath(['person', who.id])} />{/snippet}
      <!-- Pictures stand in sections of their own. -->
      {#if inside[1] === 'picture' && homes.one(inside[0]!)}{@render profile()}{:else}<Section title={homes.one(inside[0]!)?.name ?? 'Profile'} list>{@render profile()}</Section>{/if}
    {:else if at.who}<Person who={at.who} {people} busy={looking} {hours} onmove={look} {onpath} />
    {:else if at.group || at.making}<Group group={at.group} {people} {hours} {onpath} />
    {:else if at.id === 'everyone'}<Everyone {people} busy={looking} onmove={look} {onpath} />
    {:else if at.id === 'admins'}<Admins {people} {onpath} />
    {:else}{@render first()}{/if}
  </Page>
{/snippet}</Swap>
{#snippet first()}<Overview {people} {end} {children} {onpath} />{/snippet}

<Dialog bind:open busy={sending} title={moving.to ? `Move ${whom} to ${place}?` : `Take ${whom} out of their group?`} message={!moving.to ? 'They keep what they can do now, and no group changes it any more.' : !some.length ? 'Nothing changes in what they can do.' : some.length < moving.moves.length ? 'For whoever is not named here nothing changes.' : undefined}>
  {#if some.length || wrong}<Cells material="fill" label="What changes" state={wrong ? 'wrong' : undefined} message={wrong || undefined}>
    {#each some as { who, changes } (who.id)}<Cell icon="user" art={who.avatar ?? undefined} label={nameOf(who)} long line={changesLine(changes, people.names)} />
    {:else}<Cell icon="check" label="Nothing changes for them" />{/each}
  </Cells>{/if}
  {#snippet actions()}<Button label="Cancel" disabled={sending} onclick={() => (open = false)} /><Button tinted label={moving.to ? 'Move' : 'Take out'} busy={sending} onclick={() => void move()} />{/snippet}
</Dialog>
