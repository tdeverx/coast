<!-- The page of one title of every kind, with its numbered ideas for its stats under it. What kind is top left, the look top right, and the ideas are counted at the foot. -->
<script lang="ts">
  import { tick } from 'svelte';
  import { Button, Dock, Frame, Hero, Page, Segmented, Stack, blurs, scheme, screen, theme } from '../../coastal';
  import { presets } from '../../src/next/settings/themes';
  import { kinds } from './kinds';

  const words = () => location.hash.slice(1).split('-');
  const kindOf = (no: number) => kinds.find(({ ideas }) => ideas.some((one) => one.no === no));
  const asked = () => { const no = Number(words()[0]); return kindOf(no) ? no : 0; };
  let kind = $state((kindOf(asked()) ?? kinds[0]!).value), no = $state(asked()), glass = $state(words().includes('glass')), light = $state(words().includes('light')), room = $state(0);
  const at = $derived(kinds.findIndex(({ value }) => value === kind)), now = $derived(kinds[at]!);
  $effect.pre(() => { const { dark, light: day } = presets[glass ? 1 : 0], look = light ? day : dark; scheme.now = light ? 'light' : 'dark'; Object.assign(theme, { primary: look.primary, secondary: look.secondary, controls: look.controls, does: look.does }); });
  blurs.none = true;
  $effect(() => { history.replaceState(null, '', `#${[no || now.ideas[0]!.no, glass && 'glass', light && 'light'].filter(Boolean).join('-')}`); });
  const show = (to: number) => { no = to; document.getElementById(`idea-${to}`)?.scrollIntoView({ block: 'start', behavior: 'instant' }); };
  const go = async (to: string) => { kind = to; no = 0; await tick(); scrollTo(0, 0); };
  $effect(() => { if (asked() && no === asked()) void tick().then(() => { if (no !== now.ideas[0]!.no || words().length) show(no); }); });
  /** Which idea is in view. */
  const follow = () => { const all = [...document.querySelectorAll<HTMLElement>('[id^="idea-"]')], line = innerHeight * 0.4, one = all.findLast((node) => node.getBoundingClientRect().top < line); no = one ? Number(one.id.slice(5)) : 0; };
</script>

<svelte:window onscroll={follow} onhashchange={async () => { const to = asked(); if (!to) return; kind = kindOf(to)!.value; await tick(); show(to); }} />
{#snippet top()}<Hero titles={[now.head]}>{#snippet actions()}<Button icon={now.icon} label={now.does} onclick={() => {}} />{/snippet}</Hero>{/snippet}
{#snippet content()}{#key kind}<Page hero={top}>{#each now.ideas as { no, idea: Idea } (no)}<Idea />{/each}</Page>{/key}{/snippet}
{#snippet start()}<Segmented label="Which kind" bare={screen.phone} options={kinds.map(({ value, label, icon }) => ({ value, label, icon: screen.phone ? icon : undefined }))} value={kind} onchange={go} />{/snippet}
{#snippet end()}<Stack across gap="nest">{#if !screen.phone}<Button icon="layers" label={glass ? 'Glass' : 'Plain'} onclick={() => { glass = !glass; }} />{/if}<Button bare icon={light ? 'smile' : 'moon'} label={light ? 'Light' : 'Dark'} onclick={() => { light = !light; }} /></Stack>{/snippet}
{#snippet bar()}<Dock at="top" {start} leave={room} /><Dock at="bottom"><div class="foot"><Segmented label="Which idea" options={now.ideas.map(({ no }) => ({ value: String(no), label: String(no) }))} value={String(no || now.ideas[0]!.no)} onchange={(to) => show(Number(to))} /></div></Dock>{/snippet}
{#snippet pill()}<Dock at="top" {end} bind:width={room} />{/snippet}
<Frame {content} {bar} {pill} />

<style>
  /* All ten numbers together are wider than a phone, and must not make the strip as wide as they are. */
  .foot { contain: inline-size; }
</style>
