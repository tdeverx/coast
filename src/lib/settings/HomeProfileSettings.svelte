<script lang="ts">
  import { deserialize } from '$app/forms';
  import ProfileManager from '#lib/auth/ui/ProfileManager.svelte';
  import Button from '#lib/ui/components/Button.svelte';
  import AuthSurface from '#lib/auth/ui/AuthSurface.svelte';
  import './settings-surface.css';
  import { api, message, refreshRouteDependencies } from '#lib/ui/client.js';
  import { primaryProfile, type HomeAccessScope, type HomeMemberProof, type OwnProfile, type Profile, type ProfileLibrary, type ProfileManagerActions } from '#lib/auth/home-profile.js';

  let { adminOwner,ownOnly=false,onclose,onprofiles }: { adminOwner?:string; ownOnly?:boolean; onclose:()=>void; onprofiles?:(value:Profile[])=>void } = $props();
  let profiles=$state<Profile[]>([]);
  let libraries=$state<ProfileLibrary[]>([]);
  let libraryRecovery=$state<string>();
  let scope=$state<HomeAccessScope>();
  let own=$state<OwnProfile[]>([]);
  let skipPicker=$state(true);
  let imageChoices=$state<{id:string;provider:string;name:string}[]>([]);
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
    if (Array.isArray(result.data?.own)) own=result.data.own as OwnProfile[];
    if (typeof result.data?.skipPicker==='boolean') skipPicker=result.data.skipPicker;
    if (Array.isArray(result.data?.profiles)) publish(result.data.profiles as Profile[]);
    return result.data;
  }

  /** Leave an unchanged image out, so an older one is never sent back as a new choice. */
  const changedImage = (next?: string, saved?: string) => next === saved ? undefined : next ?? null;

  const actions: ProfileManagerActions = {
    async save(profile) {
      const result = await send({command:'save',profile:JSON.stringify({
        ...profile, id:profiles.some(existing => existing.id === profile.id) ? profile.id : undefined,
        artwork:changedImage(profile.artwork?.image,profiles.find(existing => existing.id === profile.id)?.artwork?.image),
        libraries:profiles.find(existing => existing.id === profile.id)?.libraries.join(',') === profile.libraries.join(',')
          ? undefined : profile.libraries,
      })});
      if (profile.id === primaryProfile) await refreshRouteDependencies(['session','home-profiles']);
      return typeof result?.warning==='string' ? result.warning : undefined;
    },
    async setSkipPicker(skip) { await send({command:'skipPicker',skip:String(skip)}); },
    async saveOwn({id,name,locked,pin,artwork}) {
      await send({command:'saveOwn',profile:JSON.stringify({id,name,locked,pin,
        artwork:changedImage(artwork?.image,own.find(profile => profile.id === id)?.artwork?.image)})});
      await refreshRouteDependencies(['session','home-profiles']);
    },
    async forgetDevices(id) { await send({command:'forgetDevices',id}); },
    async leave(id) {
      const result = await send({command:'leave',id});
      if (typeof result?.destination === 'string') {
        const {stopPlayback} = await import('#lib/playback/client.svelte.js');
        await stopPlayback().catch(() => {});
        window.location.replace(result.destination);
      } else await refreshRouteDependencies(['session','home-profiles']);
    },
    async verifyMember(username,password) {
      const result = await send({command:'verify',username,password});
      return result?.member as HomeMemberProof;
    },
    async linkMember(member,pin) { await send({command:'link',proof:member.proof,...(pin ? {pin} : {})}); },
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
    // Connected services are optional sources, so a failed read only hides them.
    if (!adminOwner) void api<typeof imageChoices>('profile/avatars',undefined,'GET').then(value => { imageChoices=value; }).catch(() => {});
    try {
      if (ownOnly) { await send({command:'own'}); return; }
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
      <h1 class="settings-page-title" tabindex="-1">{ownOnly ? 'Your profile' : 'Manage profiles'}</h1>
    </header>
    {#if failure}
      <p role="alert" class="settings-field-help">{failure}</p>
      <AuthSurface anchor><Button size="segment" onclick={() => { loading=true; void load(); }}>Retry</Button></AuthSurface>
    {:else}<p role="status" class="settings-field-help">Loading profiles…</p>{/if}
  </div>
{:else}
  <ProfileManager {profiles} {libraries} {libraryRecovery} {scope} ownerId={primaryProfile} {actions} admin={!!adminOwner}
    {own} {ownOnly} {imageChoices} {skipPicker} {onclose} />
{/if}
