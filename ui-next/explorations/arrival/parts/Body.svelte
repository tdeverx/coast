<!-- What a step asks for. The same in every take; only the room around it differs. -->
<script lang="ts">
  import Button from '../../../components/Button.svelte'; import Icon from '../../../components/internal/Icon.svelte'; import Rows from '../../sidebar/parts/Rows.svelte'; import { useMoves } from '../../../system/feel'; import { tall } from '../../shared/data'; import { jelly, useArrival, type StepId } from '../arrival.svelte';
  import Fields from './Fields.svelte'; import Service from './Service.svelte'; import Invitation from './Invitation.svelte'; import Bringing from './Bringing.svelte'; import Picture from './Picture.svelte';
  let { step, faced = false }: { step: StepId; faced?: boolean } = $props(); const a = useArrival(), moves = useMoves();
</script>
<div class="body">
  {#if step === 'services'}
    <Service id="jellyfin" on={a.jellyfin === 'on'} open={a.jellyfin === 'open'} note={a.jellyfin === 'on' ? a.way === 'invite' ? 'Made for you' : 'Connected' : a.way === 'join' ? 'Required' : 'Optional'} onclick={a.jellyfin === 'on' ? undefined : () => a.jellyfin = a.jellyfin === 'open' ? 'off' : 'open'}>
      <div class="join"><div><Fields list={jelly} /></div><Button actionSize="regular" iconShape="circle" busy={a.busy} contentSpec={{ icon: 'link', label: 'Connect Jellyfin' }} onclick={() => a.connect()} /></div>
    </Service>
    <Service id="trakt" on={a.trakt === 'on'} spinning={a.trakt === 'pairing'} note={{ off: 'Optional', pairing: 'Waiting for Trakt', on: 'Connected' }[a.trakt]} onclick={() => a.pair()} />
  {:else if step === 'invite' && a.verified}<Invitation face={!faced} />
  {:else if step === 'tmdb' && a.lit}<div class="fan">{#each ['low-sun', 'emberline', 'saltglass', 'winterkeep', 'night-ferry'] as id, i}<img src={tall(id)} alt="" style:--r={`${(i - 2) * 7}deg`} style:--x={`${(i - 2) * 58}px`} style:--y={`${Math.abs(i - 2) ** 2 * 5}px`} in:moves.pop={{ from: .5 }} style:z-index={3 - Math.abs(i - 2)} />{/each}</div>
  {:else if step === 'start'}
    <Rows rows={[{ label: a.sent ? 'Invite link copied' : 'Invite someone', icon: a.sent ? 'check' : 'friends', onclick: () => a.sent = true }, { label: 'Connect services', icon: 'server', onclick: () => a.land() }, { label: 'Back up your server', icon: 'collection', onclick: () => a.land() }]} />
    {#if a.sent}<div class="look" in:moves.pop><Button actionSize="small" contentSpec={{ text: 'See what they’ll see', icon: 'ticket' }} onclick={() => a.start('invite', true)} /></div>{/if}
  {:else if step === 'history'}<Bringing />
  {:else}
    {#if step === 'profile' && !(a.single && a.ask)}<Picture />{/if}
    <Fields />
    {#if step === 'tmdb'}<a href="https://www.themoviedb.org/settings/api" target="_blank" rel="noreferrer">Get a key from TMDB<Icon name="share" size={14} /></a>{/if}
  {/if}
</div>
<style>
  .body { display: grid; gap: 12px; } .join { display: flex; align-items: flex-end; gap: 8px; } .join > div { flex: 1; min-width: 0; } .look { justify-self: center; }
  a { justify-self: center; display: flex; align-items: center; gap: 6px; font: var(--detail); color: rgb(255 255 255 / .8); text-decoration: none; padding: 8px; border-radius: 8px; } a:hover { color: #fff; }
  .fan { position: relative; height: 176px; } .fan img { position: absolute; left: calc(50% - 50px); top: 8px; width: 100px; aspect-ratio: 2/3; object-fit: cover; border-radius: 12px; box-shadow: var(--art-edge), 0 14px 30px rgb(0 0 0 / .45); translate: var(--x) var(--y); rotate: var(--r); }
</style>
