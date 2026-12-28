<!-- Every approved row under each other, by number. One of them opens on a page it can stand on, with its looks and those pages in the sidebar. -->
<script lang="ts">
  import { tick } from 'svelte';
  import { Button, Cell, Cells, Dock, Edge, Frame, Icon, Lazy, Page, Pill, Section, Side, Stack, Swap, Text, screen, type SidePage } from '../../coastal';
  import Title from '../card/Title.svelte';
  import * as pool from './pool';
  import Row from './Row.svelte';
  import { onOf, parts, places, styles, type PlaceId, type Style } from './styles';
  import Top from './Top.svelte';

  const named = () => styles.find(({ id, n }) => [id, String(n)].includes(location.hash.slice(1)));
  let at = $state.raw<Style | undefined>(named()), look = $state(named()?.looks[0]!.id ?? ''), on = $state<PlaceId>(named()?.looks[0]!.on[0] ?? 'for-you'), open = $state(!screen.narrow && !!named()), room = $state(0), last = $state<string>();
  let all = $state<Lazy<Style>>();
  const small = $derived(screen.narrow), now = $derived(at?.looks.find(({ id }) => id === look) ?? at?.looks[0]);
  /** These begin with a row, and have nothing above it. */
  const bare = $derived(on === 'lists' || on === 'genres' || on === 'upcoming');
  /** The page above it is one scroll away: the row itself is what you see first, for as long as nobody scrolls. by hand: a high one begins clear of the bar */
  let page = $state<Lazy<'row' | 'more'>>(), aims = true;
  const settle = () => { const there = aims && page?.place('row'); if (there) scrollTo({ top: Math.max(0, there.top - Math.max(innerHeight / 8, (innerHeight - there.high) / 2)), behavior: 'instant' }); };
  const stand = (id: PlaceId) => { on = id; aims = true; void tick().then(settle); };
  const choose = (id: string) => { const next = at?.looks.find((one) => one.id === id); if (!next) return; look = id; if (!next.on.includes(on)) stand(next.on[0]!); };
  const go = () => {
    const next = named();
    if (next?.id === at?.id) return;
    last = next ? undefined : at?.id;
    at = next; look = next?.looks[0]!.id ?? ''; on = next?.looks[0]!.on[0] ?? 'for-you';
    open = !small && !!next; aims = true;
  };
  const laid = () => { const there = last && all?.place(last); if (there) scrollTo({ top: Math.max(0, there.top - innerHeight / 4), behavior: 'instant' }); };
  const leave = () => { last = undefined; aims = false; };
  const beside = $derived.by((): SidePage | undefined => (at ? { id: at.id, title: at.name, content: options } : undefined));
  const step = (by: number) => { location.hash = styles[(styles.indexOf(at!) + by + styles.length) % styles.length]!.id; };
  const says = (style: Style) => [style.looks.length > 1 && `${style.looks.length} looks`, onOf(style).map((id) => places[id].name).join(', ')].filter(Boolean).join('. ');
</script>

<svelte:window onhashchange={go} onwheel={leave} onpointerdown={leave} onkeydown={(event) => { if (event.defaultPrevented) return; if (event.key === 'Escape' && at) location.hash = 'all'; }} />

{#snippet options()}
  {#if at && now}
    <Stack>
      <Cells title={`${at.n} of ${styles.length}`}><Cell icon="left" label="The one before" onclick={() => step(-1)} /><Cell icon="right" label="The next one" onclick={() => step(1)} /></Cells>
      <Cells title="Look" message={now.when ?? at.when}>{#each at.looks as { id, name } (id)}<Cell label={name} pressed={now.id === id} onclick={() => choose(id)} />{/each}</Cells>
      <Cells title="Where">{#each onOf(at) as id (id)}{@const { name, icon, soon } = places[id]}<Cell {icon} label={name} value={soon ? 'Not built yet' : undefined} pressed={on === id} disabled={!now.on.includes(id)} onclick={() => stand(id)} />{/each}</Cells>
    </Stack>
  {/if}
{/snippet}
{#snippet hero()}<Top {on} />{/snippet}

{#snippet content()}
  <Swap id={at?.id ?? 'all'} what={at ?? 'all'}>{#snippet children(which)}
    {#if which === 'all'}
      <Page aside={open}>
        <Lazy bind:this={all} label="Approved rows" gap="section" items={styles} key={({ id }) => id} kind={({ id }) => id} onlaid={laid}>{#snippet children(style)}
          <Stack>
            {#if styles.find(({ part }) => part === style.part) === style}{@const { name, says } = parts[style.part]}<Section title={name} size="large" list><Text quiet>{says}</Text></Section>{/if}
            <Section title={style.name} href="#{style.id}" mark={String(style.n)} list><Text quiet>{says(style)}</Text></Section>
            <Row of={style.id} look={style.looks[0]!.id} on={style.looks[0]!.on[0]!} />
          </Stack>
        {/snippet}</Lazy>
      </Page>
    {:else if now}
      <Page hero={bare ? undefined : hero} aside={open}>
        <Lazy bind:this={page} label={which.name} gap="section" items={['row', 'more'] as const} key={(part) => part} kind={(part) => part} onlaid={settle}>{#snippet children(part)}
          {#if part === 'row'}<Swap id={`${look} ${on}`} what={{ look, on }}>{#snippet children({ look, on })}<Row of={which.id} {look} {on} />{/snippet}</Swap>
          {:else}<Section title={on === 'upcoming' ? 'Later on' : on === 'person' ? 'Behind the camera' : 'More'}>{#each pool.wides(30, 10) as title (title.id)}<Title title={pool.card(title)} />{/each}</Section>{/if}
        {/snippet}</Lazy>
      </Page>
    {/if}
  {/snippet}</Swap>
{/snippet}

{#snippet bar()}<Dock at="top" leave={room} shown={!(small && open)}>{#snippet start()}<Swap fit id={at && 'back'} what={at}>{#snippet children()}<Button bare icon="left" label="All rows" onclick={() => { location.hash = 'all'; }} />{/snippet}</Swap>{/snippet}</Dock>{/snippet}
{#snippet blur()}<Edge at="right" shade shown={open} />{/snippet}
{#snippet hub()}
  <Side label="Rows" {open} onclose={small ? () => (open = false) : undefined} page={beside}>
    <Stack>{#each Object.entries(parts) as [part, { name }] (part)}<Cells title={name}>{#each styles.filter((style) => style.part === part) as { id, n, name } (id)}<Cell label={name} value={String(n)} href="#{id}" />{/each}</Cells>{/each}</Stack>
  </Side>
{/snippet}
{#snippet pill()}
  <Pill label={open ? 'Close' : at ? 'Looks' : 'Browse'} upright={open} pressed={open} onclick={() => (open = !open)} bind:width={room}>
    <Swap fit id={String(open)} what={{ open, one: !!at }}>{#snippet children({ open, one })}{#if open}<Icon name="close" />{:else}<Stack across gap="nest"><Icon name={one ? 'sliders' : 'layers'} /><Text>{one ? 'Looks' : 'Browse'}</Text></Stack>{/if}{/snippet}</Swap>
  </Pill>
{/snippet}

<Frame {content} {bar} {blur} {hub} {pill} />
