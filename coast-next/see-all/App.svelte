<!--
  For You with its progress row, and the six ways "See all" on it can work. The bar at the foot goes from one to the next.
  `#3` is the row, `#3-all` what it opens, so the way back of the browser works too.
-->
<script lang="ts">
  import { tick, untrack } from 'svelte';
  import { Button, Cell, Cells, Dialog, Divider, Dock, Edge, Fold, Frame, Icon, Lazy, Marked, Page, Pill, Section, Segmented, Side, Stack, Surface, Swap, Text, screen, type SidePage } from '../../coastal';
  import { partsOf, viewsOf, type View } from '../progress/views';
  import * as pool from '../row-styles/pool';
  import Row from '../row-styles/Row.svelte';
  import Top from '../row-styles/Top.svelte';
  import { byTime, inPart, type Of, type Order } from './data';
  import One from './One.svelte';
  import { ways } from './ways';

  const clean = new URLSearchParams(location.search).has('clean');
  const read = () => { const [, n, all] = /^#(\d+)(?:-(all|page))?$/.exec(location.hash) ?? []; return { n: ways.some((way) => way.n === Number(n)) ? Number(n) : 1, seen: all as 'all' | 'page' | undefined }; };
  let at = $state.raw(read()), part = $state<View>('continue'), of = $state<Of>('all'), order = $state<Order>('last'), telling = $state(false), menu = $state(false), narrow = $state(false), setting = $state<'of' | 'order'>();
  const way = $derived(ways.find(({ n }) => n === at.n)!), all = $derived(!!at.seen);
  /** What the page is: For You, or what that way opens in its place. */
  const place = $derived(!at.seen || (way.stays && at.seen !== 'page') ? 'home' : at.seen === 'page' ? '1' : String(at.n));
  const go = (n: number, seen?: 'all' | 'page') => { location.hash = `${n}${seen ? `-${seen}` : ''}`; };
  const step = (by: number) => go(ways[(ways.indexOf(way) + by + ways.length) % ways.length]!.n, at.seen && 'all');
  const back = () => go(at.n);

  /** The row is what this is about, so it is what you see first. */
  const aim = () => { const row = document.querySelector('section[aria-label="Progress"]'); if (row) scrollTo({ top: scrollY + row.getBoundingClientRect().top - innerHeight / 4, behavior: 'instant' }); }; // by hand: with a little of what stands over it
  $effect(() => { if (untrack(() => place) === 'home') void tick().then(aim); });
  /** Coming back, For You is where it was. */
  let was = 0;
  const hear = () => {
    const next = read(), before = place;
    if (before === 'home') was = scrollY;
    at = next; setting = undefined;
    if (place !== before) void tick().then(() => scrollTo({ top: place === 'home' ? was : 0, behavior: 'instant' }));
  };

  const views = viewsOf(false), parts = $derived(partsOf(views, [], part).map((one) => ({ ...one, disabled: !inPart(one.value as View).length })));
  const key = $derived(`${part} ${of} ${order}`), partOf = (shown: string) => shown.split(' ')[0] as View;
  const labelOf = (view: View) => parts.find(({ value }) => value === view)!.label;
  const inProgress = $derived(parts.filter(({ value }) => value === 'continue' || value === 'next' || value === 'paused'));
  const kinds: { value: Of; label: string }[] = [{ value: 'all', label: 'Everything' }, { value: 'movie', label: 'Movies' }, { value: 'show', label: 'Shows' }];
  const orders: { value: Order; label: string }[] = [{ value: 'last', label: 'Last watched' }, { value: 'left', label: 'Least left' }, { value: 'name', label: 'A to Z' }];
  const set = $derived(of !== 'all' || order !== 'last'), ordered = $derived(place !== 'home' && place !== '3');

  /** Way 2: where the page is, and the way to a part. */
  let list = $state<ReturnType<typeof Lazy>>(), stands = $state<string>('continue');
  /** Way 4: closing it from its foot brings back the row it was. */
  const close = () => { back(); void tick().then(() => aim()); };
  const beside = $derived<SidePage | undefined>(at.n === 5 && at.seen === 'all' ? { id: 'progress', title: 'Progress', href: '#5-page', content: lines } : undefined);
  const later = $derived(place === '6' && part === 'later');
</script>

<svelte:window onhashchange={hear} onkeydown={(event) => { if (event.defaultPrevented || telling || (event.target as Element).closest?.('[role=radiogroup], [role=group], input')) return; if (event.key === 'Escape' && all) back(); const by = { ArrowRight: 1, ArrowLeft: -1 }[event.key]; if (by) step(by); }} />

{#snippet segments()}<Segmented label="Progress" options={parts} bind:value={() => part, (value) => (part = value as View)} />{/snippet}
{#snippet three()}<Segmented label="In progress" options={inProgress} bind:value={() => part, (value) => (part = value as View)} />{/snippet}
{#snippet count(many: number)}<Text quiet counts>{many}</Text>{/snippet}
{#snippet opens()}<Stack across>{@render segments()}<Button bare icon={all ? 'close' : 'down'} label={all ? 'Show less' : 'See all'} onclick={() => (all ? back() : go(4, 'all'))} /></Stack>{/snippet}
{#snippet grid(title: string, end: typeof segments)}<Section {title} {end} list="cards" shown={key}>{#snippet children(shown)}{#each inPart(partOf(shown), of, order) as one (one.title.id)}<One {one} />{/each}{/snippet}</Section>{/snippet}

{#snippet home()}
  <Page hero={top}>
      {#if at.n === 4}<Stack>
        <!-- by hand: as many in the row as Coast asks for before someone wants all of it -->
        <Section title="Progress" end={opens} list={all ? 'cards' : false} shown={`${key} ${all ? 'all' : 'row'}`}>{#snippet children(shown)}{@const [view, , , much] = shown.split(' ')}{#each inPart(view as View, of, order).slice(0, much === 'all' ? undefined : 12) as one (one.title.id)}<One {one} />{/each}{/snippet}</Section>
        {#if all}<Stack center><Button icon="minus" label="Show less" onclick={close} /></Stack>{/if}
      </Stack>{:else}
        <Section title="Progress" href="#{at.n}-all" end={segments} shown={key}>{#snippet children(shown)}{#each inPart(partOf(shown), of, order).slice(0, 12) as one (one.title.id)}<One {one} />{/each}{/snippet}</Section>
      {/if}
    <Row of="cutout" look="like" on="for-you" />
    <Row of="large" look="worth" on="for-you" />
    <Row of="cards" look="usual" on="for-you" />
  </Page>
{/snippet}
{#snippet top()}<Top on="for-you" />{/snippet}
{#snippet topLater()}<Top on="later" />{/snippet}

{#snippet everything()}
  <Page>
    <Lazy bind:this={list} label="Progress" gap="section" items={views} key={(view) => view} onat={(view) => (stands = view)}>{#snippet children(view)}
      {@const all = inPart(view, of, order)}
      {#snippet end()}{@render count(all.length)}{/snippet}
      <Section title={labelOf(view)} {end} list="cards" shown={`${of} ${order}`}>{#each all as one (one.title.id)}<One {one} />{/each}</Section>
    {/snippet}</Lazy>
  </Page>
{/snippet}
{#snippet time()}
  {@const lots = byTime(of)}
  {#snippet end()}{@render count(lots.reduce((sum, { all }) => sum + all.length, 0))}{/snippet}
  <Page><Section title="What is left" {end} list="whole" shown={of}><Lazy label="What is left" gap="section" items={lots} key={({ mark, says }) => `${mark} ${says}`}>{#snippet children({ mark, says, all })}
    <Marked {mark} {says} many={all.length} art={pool.wideOf(all[0]!.title)}>{#each all as one (one.title.id)}<One {one} wide />{/each}</Marked>
  {/snippet}</Lazy></Section></Page>
{/snippet}
{#snippet own()}
  {#if part === 'later'}<Page hero={topLater}><Row of="numbers" look="lengths" on="later" /><Row of="numbers" look="days" on="later" /></Page>
  {:else if part === 'favourites'}{#snippet end()}{@render count(inPart('favourites', of).length)}{/snippet}<Page>{@render grid('Favourites', end)}</Page>
  {:else}<Page>{@render grid('In progress', three)}</Page>{/if}
{/snippet}

{#snippet content()}
  <Swap id={place} what={place}>{#snippet children(which)}
    {#if which === 'home'}{@render home()}
    {:else if which === '1'}<Page>{@render grid('Progress', segments)}</Page>
    {:else if which === '2'}{@render everything()}
    {:else if which === '3'}{@render time()}
    {:else}{@render own()}{/if}
  {/snippet}</Swap>
{/snippet}

{#snippet lines()}
  <Stack>
    {@render segments()}
    <Swap id={key} what={key}>{#snippet children(shown)}<Cells label={labelOf(partOf(shown))}>{#each inPart(partOf(shown), of, order) as one (one.title.id)}<One {one} side />{/each}</Cells>{/snippet}</Swap>
  </Stack>
{/snippet}

{#snippet pages()}<Fold icon={later ? 'bookmark' : 'home'} label="Pages" says={later ? 'Later' : 'For You'} bind:open={menu} before={place === 'home' ? undefined : 'For You'} onreturn={back}>{#snippet children(leave)}<Stack gap="tight"><Cell icon="home" label="For You" pressed={!later} onclick={() => { leave(); back(); }} /><Cell icon="bookmark" label="Later" disabled /><Cell icon="calendar" label="Calendar" disabled /></Stack>{/snippet}</Fold>{/snippet}
{#snippet choose()}
  <Fold icon="sliders" label="Sort and filter" pressed={set} bind:open={narrow} onback={setting ? () => (setting = undefined) : undefined}>{#snippet children()}
    <Swap id={setting ?? 'all'} what={{ setting }}>{#snippet children({ setting: which }: { setting?: 'of' | 'order' })}<Stack gap="tight">
      {#if which}
        <Cell icon="left" label={which === 'of' ? 'Kind' : 'Order'} onclick={() => (setting = undefined)} />
        {#if which === 'of'}{#each kinds as { value, label } (value)}<Cell {label} pressed={of === value} onclick={() => { of = value; setting = undefined; }} />{/each}
        {:else}{#each orders as { value, label } (value)}<Cell {label} pressed={order === value} onclick={() => { order = value; setting = undefined; }} />{/each}{/if}
      {:else}
        <Cell icon="film" label="Kind" value={kinds.find(({ value }) => value === of)!.label} opens onclick={() => (setting = 'of')} />
        {#if ordered}<Cell icon="sliders" label="Order" value={orders.find(({ value }) => value === order)!.label} opens onclick={() => (setting = 'order')} />{/if}
        {#if set}<Divider /><Cell icon="refresh" label="Back to normal" onclick={() => { of = 'all'; order = 'last'; }} />{/if}
      {/if}
    </Stack>{/snippet}</Swap>
  {/snippet}</Fold>
{/snippet}
{#snippet start()}<Stack across>{@render pages()}{@render choose()}</Stack>{/snippet}
{#snippet jumps()}<Segmented label="Go to a part" options={parts} bind:value={() => stands, (value) => { stands = value; list?.show(value); }} />{/snippet}
{#snippet bar()}<Dock at="top" shown={!(screen.narrow && !!beside)} {start} end={place === '2' && !screen.phone ? jumps : undefined} />{/snippet}

{#snippet blur()}<Edge at="right" shade shown={!!beside} />{/snippet}
{#snippet hub()}<Side label="Progress" open={!!beside} onclose={back} page={beside}>{#snippet children()}{/snippet}</Side>{/snippet}
{#snippet pill()}<Dock at="top" shown={!!beside}>{#snippet end()}<Surface material="glass" shape="circle" label="Close" onclick={back}><Icon name="close" /></Surface>{/snippet}</Dock>{/snippet}

{#snippet names()}{#each ways as { n, name } (n)}<Cell label={`${n}. ${name}`} pressed={n === at.n} onclick={() => go(n, at.seen && 'all')} />{/each}{/snippet}
{#snippet toast()}{#if !clean}<Dock at="bottom" shown={!(screen.narrow && !!beside)}><Stack center gap="nest">
  {#if place === '2' && screen.phone}{@render jumps()}{/if}
  <Surface fit><Button bare icon="left" label="The way before" onclick={() => step(-1)} /><Button label={`${way.n}. ${way.name}`} menu={names} /><Button bare icon="info" label="About this way" opens="dialog" onclick={() => (telling = true)} /><Button bare icon="right" label="The next way" onclick={() => step(1)} /></Surface>
</Stack></Dock>{/if}
<Dialog bind:open={telling} title={`${way.n}. ${way.name}`} message={way.line}>
  <Cells material="fill"><Cell icon="plus" label="Good" line={way.good} long /><Cell icon="minus" label="Less good" line={way.bad} long /></Cells>
  {#snippet actions()}<Button tinted label={all ? 'Got it' : 'Try it'} onclick={() => { telling = false; if (!all) go(at.n, 'all'); }} />{/snippet}
</Dialog>{/snippet}

<Frame {content} {bar} {blur} {hub} {pill} {toast} />
