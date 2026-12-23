<script lang="ts">
  import Label from './Label.svelte';
  import Avatar from '#lib/ui/components/Avatar.svelte';
  import type { ActivityStatus } from '#lib/social/status.js';
  import type { Snippet } from 'svelte';

  let { name, avatar, status, detail, href, activity=false, showAvatar=true, nonApproved=false, trailing }:{
    name:string; avatar?:string|null; status?:ActivityStatus; detail?:string; href?:string|null;
    activity?:boolean; showAvatar?:boolean; nonApproved?:boolean; trailing?:Snippet;
  }=$props();
</script>

{#snippet portrait()}
  <Avatar {name} src={avatar} {status} size={activity?20:28}/>
{/snippet}

{#if activity}
  <div class="activity-header" data-identity="activity">
    {#if showAvatar && href}
      <a class="actor" {href} aria-label={name} title={nonApproved?name+' · Non-approved':name}
        data-design-status={nonApproved?'non-approved':undefined}>{@render portrait()}</a>
    {:else if showAvatar}
      {@render portrait()}
    {:else}
      <span class="actor-space" aria-hidden="true"></span>
    {/if}
    <span class="username">{#if href}<Label text={name} {href}/>{:else}<Label text={name}/>{/if}</span>
    {#if trailing}<span class="small quiet time">{@render trailing()}</span>{/if}
  </div>
{:else}
  {@render portrait()}
  <span class="menu-action-label menu-row-copy" data-identity="account">
    <Label text={name}/>{#if detail}<small>{detail}</small>{/if}
  </span>
{/if}

<style>
  .activity-header{display:flex;align-items:center;gap:var(--space-action);min-height:var(--space-dialog)}
  .actor,.actor-space,.time{flex:none}
  .actor-space{width:var(--space-section)}
  .username{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .time{margin-inline-start:auto}
</style>
