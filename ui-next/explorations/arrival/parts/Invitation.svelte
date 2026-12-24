<!-- An invitation is a friend's row from the hub, with Coast's gold on it. -->
<script lang="ts">
  import Plate from '../../../system/Plate.svelte'; import Face from '../../../system/Face.svelte'; import Icon from '../../../components/internal/Icon.svelte'; import Field from '../../../components/Field.svelte'; import FieldItem from '../../../components/FieldItem.svelte'; import { people, wide } from '../../shared/data'; import { useArrival } from '../arrival.svelte';
  let { face = true }: { face?: boolean } = $props(); const a = useArrival();
</script>
<div class="gold"><Plate radius="24px" src={wide('night-ferry')} strength={.75}><i></i><div class="in">
  {#if face}<Face person={people.joss} size={44} />{:else}<Icon name="ticket" size={20} />{/if}
  <span class="two"><strong>{face ? 'Joss' : 'Your invitation'}</strong><span>Films, shows and music included</span></span></div></Plate></div>
<Field><FieldItem toggle label="Be friends with Joss" icon="friends" bind:checked={a.friend} /></Field>
<style>
  .gold { height: 72px; } .in { position: relative; display: flex; align-items: center; gap: 12px; height: 72px; padding-inline: 14px 18px; } .in > :global(svg) { margin-inline: 6px; } .two { flex: 1; text-shadow: 0 1px 6px rgb(0 0 0 / .6); } .two span { color: rgb(255 255 255 / .84); }
  i { position: absolute; inset: 0; border-radius: 24px; background: linear-gradient(110deg, transparent 12%, color-mix(in srgb, var(--invite-gleam) 26%, transparent) 44% 56%, transparent 88%) 200% 0 / 200% 100% no-repeat, linear-gradient(115deg, color-mix(in srgb, var(--invite-amber) 62%, transparent), color-mix(in srgb, var(--invite-gold) 40%, transparent) 46%, transparent 92%); animation: gleam 6.5s var(--ease) infinite; }
  @keyframes gleam { 0%, 5% { background-position: 200% 0, 0 0; } 96%, 100% { background-position: -100% 0, 0 0; } } @media (prefers-reduced-motion: reduce) { i { animation: none; } }
</style>
