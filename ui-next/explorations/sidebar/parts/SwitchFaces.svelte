<!-- NEW. The profile picker, sidebar size. A locked profile asks for its PIN in place. -->
<script lang="ts">
  import Plate from '../../shared/Plate.svelte'; import Face from '../../../system/Face.svelte'; import Icon from '../../../components/internal/Icon.svelte';
  import { profiles } from '../../shared/data'; import { useHub } from '../system/hub.svelte'; import { useMoves } from '../../../system/feel';
  let { compact = false }: { compact?: boolean } = $props();
  const hub = useHub(), moves = useMoves(); let asking = $state<string | null>(null), pin = $state('');
  function pick(p: (typeof profiles)[number]) { if (p.lock && hub.profile !== p.id) { asking = asking === p.id ? null : p.id; pin = ''; } else { asking = null; hub.profile = p.id; } }
  function type(v: string) { pin = v.replace(/\D/g, '').slice(0, 4); if (pin.length === 4) setTimeout(() => { hub.profile = asking!; asking = null; pin = ''; }, 260); }
</script>
<div class="stack">
  {#each profiles as p (p.id)}
    <Plate art={p.art} strength={hub.profile === p.id ? 1 : .55} current={hub.profile === p.id} label={`Switch to ${p.name}`} onclick={() => pick(p)}>
      <div class="p" class:compact><Face person={p} size={compact ? 40 : 52} dot={false} /><span class="two"><strong>{p.name}</strong><span>{p.note}</span></span>{#if hub.profile === p.id}<i in:moves.pop><Icon name="checkCircle" /></i>{:else if p.lock}<i><Icon name="key" /></i>{/if}</div>
      {#if asking === p.id}<!-- svelte-ignore a11y_autofocus --><label class="pin" transition:moves.fold={{ gap: 0 }}><input autofocus inputmode="numeric" aria-label={`PIN for ${p.name}`} value={pin} oninput={e => type(e.currentTarget.value)} />{#each [0, 1, 2, 3] as n}<b class:on={pin.length > n}></b>{/each}</label>{/if}
    </Plate>
  {/each}
</div>
<style>.stack { display: grid; gap: var(--hub-gap); } .p { display: flex; align-items: center; gap: 14px; padding: 12px 16px 12px 12px; } .compact { padding: 8px 14px 8px 8px; gap: 12px; } .two { flex: 1; text-shadow: 0 1px 6px rgb(0 0 0 / .5); } i { display: grid; filter: drop-shadow(0 1px 3px rgb(0 0 0 / .5)); } i :global(svg) { width: 18px; height: 18px; }
  .pin { position: relative; display: flex; justify-content: center; gap: 16px; height: 48px; align-items: center; pointer-events: auto; } input { position: absolute; inset: 0; opacity: 0; } .pin b { width: 14px; height: 14px; border-radius: 50%; box-shadow: inset 0 0 0 2px rgb(255 255 255 / .8); transition: background var(--action-feedback), scale var(--move); } .pin .on { background: #fff; scale: 1.15; }</style>
