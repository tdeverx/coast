<!-- Ten ways for the hero to go on, on a working For You. Top left which one, top right how it is tried. `#4` in the address opens one, `#4-slow` in slow motion, and `glass`, `light` and `trailer` work the same way. -->
<script lang="ts">
  import { Button, Card, Cell, Dock, Frame, Page, Section, Stack, Text, blurs, scheme, screen, theme, type Featured } from '../../coastal';
  import { presets } from '../../src/next/settings/themes';
  import clip from '../hero/clip.webm';
  import { featured, film, heroOf, titles as all } from '../search/brain/library';
  import { takes } from './takes';
  import Turning from './Turning.svelte';

  const said = () => location.hash.slice(1).split('-'), asked = () => takes.find(({ no }) => String(no) === said()[0]) ?? takes[1]!;
  let take = $state.raw(asked()), slow = $state(said().includes('slow')), glass = $state(said().includes('glass')), light = $state(said().includes('light')), trailers = $state(said().includes('trailer')), shown = $state(0), room = $state(0), kept = $state<string[]>([]);
  blurs.none = true;
  const dress = () => { const one = presets[glass ? 1 : 0][light ? 'light' : 'dark']; scheme.now = light ? 'light' : 'dark'; Object.assign(theme, { primary: one.primary, secondary: one.secondary, controls: one.controls, does: one.does }); };
  dress();
  const heroes = (featured.length ? featured : all.filter(({ large }) => large).slice(0, 6)).map((one): Featured => ({ ...heroOf(one, { note: one.why }), trailer: { src: clip, part: film } }));
  const write = () => history.replaceState(null, '', `#${[take.no, slow && 'slow', trailers && 'trailer', glass && 'glass', light && 'light'].filter((one) => one !== false).join('-')}`);
  const go = (no: number) => { take = takes[(no + takes.length) % takes.length]!; scrollTo({ top: 0 }); write(); };
  const key = (event: KeyboardEvent) => { if (event.metaKey || event.ctrlKey || event.altKey) return; if (/^\d$/.test(event.key)) go(Number(event.key) || 10); };
  const some = all.filter((item) => item.here && item.wide), rows = [some.slice(0, 12), all.filter((item) => item.here && item.tall).slice(12, 28)];
</script>

<svelte:window onkeydown={key} onhashchange={() => { take = asked(); slow = said().includes('slow'); trailers = said().includes('trailer'); glass = said().includes('glass'); light = said().includes('light'); dress(); }} />
{#snippet more()}<Cell icon="play" label="Play" onclick={() => {}} /><Cell icon="plus" label="Add to a list" onclick={() => {}} /><Cell icon="share" label="Share" onclick={() => {}} />{/snippet}
{#snippet actions(it: Featured)}
  <Button material="clear" icon="info" label="Learn more" onclick={() => {}} />
  <Button bare material="none" icon="bookmark" label="Keep for later" pressed={kept.includes(it.id)} whenOn={{ label: 'Kept for later' }} onclick={() => { kept = kept.includes(it.id) ? kept.filter((id) => id !== it.id) : [...kept, it.id]; }} />
  <Button bare material="none" icon="more" label="More" menu={more} />
{/snippet}
{#snippet hero()}<Turning titles={heroes} {take} {slow} {trailers} bind:shown {actions} />{/snippet}
{#snippet content()}
  <Page {hero}>
    <Section title="Progress">{#each rows[0]! as item (item.id)}<Card shape="wide" art={item.wide ?? undefined} name={item.name} />{/each}</Section>
    <Section title="New to you">{#each rows[1]! as item (item.id)}<Card art={item.tall ?? undefined} name={item.name} />{/each}</Section>
  </Page>
{/snippet}
{#snippet list()}{#each takes as one (one.no)}<Cell number={one.no} label={one.name} pressed={one === take} onclick={() => go(one.no)} />{/each}{/snippet}
{#snippet about()}<div class="about"><Stack><Text role="title" as="h2">{take.no}. {take.name}</Text><Text as="p" role="read">{take.how}</Text><Text as="p" role="read"><b>Good for.</b> {take.suits}</Text><Text as="p" role="read"><b>But.</b> {take.but}</Text></Stack></div>{/snippet}
{#snippet tries()}
  <Cell icon="clock" label="Slow motion" keeps pressed={slow} onclick={() => { slow = !slow; write(); }} />
  <Cell icon="film" label="With trailers" keeps pressed={trailers} onclick={() => { trailers = !trailers; write(); }} />
  <Cell icon="layers" label="Glass" keeps pressed={glass} onclick={() => { glass = !glass; dress(); write(); }} />
  <Cell icon="eye" label="Light" keeps pressed={light} onclick={() => { light = !light; dress(); write(); }} />
{/snippet}
{#snippet start()}<Stack across gap="nest"><Button bare icon="left" label="One before" onclick={() => go(take.no - 1)} /><Button label={screen.phone ? String(take.no) : `${take.no}. ${take.name}`} menu={list} /><Button bare icon="right" label="Next one" onclick={() => go(take.no + 1)} /></Stack>{/snippet}
{#snippet end()}<Stack across gap="nest"><Button bare icon="info" label="About this one" menu={about} /><Button bare icon="settings" label="Try it with" menu={tries} /></Stack>{/snippet}
{#snippet bar()}<Dock at="top" {start} leave={room} />{/snippet}
{#snippet pill()}<Dock at="top" {end} bind:width={room} />{/snippet}
<Frame {content} {bar} {pill} />

<style>
  .about { padding: var(--space-gap); }
  b { font: var(--text-body); }
</style>
