<!-- An award as its own moment. No panel, no blur: the lights go down, and the picture you were just looking at
     becomes the medal. Put it away and it goes to you, up in the corner, where the sidebar keeps it. -->
<script lang="ts">
  import { tick } from 'svelte'; import Shell from '../parts/Shell.svelte'; import Me from '../parts/Me.svelte'; import Group from '../parts/Group.svelte'; import Asks from '../parts/Asks.svelte'; import PersonRow from '../parts/PersonRow.svelte'; import Badge from '../../charts/kit/Badge.svelte'; import Faces from '../../../system/Faces.svelte'; import Button from '../../../components/Button.svelte'; import { useHub } from '../system/hub.svelte'; import { reduced, useMoves } from '../../../system/feel'; import { trophies } from '../../shared/trophies'; import { people, wide } from '../../shared/data';
  const hub = useHub(), moves = useMoves(), t = trophies.find(x => x.id === 'shore')!, had = trophies.filter(x => x.at >= x.of);
  let stage = $state<'page' | 'falling' | 'held' | 'leaving'>('page'), mine = $state(false), seat = $state<HTMLElement>(), art = $state<HTMLImageElement>(), whole: HTMLElement, back: HTMLElement | null = null;
  const lit = $derived(stage === 'falling' || stage === 'held'), kept = $derived(mine ? [{ ...t, when: 'Tonight' }, ...had] : had);
  async function earn() {
    if (stage !== 'page') return; back = document.activeElement as HTMLElement; hub.right = false; stage = 'falling'; await tick();
    if (!reduced() && art && seat) { const s = seat.getBoundingClientRect(), k = s.width * .09, r = `${s.width * .26}px`;
      await art.animate([{ left: 0, top: 0, width: `${innerWidth}px`, height: `${innerHeight}px`, borderRadius: '0px' }, { left: `${s.left + k}px`, top: `${s.top + k}px`, width: `${s.width - 2 * k}px`, height: `${s.width - 2 * k}px`, borderRadius: r }], { duration: moves.duration * 1.5, easing: moves.curve, fill: 'both' }).finished.catch(() => {}); }
    stage = 'held'; await tick(); whole?.focus({ preventScroll: true });
  }
  async function keep() {
    if (stage !== 'held') return; const you = document.querySelector('button.me')?.getBoundingClientRect(), b = seat?.getBoundingClientRect(); stage = 'leaving'; mine = true;
    if (you && b && !reduced()) await seat!.animate([{ transform: 'none' }, { transform: `translate(${you.left + you.width / 2 - b.left - b.width / 2}px,${you.top + you.height / 2 - b.top - b.height / 2}px) scale(${you.width / b.width * .8})`, offset: .82 }, { transform: `translate(${you.left + you.width / 2 - b.left - b.width / 2}px,${you.top + you.height / 2 - b.top - b.height / 2}px) scale(0)` }], { duration: moves.duration * 1.2, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'both' }).finished.catch(() => {});
    stage = 'page'; back?.focus({ preventScroll: true });
  }
</script>
<svelte:window onkeydowncapture={e => { if (stage === 'held' && e.key === 'Escape') { e.stopPropagation(); keep(); } }} />
{#if stage === 'page' && !hub.right}<div class="cue" in:moves.arrive={{ i: 2 }}><Button actionSize="regular" contentSpec={{ text: mine ? 'Earn it again' : 'Finish the last episode', icon: 'check' }} onclick={earn} /></div>{/if}
{#if stage !== 'page'}
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <div class="moment" class:lit class:held={stage === 'held'} role="dialog" aria-modal="true" aria-label={`${t.name}, new award`} tabindex="-1" bind:this={whole} onpointerdown={e => e.stopPropagation()} onclick={e => { if (e.target === e.currentTarget) keep(); }}>
    <i class="dark"></i><i class="beam"></i>
    <div class="middle"><div class="seat" bind:this={seat}>{#if stage !== 'falling'}<Badge art={wide(t.art)} shape={t.shape} held turn label={`${t.name}. Press to turn it over`}>{#snippet back()}<strong>{t.name}</strong><span>Tonight</span><span>{hub.me.name}</span>{/snippet}</Badge>{/if}</div>
      {#if stage === 'held'}<div class="words"><h2 in:moves.arrive={{ i: 5 }}>{t.name}</h2><p in:moves.arrive={{ i: 7 }}>{t.how}</p><div class="also" in:moves.arrive={{ i: 9 }}><Faces list={t.friends.map(f => people[f])} size={28} /><span>{people[t.friends[0]].name} has it too</span></div><div class="ends" in:moves.arrive={{ i: 11 }}><Button actionSize="regular" contentSpec={{ text: 'Show friends', icon: 'share' }} /><Button actionSize="regular" contentSpec={{ text: 'Keep it' }} onclick={keep} /></div></div>{/if}</div>
    {#if stage === 'falling'}<img class="art" bind:this={art} src={wide(t.art)} alt="" />{/if}
  </div>
{/if}
<Shell label="You"><Me />
  <Group title="Awards" count={kept.length}><div class="shelf">{#each kept.slice(0, 5) as a (a.id)}<span animate:moves.flip><Badge art={wide(a.art)} shape={a.shape} label={a.name} /></span>{/each}</div></Group>
  {#if hub.asks.length || hub.answered}<Group i={1}><Asks /></Group>{/if}
  <Group title="Friends" count={hub.online.length || undefined} i={2}>{#each hub.friends.slice(0, 6) as person (person.id)}<PersonRow {person} />{/each}</Group>
</Shell>
<style>
  .cue { position: fixed; right: 48px; bottom: 258px; z-index: 6; } .moment { position: fixed; inset: 0; z-index: 60; outline: none; color: #fff; overflow: hidden; } .dark, .beam { position: absolute; inset: 0; pointer-events: none; opacity: 0; transition: opacity calc(var(--move-time) * 1.2) ease; } .dark { background: #04050a; } .lit .dark { opacity: 1; }
  /* One lamp above, and the light it leaves on the floor. */
  .beam { background: radial-gradient(42vmin 9vmin at 50% calc(50% + 8vmin), rgb(255 176 206 / .34), transparent), conic-gradient(from 160deg at 50% -14vmin, transparent, rgb(255 206 226 / .2) 20deg, transparent 40deg); mask-image: linear-gradient(#000, rgb(0 0 0 / .9) 45%, transparent 72%); } .held .beam { opacity: 1; }
  .middle { position: absolute; inset: 0; display: grid; grid-template-rows: 1fr 1fr; justify-items: center; pointer-events: none; } .seat { align-self: end; width: min(60vw, 42vh); aspect-ratio: 1; margin-bottom: -4vh; pointer-events: auto; } .art { position: absolute; object-fit: cover; max-width: none; }
  .words { display: grid; justify-items: center; align-content: start; padding-top: 9vh; text-align: center; } .words > :global(*) { pointer-events: auto; } h2 { font: 850 clamp(32px, 5vh, 48px)/1.1 var(--font-sans); letter-spacing: -.04em; } p { margin-top: 8px; font: 650 16px/24px var(--font-sans); color: var(--quiet-ink); } .also { display: flex; align-items: center; gap: 10px; margin-top: 20px; font: var(--title); } .ends { display: flex; gap: 8px; margin-top: 24px; }
  .shelf { display: grid; grid-template-columns: repeat(5, 1fr); gap: 12px; } .shelf span { display: block; }
  @media (max-width: 767px) { .cue { right: 16px; bottom: 24px; } } @media (prefers-reduced-motion: reduce) { .dark, .beam { transition: none; } }
</style>
