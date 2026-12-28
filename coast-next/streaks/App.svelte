<!-- Streaks: all ten takes on one grid, then each of them at every size. The sidebar says which streak they show. -->
<script lang="ts">
  import { Badge, Cell, Cells, Dock, Edge, Frame, Icon, Lazy, Page, Pill, Side, Stack, Swap, Text, screen } from '../../coastal';
  import Board from './Board.svelte';
  import { streaks, type Size } from './streak';
  import { takes, together, type One } from './takes';
  import Widget from './Widget.svelte';
  let open = $state(false), room = $state(0), which = $state(new URLSearchParams(location.search).get('streak') ?? 'nights');
  const streak = $derived(streaks.find(({ id }) => id === which)!), small = $derived(screen.narrow);
  const sizes: Size[] = ['small', 'wide', 'tall', 'big'];
  const items = [{ id: 'together' }, ...takes.map((take) => ({ id: take.id, take }))] as { id: string; take?: One }[];
</script>

{#snippet draw(take: One)}<Swap id={streak.id} what={streak}>{#snippet children(streak)}<div class="fill"><Widget label="{streak.times.length} {streak.name}" many={streak.times.length}>{#snippet children(given)}<take.draws {streak} {...given} />{/snippet}</Widget></div>{/snippet}</Swap>{/snippet}

{#snippet content()}
  <Page aside={open}>
    <Lazy label="Streaks" gap="section" {items} key={({ id }) => id} kind={({ id }) => id}>{#snippet children({ take })}
      {#if take}<div class="part" id={take.id}><Stack gap="gap"><div class="name"><Badge count={take.n} /><Text role="title">{take.name}</Text><Text quiet>{take.says}</Text></div><Board items={sizes} key={(size) => size} size={(size) => size}>{#snippet item()}{@render draw(take)}{/snippet}</Board></Stack></div>
      {:else}<div class="part"><Board items={together} key={({ id }) => id} size={({ size }) => size}>{#snippet item(take)}{@render draw(take)}<span class="mark"><Badge count={take.n} /></span>{/snippet}</Board></div>{/if}
    {/snippet}</Lazy>
  </Page>
{/snippet}
{#snippet bar()}<Dock at="top" leave={room} shown={!(small && open)} />{/snippet}
{#snippet blur()}<Edge at="right" shade shown={open} />{/snippet}
{#snippet hub()}
  <Side label="Streaks" {open} onclose={small ? () => (open = false) : undefined}><Stack>
    <Cells title="Streak">{#each streaks as { id, name, times } (id)}<Cell label={name} value={String(times.length)} pressed={which === id} onclick={() => (which = id)} />{/each}</Cells>
    <Cells title="Takes">{#each takes as { n, id, name } (id)}<Cell label={name} value={String(n)} href="#{id}" />{/each}</Cells>
  </Stack></Side>
{/snippet}
{#snippet pill()}<Pill label={open ? 'Close' : 'Streaks'} upright={open} pressed={open} onclick={() => (open = !open)} bind:width={room}><Swap fit id={String(open)} what={open}>{#snippet children(open)}{#if open}<Icon name="close" />{:else}<Stack across gap="nest"><Icon name="sliders" /><Text>{streak.name}</Text></Stack>{/if}{/snippet}</Swap></Pill>{/snippet}

<Frame {content} {bar} {blur} {hub} {pill} />

<style>
  .fill { position: absolute; inset: 0; }
  .part { padding-inline: var(--space-edge); }
  .name { display: flex; align-items: center; gap: var(--space-nest); }
  /* Only here, so a take can be called by its number. */
  .mark { position: absolute; top: var(--space-nest); right: var(--space-nest); border-radius: var(--radius-round); background: var(--canvas); pointer-events: none; }
</style>
