<!-- Awards, ten ways without 3D. All ten side by side, then each one large, small and earned. The sidebar shows the look you are at where awards would really stand. -->
<script lang="ts">
  import { Avatar, Badge, Button, Cell, Cells, Dock, Edge, Frame, Heads, Icon, Page, Pill, Side, Stack, Swap, Text, screen } from '../../coastal';
  import { friends, signs } from '../friends/who';
  import { awards, type Award } from './award';
  import One from './One.svelte';
  import { takes, type Take } from './takes';
  let open = $state(innerWidth > 1100), room = $state(0), at = $state(takes[0]!), picked = $state<Record<string, number>>({}), again = $state<Record<string, number>>({});
  let moment = $state.raw<{ take: Take; a: Award; plays: number }>(), said = $state(false), leaves = $state(false), flies = $state<HTMLElement>();
  const small = $derived(screen.narrow), of = (take: Take) => awards[picked[take.id] ?? first(take)]!, first = (take: Take) => (take.n === 1 ? 2 : (take.n - 1) % awards.length);
  /** The look nearest the middle of the screen is the one in the sidebar. */
  const look = () => { let best = Infinity; for (const take of takes) { const box = document.getElementById(take.id)?.getBoundingClientRect(); if (!box) continue; const far = Math.abs(box.top + box.height / 2 - innerHeight / 2); if (far < best) { best = far; at = take; } } };
  $effect(() => { look(); addEventListener('scroll', look, { passive: true }); return () => removeEventListener('scroll', look); });
  /** Where each stands in the sidebar, seen before it steps aside. */
  let slots: Record<string, DOMRect> = {};
  const earn = (take: Take, a = of(take)) => { slots = open ? Object.fromEntries([...document.querySelectorAll<HTMLElement>('[data-slot]')].map((one) => [one.dataset.slot!, one.getBoundingClientRect()])) : {}; at = take; said = false; leaves = false; moment = { take, a, plays: 1 }; };
  const goTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  /** It goes to its place in the sidebar, if that is open. */
  async function keep() {
    if (!moment || leaves) return;
    leaves = true; said = false;
    const slot = slots[moment.a.id], from = flies?.getBoundingClientRect();
    if (flies && from) await flies.animate(slot ? [{ transform: 'none' }, { transform: `translate(${slot.left + slot.width / 2 - from.left - from.width / 2}px, ${slot.top + slot.height / 2 - from.top - from.height / 2}px) scale(${slot.width / from.width})` }] : [{ opacity: 1 }, { opacity: 0 }], { duration: 620, easing: 'cubic-bezier(.3, 1.2, .4, 1)', fill: 'forwards' }).finished.catch(() => {});
    moment = undefined; leaves = false;
  }
</script>

<svelte:window onkeydown={(event) => { if (event.key === 'Escape' && moment) void keep(); }} />

<!-- What a sticker is cut out with: everything in it, and an edge of white round that. -->
<svg class="defs" aria-hidden="true">
  {#each [['', 9, 3], ['-small', 1.6, 0.7]] as [name, wide, soft] (name)}
    <filter id="award-die{name}" x="-15%" y="-15%" width="130%" height="130%" color-interpolation-filters="sRGB"><feMorphology in="SourceAlpha" operator="dilate" radius={wide} /><feGaussianBlur stdDeviation={soft} /><feComponentTransfer result="shape"><feFuncA type="linear" slope="9" intercept="-3.500" /></feComponentTransfer><feFlood flood-color="#fbfcff" /><feComposite in2="shape" operator="in" result="edge" /><feMerge><feMergeNode in="edge" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
    <filter id="award-back{name}" x="-15%" y="-15%" width="130%" height="130%" color-interpolation-filters="sRGB"><feMorphology in="SourceAlpha" operator="dilate" radius={wide} /><feGaussianBlur stdDeviation={soft} /><feComponentTransfer result="shape"><feFuncA type="linear" slope="9" intercept="-3.500" /></feComponentTransfer><feFlood flood-color="#c9cfdb" /><feComposite in2="shape" operator="in" /></filter>
  {/each}
</svg>

{#snippet content()}
  <Page aside={open}>
    <div class="part"><Stack gap="gap"><Text role="title" as="h1">Ten looks for awards, no 3D</Text><div class="all">{#each takes as take (take.id)}<div class="first"><One a={awards[first(take)]!} draws={take.draws} label="Go to {take.n}, {take.name}" onclick={() => goTo(take.id)} /><div class="name"><Badge count={take.n} /><Text>{take.name}</Text></div></div>{/each}</div></Stack></div>
    {#each takes as take (take.id)}{@const a = of(take)}
      <section class="part look" id={take.id}>
        <div class="large"><One {a} draws={take.draws} lasts={take.lasts} plays={again[take.id] ?? 0} /></div>
        <div class="beside">
          <div class="head"><Badge count={take.n} /><Text role="long" as="h2">{take.name}</Text></div>
          <Text role="read">{take.says}</Text>
          <div class="six">{#each awards as one, i (one.id)}<div class="mid" class:off={one !== a}><One a={one} draws={take.draws} label="Show {one.name} large" onclick={() => { picked[take.id] = i; }} /><Text role="small" lines={1}>{one.name}</Text></div>{/each}</div>
          <div class="does"><Button icon="trophy" label="Earn it" onclick={() => earn(take)} /></div>
        </div>
      </section>
    {/each}
  </Page>
{/snippet}
{#snippet bar()}<Dock at="top" leave={room} shown={!(small && open)} />{/snippet}
{#snippet blur()}<Edge at="right" shade shown={open && !moment} />{/snippet}
{#snippet hub()}
  <Side label="You" open={open && (!moment || leaves)} onclose={small ? () => (open = false) : undefined}><Stack>
    <Swap id={at.id} what={at}>{#snippet children(at)}<Stack gap="nest"><div data-beside data-ends="all"><Text as="h3">Awards</Text></div><div class="row">{#each awards as a (a.id)}<div data-slot={a.id}><One {a} draws={at.draws} onclick={() => earn(at, a)} /></div>{/each}</div></Stack>{/snippet}</Swap>
    <Cells title="Friends">{#each friends.filter(({ doing }) => doing).slice(0, 4) as { id, name, art, doing } (id)}<Cell label={name} art={art} line={doing!.name} />{/each}</Cells>
    <Cells title="Looks">{#each takes as take (take.id)}<Cell label={take.name} value={String(take.n)} pressed={at.id === take.id} onclick={() => goTo(take.id)} />{/each}</Cells>
  </Stack></Side>
{/snippet}
{#snippet pill()}{#if !moment}<Pill label={open ? 'Close' : 'Awards'} upright={open} pressed={open} onclick={() => (open = !open)} bind:width={room}><Swap fit id={String(open)} what={open}>{#snippet children(open)}{#if open}<Icon name="close" />{:else}<Text>Awards</Text>{/if}{/snippet}</Swap></Pill>{/if}{/snippet}
{#snippet stage()}<div class="dark" class:gone={leaves} data-lg-ignore></div>{/snippet}
{#snippet dialog()}{#if moment}{@const { take, a, plays } = moment}
  <div class="moment"><div class="earned" bind:this={flies}><One {a} draws={take.draws} lasts={take.lasts} {plays} ondone={() => (said = true)} /></div>
    <div class="said" class:there={said} inert={!said}><Text role="long" as="h2">{a.name}</Text><Text>{a.line}</Text>
      <div class="buttons"><Button icon="check" label="Keep it" onclick={() => void keep()} /><Button material="none" label="Again" onclick={() => { said = false; moment = { take, a, plays: plays + 1 }; }} /></div></div>
  </div>{/if}{/snippet}

<Frame {content} {bar} {blur} {hub} {pill} {...moment ? { stage, dialog } : {}} />

<style>
  .defs { position: absolute; width: 0; height: 0; }
  .part { padding-inline: var(--space-edge); }
  .all { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: var(--space-edge) var(--space-edge); }
  @media (min-width: 1000px) { .all { grid-template-columns: repeat(5, minmax(0, 1fr)); } }
  .first { display: grid; gap: var(--space-gap); }
  .name, .head { display: flex; align-items: center; gap: var(--space-nest); }
  .name { justify-content: center; }
  .look { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr)); gap: var(--space-section); align-items: center; min-height: 82svh; }
  .large { width: min(100%, 440px); justify-self: center; }
  .beside { display: grid; gap: var(--space-gap); }
  .six { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-edge); padding-block: var(--space-nest); }
  .mid { display: grid; gap: var(--space-nest); text-align: center; }
  .does { display: flex; }
  .row { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: var(--space-nest); }
  .dark { position: absolute; inset: 0; background: var(--canvas); pointer-events: auto; animation: come 0.5s both; transition: opacity 0.5s; }
  .gone { opacity: 0; }
  .moment { position: absolute; inset: 0; display: grid; align-content: center; justify-items: center; gap: var(--space-section); pointer-events: auto; }
  .earned { width: min(58svh, 80vw, 520px); }
  .said { display: grid; justify-items: center; gap: var(--space-nest); text-align: center; opacity: 0; translate: 0 12px; transition: opacity 0.4s, translate 0.4s; }
  .there { opacity: 1; translate: 0 0; }
  .buttons { display: flex; gap: var(--space-nest); padding-top: var(--space-gap); }
  @keyframes come { from { opacity: 0; } }
</style>
