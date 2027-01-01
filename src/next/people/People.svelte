<!-- The People pages of Backstage, in the sidebar: who is on the server, their groups, what each can do, and what admins get to. Only for an admin, which whoever draws it sees to. -->
<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import { Button, Cell, Cells, Dialog, Stack } from 'coastal';
  import Trouble from '../Trouble.svelte';
  import type { Hours } from '#lib/auth/rights.js';
  import { message } from '#lib/ui/client.js';
  import { told } from '../notes/told';
  import { changesLine, nameOf, people as many, type Someone } from './access';
  import Admins from './Admins.svelte';
  import Changes from './Changes.svelte';
  import Everyone from './Everyone.svelte';
  import Group from './Group.svelte';
  import Overview from './Overview.svelte';
  import type { People, Moving } from './roster.svelte';
  import Person from './Person.svelte';
  import Profile from '../settings/yours/Profile.svelte';
  import Until from '../settings/backstage/Until.svelte';
  let { people, path, onpath, onmade, ongone, hours, children }: {
    people: People;
    /** What follows `people` in Backstage. */
    path: string[]; onpath: (path: string[]) => void;
    /** What was new here is there now, under this path. */
    onmade: (path: string[]) => void;
    /** What this page is about is gone. */
    ongone: () => void;
    /** Draws the hours someone can play in, and hands over what changed. Without it they are only shown. */
    hours?: Snippet<[value: Hours, disabled: boolean, onchange: (value: Hours) => void, everyone?: { on: boolean; onchange: (on: boolean) => void }]>;
    /** More on the first page. */
    children?: Snippet;
  } = $props();

  const [kind, id = ''] = $derived(path);
  const who = $derived(kind === 'person' ? people.one(id) : undefined), group = $derived(kind === 'group' ? people.group(id) : undefined), making = $derived(kind === 'group' && id === 'new' && people.may.change);
  /** The page with the rest of what Jellyfin can do, behind that of Everyone, a group or a person. */
  const finer = $derived((kind === 'server' ? id : path[2]) === 'jellyfin');
  // What was not saved goes once someone leaves the pages it was for.
  $effect(() => { const mine = kind === 'server' ? 'everyone' : kind === 'group' ? id : ''; untrack(() => { for (const one of Object.keys(people.drafts)) if (one !== mine) people.draft(one); }); });
  /** Inside someone's home: whose profile, and what is open of it. */
  const inside = $derived(path[2] === 'home' && path[3] ? path.slice(3) : undefined);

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

{#snippet profile(who: Someone, inside: string[])}<Profile path={inside} user={{ id: who.id }} homes={people.home(who.id)} whose={nameOf(who)} disabled={!who.mayChange} onopen={(id) => onpath(['person', who.id, 'home', ...inside, id])} onback={ongone} />{/snippet}

<Until stage={people.stage} what="People" again={() => void people.load()}>
  {#if who && inside}
    <!-- Pictures stand in sections of their own. -->
    {#if inside[1] === 'picture' && people.home(who.id).one(inside[0]!)}{@render profile(who, inside)}{:else}<Stack>{@render profile(who, inside)}</Stack>{/if}
  {:else if who}<Person {who} {people} {finer} busy={looking} {hours} onmove={look} {onpath} {ongone} />
  {:else if group || making}<Group {group} {people} {finer} {hours} {onpath} onmade={(id) => onmade(['group', id])} {ongone} />
  {:else if kind === 'person' || kind === 'group'}<Trouble stage="gone" what={kind}><Button material="clear" icon="friends" label="All people" onclick={() => onmade(['everyone'])} /></Trouble>
  {:else if kind === 'everyone'}<Everyone {people} busy={looking} onmove={look} {onpath} />
  {:else if kind === 'admins'}<Admins {people} {onpath} />
  {:else if kind === 'server'}<Group everyone {people} {finer} {hours} {onpath} />
  {:else if kind === 'changes'}<Changes {people} />
  {:else}<Overview {people} {children} {onpath} />{/if}
</Until>

<Dialog bind:open busy={sending} title={moving.to ? `Move ${whom} to ${place}?` : `Take ${whom} out of their group?`} message={!moving.to ? 'They keep what they can do now, and no group changes it any more.' : !some.length ? 'Nothing changes in what they can do.' : some.length < moving.moves.length ? 'For whoever is not named here nothing changes.' : undefined}>
  {#if some.length || wrong}<Cells material="fill" label="What changes" state={wrong ? 'wrong' : undefined} message={wrong || undefined}>
    {#each some as { who, changes } (who.id)}<Cell icon="user" art={who.avatar ?? undefined} label={nameOf(who)} long line={changesLine(changes, people.names)} />
    {:else}<Cell icon="check" label="Nothing changes for them" />{/each}
  </Cells>{/if}
  {#snippet actions()}<Button label="Cancel" disabled={sending} onclick={() => (open = false)} /><Button tinted label={moving.to ? 'Move' : 'Take out'} busy={sending} onclick={() => void move()} />{/snippet}
</Dialog>
