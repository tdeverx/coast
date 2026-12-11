<script lang="ts">
  import { deserialize } from '$app/forms';
  import ProfileManager from '#lib/auth/ui/ProfileManager.svelte';
  import Button from '#lib/ui/components/Button.svelte';
  import AuthSurface from '#lib/auth/ui/AuthSurface.svelte';
  import './settings-surface.css';
  import { message } from '#lib/ui/client.js';
  import { primaryProfile, type HomeAccessScope, type HomeMemberProof, type Profile, type ProfileLibrary, type ProfileManagerActions } from '#lib/auth/home-profile.js';

  let { adminOwner,onclose,onprofiles }: { adminOwner?:string; onclose:()=>void; onprofiles?:(value:Profile[])=>void } = $props();
  let profiles=$state<Profile[]>([]);
  let libraries=$state<ProfileLibrary[]>([]);
  let libraryRecovery=$state<string>();
  let scope=$state<HomeAccessScope>();
  let loading=$state(true);
  let failure=$state('');
  function publish(next: Profile[]) {
    profiles=next;
    onprofiles?.(next);
  }
  async function send(fields: Record<string, string>) {
    const response = await fetch('/home-profiles?/command', {
      method:'POST', body:new URLSearchParams({...fields,...(adminOwner ? {adminOwner:adminOwner} : {})}), headers:{accept:'application/json','x-sveltekit-action':'true'},
    });
    const result = deserialize(await response.text());
    if (result.type !== 'success') {
      const message = result.type === 'failure' ? result.data?.error : undefined;
      throw new Error(typeof message === 'string' ? message : 'Could not update profiles. Try again.');
    }
    if (Array.isArray(result.data?.profiles)) publish(result.data.profiles as Profile[]);
    return result.data;
  }

  const actions: ProfileManagerActions = {
    async save(profile) {
      const result = await send({command:'save',profile:JSON.stringify({
        ...profile, id:profiles.some(existing => existing.id === profile.id) ? profile.id : undefined,
        artwork:profile.artwork?.image ?? null,
        libraries:profiles.find(existing => existing.id === profile.id)?.libraries.join(',') === profile.libraries.join(',')
          ? undefined : profile.libraries,
      })});
      return typeof result?.warning==='string' ? result.warning : undefined;
    },
    async verifyMember(username,password) {
      const result = await send({command:'verify',username,password});
      return result?.member as HomeMemberProof;
    },
    async linkMember(member,pin) { await send({command:'link',proof:member.proof,pin}); },
    async syncJellyfin(id) { await send({command:'syncJellyfin',id}); },
    async revokeSessions(id) { await send({command:'revokeSessions',id}); },
    async unlink(id) { await send({command:'unlink',id}); },
    async cancelPromotion(id) { await send({command:'cancelPromotion',id}); },
    async promote(profile) {
      return (await send({command:'promote',id:profile.id}))?.claim as string;
    },
  };

  async function load() {
    failure='';
    try {
      const result = await send({command:'libraries'});
      libraries = (result?.libraries ?? []) as ProfileLibrary[];
      libraryRecovery = typeof result?.libraryRecovery==='string' ? result.libraryRecovery : undefined;
      scope = result?.scope as HomeAccessScope;
    } catch (cause) {
      failure = message(cause);
    } finally {
      loading=false;
    }
  }
  $effect(() => { void load(); });
</script>

{#if loading || failure}
  <div class="settings-frame settings-sections">
    <header class="settings-chrome">
      <AuthSurface anchor><Button label="Close profiles" size="segment" icon="arrowLeft" onclick={onclose} /></AuthSurface>
      <h1 class="settings-page-title" tabindex="-1">Manage profiles</h1>
    </header>
    {#if failure}
      <p role="alert" class="settings-field-help">{failure}</p>
      <AuthSurface anchor><Button size="segment" onclick={() => { loading=true; void load(); }}>Retry</Button></AuthSurface>
    {:else}<p role="status" class="settings-field-help">Loading profiles…</p>{/if}
  </div>
{:else}
  <ProfileManager {profiles} {libraries} {libraryRecovery} {scope} ownerId={primaryProfile} {actions} admin={!!adminOwner} {onclose} />
{/if}
