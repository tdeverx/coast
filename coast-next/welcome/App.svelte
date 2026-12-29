<!-- Welcome back, as one briefing in two forms: over the whole screen, or in the hub itself. The page behind it stands in for For You. -->
<script lang="ts">
  import { tick, untrack } from 'svelte';
  import { Button, Cell, Card, Dock, Edge, Frame, Hero, Page, Picker, Section, Stage, Swap, screen } from '../../coastal';
  import { from } from '../for-you/media';
  import HubPill from '../hub/HubPill.svelte';
  import HubSide from '../hub/HubSide.svelte';
  import { Hub } from '../hub/sidebar.svelte';
  import type { Away } from './list';
  import Whole from './new/Whole.svelte';
  import Side from './Side.svelte';
  import { Welcome, type Form } from './welcome.svelte';

  const hub = new Hub(), welcome = new Welcome(hub), titles = from(0);
  // Nothing comes in by itself here, so only the briefing speaks.
  hub.history.stop();
  // The page stays in use beside the sidebar, so the choices at its foot take one press.
  hub.along = 'welcome';
  /** What the page shows: a title someone pressed, or everything. */
  let title = $state<string>();
  hub.shows = (id) => { if (welcome.form === 'full' && welcome.on) welcome.close(); title = id; scrollTo({ top: 0 }); if (screen.narrow) hub.open = false; };
  $effect(() => () => { hub.stop(); welcome.end(); });

  const full = $derived(welcome.on && welcome.form === 'full'), aside = $derived(welcome.on && welcome.form === 'side');
  /** The stage locks the page under it, so it is only there while it is wanted: put up closed, then opened, and gone once it has left. */
  let there = $state(false), up = $state(false), at = $state(0);
  $effect(() => {
    if (!full) { if (!untrack(() => up)) there = false; up = false; return; }
    void welcome.times; there = true; at = 0;
    void tick().then(() => { up = full; });
  });
  const art = $derived(titles.find(({ id }) => id === welcome.stories[Math.min(at, welcome.stories.length - 1)]?.art)?.wide);
  const back = $derived(welcome.left && !hub.place ? [{ id: 'away', icon: 'moon' as const, title: 'While you were away', line: `${welcome.stories.length} ${welcome.stories.length === 1 ? 'thing' : 'things'}`, open: () => welcome.show(welcome.form) }] : []);

  // `#side` or `#full-week` opens one of them.
  const read = () => { const [form, away] = location.hash.slice(1).split('-'); if (['day', 'week', 'quiet'].includes(away ?? '')) welcome.away = away as Away; welcome.show(form === 'side' ? 'side' : 'full'); };
  $effect(() => untrack(read));
</script>

<svelte:window onhashchange={read} onkeydown={(event) => { if (event.key === 'Escape' && full && !hub.open && !event.defaultPrevented) welcome.close(); }} />

{#snippet content()}<Swap id={title ?? 'home'} what={{ title }}>{#snippet children({ title })}
  {@const shown = titles.find(({ id }) => id === title)}
  <Page aside={hub.open}>
    {#snippet hero()}<Hero titles={[shown ?? titles[0]].map(({ id, name, wide }) => ({ id, name, art: wide }))} covered={full}>{#snippet actions()}<Button material="clear" icon="play" label="Play" onclick={() => {}} />{/snippet}</Hero>{/snippet}
    <Section title={shown ? 'More like this' : 'Continue'} aside={hub.open}>{#each titles.filter(({ id }) => id !== shown?.id) as { id, name, wide } (id)}<Card shape="wide" caption {name} art={wide} onclick={() => hub.shows?.(id)} />{/each}</Section>
    <Section title="New to you" aside={hub.open}>{#each titles.toReversed() as { id, name, tall } (id)}<Card caption {name} art={tall} onclick={() => hub.shows?.(id)} />{/each}</Section>
  </Page>
{/snippet}</Swap>{/snippet}

{#snippet stage()}<Stage {art} label="Welcome back" open={up} aside={hub.open} ongone={() => { there = full; }} onclose={welcome.close}>{#key welcome.times}<Whole {welcome} {hub} bind:at />{/key}</Stage>{/snippet}

{#snippet choices()}
  <Picker icon="layers" label="Form" options={[{ value: 'full', label: 'Full screen' }, { value: 'side', label: 'Sidebar' }]} bind:value={() => welcome.form, (form) => welcome.show(form as Form)} />
  <Picker icon="calendar" label="Away for" options={[{ value: 'day', label: 'A day' }, { value: 'week', label: 'A week' }, { value: 'quiet', label: 'A quiet day' }]} bind:value={() => welcome.away, (away) => welcome.start(away as Away)} />
  <Picker icon="user" label="Seen by" options={[{ value: 'morgan', label: 'The owner' }, { value: 'june', label: 'A member' }]} bind:value={() => (hub.admin ? 'morgan' : 'june'), (who) => { hub.me = String(who); welcome.start(); }} />
  <Cell icon="replay" label="Start over" onclick={() => welcome.start()} />
{/snippet}
{#snippet bar()}<Dock at="top" shown={!hub.over}>{#snippet start()}{#if title && !full}<Button bare icon="left" label="Back to For You" onclick={() => { title = undefined; }} />{/if}{/snippet}</Dock><Dock at="bottom"><Button icon="sliders" label="Try it" menu={choices} /></Dock>{/snippet}
{#snippet blur()}<Edge at="right" shade shown={hub.open} />{/snippet}
{#snippet brief()}<Side {welcome} {hub} />{/snippet}
{#snippet side()}<HubSide {hub} first={back} instead={aside ? { rows: brief } : undefined} />{/snippet}
{#snippet pill()}<HubPill {hub} />{/snippet}

<Frame {content} stage={there ? stage : undefined} {bar} {blur} hub={side} {pill} />
