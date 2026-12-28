<!--
  Six ways a profile page can work, your own and a friend's, and the seventh, which is all of them in one and opens first. The corner at the top right goes from one to the next, since the foot belongs to the page.
  `#1` is the first of them, `#1-mira` the same on a friend, `#1-mira-all-rated` the grid behind it, so the way back of the browser works too.
-->
<script lang="ts">
  import { tick } from 'svelte';
  import { Button, Cell, Cells, Dock, Edge, Empty, Frame, Group, Icon, Page, Pill, Section, Segmented, Side, Stack, Swap, Text, screen, type SidePage } from '../../coastal';
  import { inside, kinds, opens, persons, shows, type Kind, type Of, type Shares } from './data';
  import { ideas } from './ideas';
  import One from './One.svelte';
  import Profile from './Profile.svelte';
  import Start from './Start.svelte';

  const clean = new URLSearchParams(location.search).has('clean');
  type At = { n: number; mira: boolean; all?: Of };
  const read = (): At => { const [, n, mira, all] = /^#(\d+)(-mira)?(?:-all-(\w+))?$/.exec(location.hash) ?? []; return { n: ideas.some((idea) => idea.n === Number(n)) ? Number(n) : 7, mira: !!mira, all: opens.find(({ value }) => value === all)?.value }; };
  const to = ({ n, mira, all }: At) => `#${n}${mira ? '-mira' : ''}${all ? `-all-${all}` : ''}`;
  let at = $state.raw(read()), kind = $state<Kind>('all'), shares = $state<Shares>('all'), guest = $state(false), choosing = $state(false), searching = $state(false), room = $state(0);
  const idea = $derived(ideas.find(({ n }) => n === at.n)!), who = $derived(persons[at.mira ? 'mira' : 'you']);
  const seen = $derived<Shares>(at.mira ? shares : guest ? 'some' : 'all');
  const go = (next: Partial<At>) => { location.hash = to({ ...at, all: undefined, ...next }); };
  const step = (by: number) => go({ n: ideas[(ideas.indexOf(idea) + by + ideas.length) % ideas.length]!.n });

  /** What is chosen at the foot, for the ways that have something there. Each keeps its own. */
  let chosen = $state<Record<string, string>>({});
  const foots: Record<string, { value: string; label: string }[]> = $derived({
    4: [{ value: 'now', label: 'Now' }, { value: 'loves', label: 'Loves' }, { value: 'lists', label: 'Lists' }, { value: 'together', label: 'Together' }, { value: 'stats', label: 'Stats' }],
    5: kinds.map(({ value, label }) => ({ value, label: value === 'screen' && screen.phone ? 'Watch' : label })),
    6: at.mira ? [{ value: 'both', label: 'Both of you' }, { value: 'them', label: who.name }] : [{ value: 'you', label: 'You' }, { value: 'friends', label: 'With friends' }],
    7: [{ value: 'page', label: at.mira ? who.name : 'You' }, { value: 'loves', label: 'Loves' }, at.mira ? { value: 'together', label: 'Both of you' } : { value: 'friends', label: 'With friends' }, ...(shows('insights', seen) ? [{ value: 'stats', label: 'Stats' }] : [])],
  });
  const foot = $derived(seen === 'none' ? undefined : foots[at.n]), key = $derived(`${at.n}${at.n >= 6 && at.mira ? 'm' : ''}`), part = $derived(foot?.find(({ value }) => value === chosen[key])?.value ?? foot?.[0]!.value ?? '');
  const choose = (value: string) => { chosen = { ...chosen, [key]: value }; scrollTo({ top: 0, behavior: 'instant' }); };

  const parts = $derived(opens.map(({ value, label, part }) => ({ value, label, disabled: !shows(part, seen) })));
  const grid = $derived(at.all && inside(who, at.all).filter((one) => kind === 'all' || one.kind === kind));

  /** Nothing to filter where nothing is shared, where the foot already has the kinds, and in the stats, which aren't there yet. */
  const filters = $derived(seen !== 'none' && (!!at.all || (at.n !== 5 && part !== 'stats'))), named = $derived(kinds.find(({ value }) => value === kind)?.label);

  let was = 0;
  const hear = () => {
    const next = read(), before = at;
    if (!before.all) was = scrollY;
    if (next.mira !== before.mira || next.n !== before.n) { kind = 'all'; guest = false; }
    at = next;
    if (before.all !== next.all) void tick().then(() => scrollTo({ top: !next.all && before.n === next.n ? was : 0, behavior: 'instant' }));
    else scrollTo({ top: 0, behavior: 'instant' });
  };
  const beside = $derived<SidePage>({ id: 'ideas', title: 'Profile ideas', content: options });
</script>

<svelte:window onhashchange={hear} onkeydown={(event) => { if (event.defaultPrevented || (event.target as Element).closest?.('[role=radiogroup], [role=group], input')) return; if (event.key === 'Escape') { if (choosing) choosing = false; else if (at.all) go({}); } const by = { ArrowRight: 1, ArrowLeft: -1 }[event.key]; if (by) step(by); }} />

{#snippet content()}
  <Swap id={`${to(at).replace(/-all.*/, '')} ${at.all ? 'all' : ''}`} what={at}>{#snippet children(now)}
    {#if now.all}
      <Page aside={choosing}><Section title={opens.find(({ value }) => value === at.all)?.label ?? ''} alone list="cards" shown={`${at.all} ${kind}`} instead={grid && !grid.length ? nothing : undefined}>{#snippet children()}{#each grid ?? [] as one (one.id)}<One {one} only />{/each}{/snippet}</Section></Page>
    {:else}
      <Profile n={now.n} who={persons[now.mira ? 'mira' : 'you']} {kind} shares={seen} {part} aside={choosing} {guest} all={(all) => to({ ...at, all })} onfriend={() => go({ mira: true })} onguest={() => (guest = !guest)} onkind={(to) => { kind = to; scrollTo({ top: 0, behavior: 'instant' }); }} />
    {/if}
  {/snippet}</Swap>
{/snippet}

{#snippet options()}
  <Stack>
    <Cells>{#each ideas as { n, name } (n)}<Cell label={`${n}. ${name}`} pressed={n === at.n} onclick={() => go({ n })} />{/each}</Cells>
    <Cells title="Whose"><Cell icon="user" label="Your own" pressed={!at.mira} onclick={() => go({ mira: false })} /><Cell icon="friends" label="A friend’s" pressed={at.mira} onclick={() => go({ mira: true })} /></Cells>
    {#if at.mira}<Cells title="What Mira shares">{#each [['all', 'Everything'], ['some', 'Some of it'], ['none', 'Nothing']] as [value, label] (value)}<Cell label={label!} pressed={shares === value} onclick={() => (shares = value as Shares)} />{/each}</Cells>{/if}
    <Cells title={`About ${idea.n}`} message={idea.line}><Cell icon="plus" label="Good" line={idea.good} long /><Cell icon="minus" label="Less good" line={idea.bad} long /></Cells>
  </Stack>
{/snippet}

{#snippet bar()}<Dock at="top" leave={clean ? 0 : room} whole={screen.phone && searching} shown={!(screen.narrow && choosing)}>{#snippet beside(room)}<Start says={at.all ? who.name : undefined} before={at.all ? who.name : at.mira ? 'Your profile' : undefined} onreturn={() => (at.all ? go({}) : go({ mira: false }))} onprofile={() => go({ mira: false })} bind:searching {room} />{/snippet}</Dock>{/snippet}
{#snippet nothing()}<Empty caption sky="clear" title={kind === 'all' ? 'Nothing here yet' : `No ${named!.toLowerCase()} here yet`}>{#if kind !== 'all'}<Button material="clear" label="Show everything" onclick={() => (kind = 'all')} />{/if}</Empty>{/snippet}
{#snippet choices()}{#each kinds as { value, label } (value)}<Cell {label} pressed={kind === value} one onclick={() => { kind = value; scrollTo({ top: 0, behavior: 'instant' }); }} />{/each}{/snippet}
{#snippet filter()}{#if filters}<Button bare={kind === 'all' || screen.phone} icon="sliders" label={kind === 'all' || screen.phone ? 'Filter' : named} pressed={kind !== 'all'} menu={choices} />{/if}{/snippet}
{#snippet toast()}
  <Dock at="bottom" wide shown={!(screen.narrow && choosing) && !(screen.phone && searching)}>
    <Swap id={at.all ? 'grid' : key} what={at.all ? 'grid' : foot ? 'page' : undefined}>{#snippet children(which)}<Stack center><Group>
      {#if which === 'grid'}<Segmented label="Which part" options={parts} bind:value={() => at.all ?? 'favourites', (all) => go({ all: all as Of })} />
      {:else if foot}<Segmented label="Part of the page" options={foot} bind:value={() => part, choose} />{/if}
      {@render filter()}
    </Group></Stack>{/snippet}</Swap>
  </Dock>
{/snippet}
{#snippet blur()}<Edge at="right" shade shown={choosing} />{/snippet}
{#snippet hub()}<Side label="Profile ideas" open={choosing} onclose={screen.narrow ? () => (choosing = false) : undefined} page={beside}>{#snippet children()}{/snippet}</Side>{/snippet}
{#snippet pill()}{#if !clean}
  <Pill label={choosing ? 'Close' : 'Choose an idea'} upright={choosing} pressed={choosing} onclick={() => (choosing = !choosing)} shown={!(screen.phone && searching)} bind:width={room}>
    <Swap fit id={String(choosing)} what={{ choosing }}>{#snippet children({ choosing: open })}{#if open}<Icon name="close" />{:else}<Stack across gap="nest"><Icon name="layers" /><Text>{screen.phone ? `${idea.n} of 7` : `${idea.n}. ${idea.name}`}</Text></Stack>{/if}{/snippet}</Swap>
  </Pill>
{/if}{/snippet}

<Frame {content} {bar} {blur} {hub} {pill} {toast} />
