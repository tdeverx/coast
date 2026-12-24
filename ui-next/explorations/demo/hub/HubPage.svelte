<!-- One page of the hub. Every short version carries the way to its full page in the same corner. -->
<script lang="ts">
  import Button from '../../../components/Button.svelte'; import Home from './Home.svelte'; import Body from './Body.svelte'; import Who from './Who.svelte'; import Scene from './Scene.svelte'; import Art from './Art.svelte'; import Rows from '../../sidebar/parts/Rows.svelte'; import { useCoast, type HubPage, type Page } from '../coast.svelte';
  let { page, phone }: { page: HubPage; phone: boolean } = $props(); const coast = useCoast(); let at = $state(0);
  const names: Partial<Record<HubPage['kind'], string>> = { activity: 'Activity', inbox: 'Activity', settings: 'Settings', week: 'Your week', requests: 'Requests', soon: 'Coming up' };
  const heading = $derived(page.kind === 'saved' || page.kind === 'extra' ? page.name : names[page.kind]);
  const out = $derived<{ text: string; page: Page } | undefined>(page.kind === 'friend' ? { text: 'Full profile', page: { kind: 'person', id: page.id } } : page.kind === 'title' ? { text: 'Full page', page: { kind: 'title', id: page.id } } : page.kind === 'party' ? { text: 'Full page', page: { kind: 'title', id: 'night-ferry' } } : page.kind === 'faces' || page.kind === 'profiles' ? { text: 'Your profile', page: { kind: 'person', id: coast.profile } } : page.kind === 'activity' || page.kind === 'inbox' ? { text: 'All activity', page: { kind: 'activity' } } : page.kind === 'settings' ? { text: 'All settings', page: { kind: 'settings' } } : page.kind === 'week' ? { text: 'Full stats', page: { kind: 'week' } } : page.kind === 'requests' ? { text: 'See all', page: { kind: 'requests' } } : page.kind === 'soon' ? { text: 'See all', page: { kind: 'soon' } } : page.kind === 'saved' ? { text: 'See all', page: { kind: 'saved', name: page.name } } : page.kind === 'extra' ? { text: 'Full page', page } : undefined);
  function leave(e: MouseEvent) { coast.full(out!.page, e); if (phone) coast.right = false; }
</script>
<div class="content" class:arty={!heading && page.kind !== 'home'}>
  {#if page.kind === 'home'}<Home />{:else}
    <div class="bar"><span data-back><Button actionSize="regular" iconShape="circle" contentSpec={{ icon: 'arrowLeft', label: 'Back' }} onclick={() => coast.side.back()} /></span>{#if heading}<h1>{heading}</h1>{/if}{#if out}<span class="out"><Button actionSize="regular" contentSpec={{ text: out.text, icon: 'arrow' }} onclick={leave} /></span>{/if}</div>
    {#if page.kind === 'faces' || page.kind === 'profiles'}<div class="scene"><Scene {at} /></div><div class="who"><Who bind:at size={104} ondone={() => coast.side.back()} /></div><Rows rows={[{ label: 'Manage profiles', icon: 'user', onclick: e => coast.full({ kind: 'settings' }, e) }, { label: 'Log out', icon: 'logout', onclick() {} }]} />
    {:else if page.kind === 'friend' || page.kind === 'title' || page.kind === 'party'}<Art {page} />
    {:else if page.kind === 'extra'}{@render coast.parts.page?.(page.id, false)}
    {:else}<Body {page} />{/if}{/if}
</div>
<style>
  .content { display: grid; gap: var(--group-gap); align-content: start; padding: 24px var(--hub-gutter) 104px; min-width: 0; } .content > :global(*) { min-width: 0; }
  .bar { position: sticky; top: 24px; z-index: 5; display: flex; align-items: center; gap: 12px; height: 40px; } h1 { font: var(--page-title); } .out { margin-left: auto; }
  .scene { position: absolute; inset: 0 0 auto; height: 420px; z-index: -1; overflow: hidden; mask-image: linear-gradient(to right, transparent, #000 38%), linear-gradient(#000 40%, transparent); mask-composite: intersect; filter: brightness(.72); } .who { padding-top: 40px; }
  @media (max-width: 767px) { .scene { mask-image: linear-gradient(#000 40%, transparent); } }
</style>
