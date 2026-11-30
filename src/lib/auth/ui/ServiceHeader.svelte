<script lang="ts">
  import type { Snippet } from 'svelte';
  import AuthSurface from './AuthSurface.svelte';
  import Icon from '#lib/ui/components/Icon.svelte';
  const names = { jellyfin: 'Jellyfin', trakt: 'Trakt', seerr: 'Seerr', steam: 'Steam' } as const;
  let {provider,note,expanded,controls,username='',onactivate,trailing,activateLabel,activationUrl,id,href}:{
    provider:keyof typeof names; note:string; expanded?:boolean; controls?:string; username?:string;
    onactivate?:()=>void; trailing?:Snippet; activateLabel?:string; activationUrl?:string; id?:string; href?:string;
  }=$props();
  const name=$derived(names[provider]);
</script>
{#snippet content()}
  <Icon name={provider} size={16}/>
  <span class="row-label" class:approval-status={!!trailing} role={trailing?'status':undefined}>{#if activationUrl}<a href={activationUrl} target="_blank" rel="noreferrer" title="Open Trakt’s activation page">{activateLabel}</a>{:else}{activateLabel ?? name}{/if}</span>
  {#if !trailing}
    <span class="menu-row-note" title={username ? `Connected as ${username}` : undefined}>{note}{#if username}<span class="sr-only"> as {username}</span>{/if}</span>
    {#if onactivate || href}<span class="chevron" class:expanded class:muted={expanded===undefined && !href}><Icon name="right" size={16}/></span>{/if}
  {/if}
{/snippet}
<div class="service-header" data-provider={provider}><AuthSurface>
  <div class="service-content" class:pairing={!!trailing}>
    <h2 {id}>
      {#if href}
        <a class="menu-row" {href}>{@render content()}</a>
      {:else if onactivate}
        <button class="menu-row" type="button" aria-controls={controls} aria-expanded={expanded} onclick={onactivate}>{@render content()}</button>
      {:else}<span class="menu-row summary">{@render content()}</span>{/if}
    </h2>
    {@render trailing?.()}
  </div>
</AuthSurface></div>
<style>
  h2 { margin:0; }
  .service-header { --tint:var(--trakt-purple); --end:var(--trakt-purple); --strength:36%; }
  .service-header[data-provider='jellyfin'] { --tint:var(--jellyfin-purple); --end:var(--jellyfin-blue); }
  .service-header[data-provider='seerr'] { --tint:var(--seerr-purple); --end:var(--seerr-blue); }
  .service-header[data-provider='steam'] { --tint:var(--steam-navy); --end:var(--steam-blue); }
  .service-header:has(:is(a, button).menu-row:is(:hover,:focus-visible)) { --strength:53%; }
  .service-content::before {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: var(--menu-radius);
    z-index: -1;
    pointer-events: none;
    --tint-start: color-mix(in srgb, var(--tint) var(--strength), transparent);
    --tint-end: color-mix(in srgb, var(--end) var(--strength), transparent);
    background-image: linear-gradient(115deg, var(--tint-start),
      color-mix(in srgb, var(--tint-start) 84%, var(--tint-end)) 25%,
      color-mix(in srgb, var(--tint-start), var(--tint-end)) 50%,
      color-mix(in srgb, var(--tint-start) 16%, var(--tint-end)) 75%, var(--tint-end));
  }
  @media (prefers-reduced-transparency:reduce), (forced-colors:active) { .service-content::before {display:none;} }
  .pairing { display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:var(--menu-inset); }
  .row-label { flex:1;min-width:0; }
  .approval-status a { color:inherit; text-decoration:inherit; }
  .chevron { display:inline-flex;transition:transform var(--motion) var(--ease); }
  .expanded { transform:rotate(90deg); }
  .muted { opacity:var(--control-disabled-opacity); }
  .summary:hover { background:transparent;color:var(--menu-row-ink); }
  @media(prefers-reduced-motion:reduce){.chevron{transition:none;}}
</style>
