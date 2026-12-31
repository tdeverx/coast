<!-- A page as someone would scroll through it, with the new uses between the rows of today. A number opens one of them, with its looks, its pages and what it needs in the sidebar. -->
<script lang="ts">
  import { tick } from 'svelte';
  import { Button, Cell, Cells, Dock, Edge, Frame, Hero, Icon, Lazy, Page, Pill, Section, Side, Stack, Swap, Text, screen, type SidePage } from '../../coastal';
  import { plainOf, plainsOf, rowsOf, suits, topOn } from './pages';
  import Row from './Row.svelte';
  import Use from './Use.svelte';
  import { designs, fits, mix, places, unapproved, uses, type Design, type PlaceId, type Step, type Use as One } from './uses';

  /** `#41`, `#41-best` for one of its looks, or `#41-best-numbers` with one of the rows it can hold. */
  const asked = () => location.hash.slice(1), named = () => uses.find(({ n }) => String(n) === asked().split('-')[0]);
  const wanted = (one?: One) => one?.looks.find(({ id }) => id === asked().split('-')[1])?.id;
  const placed = () => (asked() in places ? (asked() as PlaceId) : undefined);
  const holding = () => { const row = asked().split('-')[2]; return row && row in designs ? (row as Design) : undefined; };
  let at = $state.raw<One | undefined>(named()), on = $state<PlaceId>(placed() ?? named()?.on[0] ?? 'discover'), look = $state(wanted(named()) ?? named()?.looks[0]!.id ?? ''), row = $state<Design>(holding() ?? 'cards');
  /** Another visit is another order, and another look at some of it. */
  let visit = $state(0), open = $state(!screen.narrow && !!named()), room = $state(0), last = $state<string>();
  let feed = $state<Lazy<Step>>(), alone = $state<Lazy<'use' | 'more'>>(), aims = true;
  const small = $derived(screen.narrow), steps = $derived(mix(on, visit, plainsOf(on), (id, look) => suits(id, look, on))), now = $derived(at?.looks.find(({ id }) => id === look) ?? at?.looks[0]);
  /** What this feature can hold here. */
  const rows = $derived(at && now?.across ? rowsOf(at.id, now.id, on) : []), held = $derived(rows.includes(row) ? row : 'cards');
  /** The page above it is one scroll away: the row itself is what you see first, for as long as nobody scrolls. */
  const settle = () => { const there = aims && alone?.place('use'); if (there) scrollTo({ top: Math.max(0, there.top - Math.max(innerHeight / 8, (innerHeight - there.high) / 2)), behavior: 'instant' }); };
  const laid = () => { const there = last && feed?.place(last); if (there) scrollTo({ top: Math.max(0, there.top - innerHeight / 4), behavior: 'instant' }); };
  const stand = (id: PlaceId) => { on = id; aims = true; void tick().then(settle); };
  const choose = (id: string) => { look = id; if (at && !fits(at, id, on)) stand(at.on.find((place) => fits(at!, id, place))!); };
  /** The look it had on the page it was opened from, or the first one that can stand there. */
  const lookOn = (one: One) => (steps.find(({ id }) => id === one.id)?.look ?? one.looks.find(({ id }) => fits(one, id, on))?.id ?? one.looks[0]!.id);
  const go = () => {
    const next = named(), place = placed();
    if (next) { if (next !== at) { look = wanted(next) ?? lookOn(next); row = holding() ?? steps.find((step) => step.id === next.id && step.look === look)?.row ?? 'cards'; if (!fits(next, look, on)) on = next.on.find((id) => fits(next, look, id))!; last = undefined; at = next; aims = true; } }
    else { last = at && (steps.find((step) => step.id === at!.id && step.look === look) ?? steps.find(({ id }) => id === at!.id))?.key; at = undefined; if (place && place !== on) { on = place; last = undefined; visit = 0; scrollTo({ top: 0, behavior: 'instant' }); } }
    open = !small && !!next;
  };
  const again = () => { visit += 1; last = undefined; scrollTo({ top: 0, behavior: 'instant' }); if (small) open = false; };
  const leave = () => { last = undefined; aims = false; };
  const turn = (by: number) => { location.hash = String(uses[(uses.indexOf(at!) + by + uses.length) % uses.length]!.n); };
  const beside = $derived.by((): SidePage | undefined => (at ? { id: at.id, title: at.name, content: options } : undefined));
</script>

<svelte:window onhashchange={go} onwheel={leave} onpointerdown={leave} onkeydown={(event) => { if (event.defaultPrevented) return; if (event.key === 'Escape' && at) location.hash = on; }} />

{#snippet looks(all: One['looks'])}{#each all as { id, name } (id)}<Cell label={name} pressed={now?.id === id} onclick={() => choose(id)} />{/each}{/snippet}
{#snippet holds(all: Design[])}{#each all as id (id)}<Cell label={designs[id]} pressed={held === id} onclick={() => { row = id; }} />{/each}{/snippet}
{#snippet options()}
  {#if at && now}
    <Stack>
      <Cells title={`Number ${at.n}`}><Cell icon="left" label="The one before" onclick={() => turn(-1)} /><Cell icon="right" label="The next one" onclick={() => turn(1)} /></Cells>
      <Cells title="Look" message={at.taste}>{@render looks(at.looks.filter(({ open }) => !open))}</Cells>
      {#if at.looks.some(({ open }) => open)}<Cells title="Not approved" message="Never on a page, only here to look at.">{@render looks(at.looks.filter(({ open }) => open))}</Cells>{/if}
      {#if rows.length}<Cells title="The row in it">{@render holds(rows.filter((id) => !unapproved.includes(id)))}</Cells>{/if}
      {#if rows.some((id) => unapproved.includes(id))}<Cells title="Rows that are not approved" message="Never on a page, only here to look at.">{@render holds(rows.filter((id) => unapproved.includes(id)))}</Cells>{/if}
      <Cells title="Where" message={at.ready === 'yes' ? at.data : `Needs something new. ${at.data}`}>{#each at.on as id (id)}{@const { name, icon } = places[id]}<Cell {icon} label={name} pressed={on === id} disabled={!fits(at, now.id, id)} onclick={() => stand(id)} />{/each}</Cells>
    </Stack>
  {/if}
{/snippet}
{#snippet hero()}<Swap id={on} what={on}>{#snippet children(on)}<Hero titles={[topOn(on)]}>{#snippet actions()}<Button material="clear" icon={on === 'discover' ? 'info' : on === 'person' || on === 'studio' ? 'layers' : on === 'books' ? 'book' : 'play'} label={on === 'discover' ? 'Learn more' : on === 'person' || on === 'studio' ? 'See everything' : on === 'books' ? 'Read' : 'Play'} onclick={() => {}} />{/snippet}</Hero>{/snippet}</Swap>{/snippet}
{#snippet plain(turn: number)}<Row {...plainOf(on, turn)} />{/snippet}

{#snippet content()}
  <Swap id={at ? at.id : `${on} ${visit}`} what={at ?? 'feed'}>{#snippet children(which)}
    {#if which === 'feed'}
      <Page {hero} aside={open}>
        <Lazy bind:this={feed} label={places[on].name} gap="section" items={steps} key={({ key }) => key} kind={({ across, plain }) => (across ? 'across' : plain === undefined ? 'row' : 'plain')} onlaid={laid}>{#snippet children(step)}
          {#if step.id}<Use of={step.id} look={step.look!} row={step.row} {on} />{:else}{@render plain(step.plain!)}{/if}
        {/snippet}</Lazy>
      </Page>
    {:else if now}
      <Page {hero} aside={open}>
        <Lazy bind:this={alone} label={which.name} gap="section" items={['use', 'more'] as const} key={(part) => part} kind={(part) => part} onlaid={settle}>{#snippet children(part)}
          {#if part === 'use'}<Swap id={`${look} ${on}`} what={{ look: now.id, on }}>{#snippet children({ look, on })}<Use of={which.id} {look} {on} row={held} />{/snippet}</Swap>{:else}{@render plain(0)}{/if}
        {/snippet}</Lazy>
      </Page>
    {/if}
  {/snippet}</Swap>
{/snippet}

{#snippet bar()}<Dock at="top" leave={room} shown={!(small && open)}>{#snippet start()}<Swap fit id={at && 'back'} what={at}>{#snippet children()}<Button bare icon="left" label="Back to the page" onclick={() => { location.hash = on; }} />{/snippet}</Swap>{/snippet}</Dock>{/snippet}
{#snippet blur()}<Edge at="right" shade shown={open} />{/snippet}
{#snippet hub()}
  <Side label="New uses" {open} onclose={small ? () => (open = false) : undefined} page={beside}>
    <Stack>
      <Cells message="Another order, and other looks."><Cell icon="shuffle" label="Another visit" onclick={again} /></Cells>
      <Cells title="Page">{#each Object.entries(places) as [id, { name, icon }] (id)}<Cell {icon} label={name} pressed={on === id} href="#{id}" />{/each}</Cells>
      <Cells title="By number">{#each uses as { id, n, name } (id)}<Cell label={name} value={String(n)} href="#{n}" />{/each}</Cells>
    </Stack>
  </Side>
{/snippet}
{#snippet pill()}
  <Pill label={open ? 'Close' : at ? 'Looks' : 'Pages'} upright={open} pressed={open} onclick={() => (open = !open)} bind:width={room}>
    <Swap fit id={String(open)} what={{ open, one: !!at }}>{#snippet children({ open, one })}{#if open}<Icon name="close" />{:else}<Stack across gap="nest"><Icon name={one ? 'sliders' : 'layers'} /><Text>{one ? 'Looks' : 'Pages'}</Text></Stack>{/if}{/snippet}</Swap>
  </Pill>
{/snippet}

<Frame {content} {bar} {blur} {hub} {pill} />
