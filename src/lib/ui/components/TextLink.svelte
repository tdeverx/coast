<script lang="ts">
  import Icon from './Icon.svelte';
  let {href,text,label,dialog=false,external=false,expanded,onclick}: {
    href?:string;text:string;label?:string;dialog?:boolean;external?:boolean;expanded?:boolean;onclick?:(event:MouseEvent)=>void
  }=$props();
</script>

{#snippet content()}<span>{text}</span><Icon name="right" size={12}/>{/snippet}
{#if href !== undefined}
  <a class="chevron-link" {href} {onclick} aria-label={label} target={external?'_blank':undefined} rel={external?'noreferrer':undefined}>{@render content()}</a>
{:else}
  <button type="button" class="chevron-link" {onclick} aria-label={label} aria-haspopup={dialog ? 'dialog' : undefined} aria-expanded={expanded}>{@render content()}</button>
{/if}

<style>
  a, button { display:inline-flex; align-items:center; max-width:100%; min-width:0; vertical-align:bottom; color:inherit; font-weight:var(--weight-semibold); }
  button { padding:0; border:0; background:transparent; }
  span { min-width:0; overflow:hidden; text-overflow:ellipsis; }
  :is(a,button) :global(svg) { flex-shrink:0; opacity:0.6; }
  :is(a,button):is(:hover,:focus-visible) :global(svg) { opacity:1; }
</style>
