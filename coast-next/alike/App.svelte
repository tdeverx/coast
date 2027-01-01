<!-- Comparing taste with a friend: one page joined from seven takes, Friends with rows of the seventh, and the seven by number. Top left is which one, top right who with and what the take is for, and what a take can be set to stands at its foot. `#3-Joss` opens the third with Joss. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Button, Cell, Dock, Frame, Segmented, Stack, Swap, Text, blurs, scheme, screen, theme } from '../../coastal';
  import { presets } from '../../src/next/settings/themes';
  import All from './All.svelte';
  import { app, friends } from './app.svelte';
  import Ask from './Ask.svelte';
  import { provideFoot } from './foot.svelte';
  import Friends from './Friends.svelte';
  import Guess from './Guess.svelte';
  import Joined from './Joined.svelte';
  import Line from './Line.svelte';
  import { takes } from './takes';
  import { pairs } from './taste.svelte';
  import Tonight from './Tonight.svelte';
  import First from './new/First.svelte';
  import Pull from './new/Pull.svelte';
  import Sides from './new/Sides.svelte';
  import Way from './Way.svelte';

  const pages = { joined: Joined, 1: Sides, 2: Line, 3: Tonight, 4: Guess, 5: Pull, 6: First, 7: Ask } as Record<string, typeof Sides>;
  const { dark } = presets[location.hash.includes('glass') ? 1 : 0]!; scheme.now = 'dark'; Object.assign(theme, { primary: dark.primary, secondary: dark.secondary, controls: dark.controls, does: dark.does }); blurs.none = true;
  const plain = location.hash.includes('plain');
  let foot = $state.raw<Snippet>(), room = $state(0);
  provideFoot({ set: (draws) => { foot = draws; } });
  const step = (by: number) => { const order = ['joined', 'friends', 'all', ...takes.map(({ no }) => String(no))]; app.go(order[(Math.max(0, order.indexOf(app.page)) + by + order.length) % order.length]!); };
  const press = (event: KeyboardEvent) => { if (event.metaKey || event.ctrlKey || event.altKey || (event.target as Element).closest('input, [role=slider], [role=menu]')) return; if (event.key === '0') app.go('all'); else if (takes.some(({ no }) => String(no) === event.key)) app.go(event.key); else if (event.target !== document.body) return; else if (event.key === 'ArrowLeft') step(-1); else if (event.key === 'ArrowRight') step(1); };
</script>

<svelte:window onkeydown={press} onhashchange={app.hear} />
{#snippet content()}<Swap id={`${app.page} ${app.friend}`} what={{ page: app.page, pair: app.pair }}>{#snippet children({ page, pair })}{@const Take = pages[page]}{#if Take}<Take {pair} />{:else if page === 'profile'}<Way {pair} />{:else if page === 'friends'}<Friends />{:else}<All />{/if}{/snippet}</Swap>{/snippet}
{#snippet start()}{#if !plain}<Segmented label="Which take" options={[{ value: 'joined', label: screen.phone ? 'You two' : `You and ${app.friend}` }, { value: 'friends', label: 'Friends' }, { value: 'all', label: 'The seven' }]} value={app.take ? 'all' : app.page === 'profile' ? 'joined' : app.page} onchange={app.go} />{/if}{/snippet}
{#snippet who()}{#each friends as name (name)}{@const { alike, both } = pairs[name]}<Cell art={pairs[name].face.art} label={name} line={alike === undefined ? `Only ${both.length} in common` : `${alike}% alike`} pressed={name === app.friend} onclick={() => app.with(name)} />{/each}{/snippet}
{#snippet about()}{#if app.take}<div class="about"><Stack><Text role="title" as="h2">{app.take.no}. {app.take.name}</Text><Text as="p" role="read"><b>It answers.</b> {app.take.asks}</Text><Text as="p" role="read"><b>Good for.</b> {app.take.suits}</Text><Text as="p" role="read"><b>The catch.</b> {app.take.costs}</Text><Text as="p" role="read"><b>The numbers.</b> {app.take.needs}</Text></Stack></div>{/if}{/snippet}
{#snippet end()}{#if !plain && app.page !== 'all'}<Stack across gap="nest">{#if app.take}<Button icon="info" label={app.take.name} bare={screen.phone} menu={about} />{/if}{#if app.page !== '7' && app.page !== 'friends'}<Button icon="friends" label={app.friend} bare={screen.phone} menu={who} />{/if}</Stack>{/if}{/snippet}
{#snippet bar()}<Dock at="top" {start} leave={room} />{#if foot}<Dock at="bottom" wide><div class="foot"><Stack across gap="nest" center>{@render foot()}</Stack></div></Dock>{/if}{/snippet}
{#snippet pill()}<Dock at="top" {end} bind:width={room} />{/snippet}
<Frame {content} {bar} {pill} />

<style>
  .about { padding: var(--space-gap); }
  b { font: var(--text-body); }
  .foot { width: var(--width-page); }
</style>
