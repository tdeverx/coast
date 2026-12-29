<!-- Someone's profile and two sheets of stickers. Pull one off, slap it on. What is stuck stays, also after a reload. -->
<script lang="ts">
  import { Avatar, Button, Dock, Frame, Stack, Text } from '../../coastal';
  import { people } from '../hub/people';
  import back from '../collecting/art/ring-road-wide.webp?url';
  import { Stickers } from './scene.js';
  import { before, sheets, type Stuck } from './sheets';
  import { sound } from './sound.js';

  const me = people[1]!, key = 'coast-stickers-1';
  const kept = (): Stuck[] => { try { const all = JSON.parse(localStorage.getItem(key) ?? 'null'), ids = new Set(sheets.flat().map(({ id }) => id)); if (Array.isArray(all)) return all.filter((one) => ids.has(one?.id) && [one.x, one.y, one.turn].every(Number.isFinite)); } catch { /* none, then */ } return before; };
  const first = kept();
  let many = $state(first.length), hand = $state(false), loud = $state(true);
  const stickers = new Stickers({ sheets, stuck: first, told: (now) => { many = now.stuck.length; hand = now.hand; try { localStorage.setItem(key, JSON.stringify(now.stuck)); } catch { /* not kept, then */ } } });
  const hush = () => { loud = !loud; sound.on = loud; };
</script>

{#snippet content()}
  <div class="wall">
    <div class="moves">
      <img src={back} alt="" />
      <div class="hands" role="application" aria-label={`Your profile with ${many} stickers on it. Pull one off the sheet and drop it here`} {@attach (host: HTMLElement) => stickers.on(host)}></div>
    </div>
    <div class="who" class:hand><Stack gap="nest"><div class="face"><Avatar name={me.name} art={me.face} size="fill" /></div><Text as="h1" role="hero">{me.name}</Text><Text quiet>{many === 1 ? '1 sticker, there for good' : many ? `${many} stickers, there for good` : 'Nothing stuck here yet'}</Text></Stack></div>
  </div>
{/snippet}
{#snippet bar()}
  <Dock at="top">
    {#snippet start()}<Stack across><Button icon={loud ? 'volume' : 'muted'} bare label={loud ? 'Sound off' : 'Sound on'} onclick={hush} /><Button icon="refresh" label="Empty the wall" onclick={() => stickers.clear()} /></Stack>{/snippet}
  </Dock>
{/snippet}

<Frame {content} {bar} />

<style>
  .wall { position: relative; height: 100svh; overflow: hidden; isolation: isolate; user-select: none; -webkit-user-select: none; }
  .moves, .hands { position: absolute; inset: 0; }
  .hands { touch-action: none; pointer-events: auto; }
  img { position: absolute; inset: calc(-1 * var(--space-nest)); width: calc(100% + 2 * var(--space-nest)); height: calc(100% + 2 * var(--space-nest)); object-fit: cover; pointer-events: none; }
  .who { position: absolute; left: var(--space-edge); bottom: var(--space-edge); pointer-events: none; transition: opacity var(--motion); }
  /* A name has to be read on a wall full of stickers, so there is shade under it. */
  .who::before { content: ''; position: absolute; z-index: -1; inset: calc(-1 * var(--space-section)); inset-inline-end: calc(-2 * var(--space-section)); background: radial-gradient(closest-side at 40% 50%, var(--fill-shade) 60%, transparent); }
  .who.hand { opacity: var(--opacity-off); }
  .face { width: var(--size-dial); height: var(--size-dial); }
  @media (max-width: 760px) { .who { top: calc(var(--space-section) + var(--size-control)); bottom: auto; } }
</style>
