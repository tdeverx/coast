<!-- No cards, no counts. Coast just tells you, and the words are the buttons. -->
<script lang="ts">
  import Shell from '../parts/Shell.svelte'; import WithNav from '../parts/WithNav.svelte'; import Face from '../../../system/Face.svelte'; import Button from '../../../components/Button.svelte'; import { flip } from 'svelte/animate';
  import { useHub, clock, type Nav, type Page } from '../system/hub.svelte'; import { useMoves } from '../../../system/feel'; import { people, titles, wide } from '../../shared/data';
  const hub = useHub(), moves = useMoves(); let gone = $state<string[]>([]);
  const lines = $derived((hub.busy ? ['party', 'mira', 'ready', 'bea', 'rowan', 'week', 'soon'] : ['alone', 'week', 'soon']).filter(l => !gone.includes(l)));
</script>
{#snippet word(nav: Nav, text: string, page: Page, art?: string, who?: string)}<button class="word" type="button" data-art-host onclick={e => nav.go(page, e)}>{#if who}<Face person={people[who]} size={26} dot={false} />{:else if art}<img data-art src={wide(art)} alt="" />{/if}{text}</button>{/snippet}
<Shell label="Tonight" tint={.94}><WithNav>{#snippet children(nav)}
  <header><button class="me" type="button" aria-label="Switch profile" onclick={e => nav.go({ kind: 'profiles' }, e)}><Face person={{ ...hub.me, status: hub.status }} size={40} /></button><Button actionSize="regular" iconShape="circle" contentSpec={{ icon: 'settings', label: 'Settings' }} onclick={e => nav.go({ kind: 'settings' }, e)} /><Button actionSize="regular" iconShape="circle" contentSpec={{ icon: 'close', label: 'Close' }} onclick={() => hub.right = false} /></header>
  <h1 in:moves.arrive|global>Evening,<br />{hub.me.name}.</h1>
  <div class="says">{#each lines as l, i (l)}<div class="say" animate:flip={moves.flip} in:moves.arrive|global={{ i: i + 1 }} out:moves.fold><p>
    {#if l === 'party'}{@render word(nav, 'Joss', { kind: 'friend', id: 'joss' }, undefined, 'joss')} saved you a seat for {@render word(nav, 'Night Ferry', { kind: 'party' }, 'night-ferry')} {#if hub.joined}and you’re in.{:else}for another <b class="nums">{clock(hub.asks.find(a => a.id === 'ferry')?.seconds ?? 0)}</b>.{/if}
    {:else if l === 'mira'}{@render word(nav, 'Mira', { kind: 'friend', id: 'mira' }, undefined, 'mira')} is one episode behind you on {@render word(nav, 'Saltglass', { kind: 'title', id: 'saltglass' }, 'saltglass')}.
    {:else if l === 'ready'}{@render word(nav, 'Winterkeep', { kind: 'title', id: 'winterkeep' }, 'winterkeep')} is ready.
    {:else if l === 'bea'}{@render word(nav, 'Bea', { kind: 'inbox' }, undefined, 'bea')} wants to be friends.
    {:else if l === 'rowan'}{@render word(nav, 'Rowan', { kind: 'inbox' }, undefined, 'rowan')} asked for {@render word(nav, 'The Amber Route', { kind: 'title', id: 'amber-route' }, 'amber-route')}.
    {:else if l === 'week'}You’ve had {@render word(nav, '15 hours', { kind: 'week' }, 'emberline')} this week.
    {:else if l === 'soon'}{@render word(nav, 'Kestrel Station', { kind: 'soon' }, 'kestrel-station')} is on at 9.
    {:else}Nobody’s around, and nothing needs you.{/if}</p>
    {#if l === 'party' && !hub.joined}<div class="do"><Button actionSize="small" contentSpec={{ text: 'Join', icon: 'party' }} onclick={() => hub.joined = true} /><Button actionSize="small" contentSpec={{ text: 'Not tonight' }} onclick={() => gone.push(l)} /></div>{:else if l === 'bea' || l === 'rowan'}<div class="do"><Button actionSize="small" contentSpec={{ text: 'Yes' }} onclick={() => gone.push(l)} /><Button actionSize="small" contentSpec={{ text: 'No' }} onclick={() => gone.push(l)} /></div>{/if}
  </div>{/each}</div>
{/snippet}</WithNav></Shell>
<style>
  header { display: flex; gap: 8px; align-items: center; } .me { margin-right: auto; padding: 0; border: 0; background: none; border-radius: 50%; cursor: pointer; } h1 { font: 850 34px/36px var(--font-sans); letter-spacing: -.035em; margin-top: 16px; }
  .says { display: grid; gap: 22px; } p { font: 650 20px/32px var(--font-sans); letter-spacing: -.015em; color: rgb(255 255 255 / .62); text-wrap: pretty; } b { color: var(--invite-gold); font-weight: 800; } .do { display: flex; gap: 8px; margin-top: 10px; }
  .word { display: inline-flex; align-items: center; gap: 7px; vertical-align: -5px; height: 28px; padding: 0; margin-inline: 1px; border: 0; background: none; color: #fff; font: 800 20px/28px var(--font-sans); letter-spacing: -.02em; cursor: pointer; border-radius: 9px; transition: scale var(--move); } .word:hover { scale: 1.04; } .word img { width: 42px; height: 26px; object-fit: cover; border-radius: 8px; }
</style>
