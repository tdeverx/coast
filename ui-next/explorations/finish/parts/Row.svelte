<!-- Curtain's row: whoever or whatever it is, lying on its own artwork. -->
<script lang="ts">
  import type { Snippet } from 'svelte'; import Plate from '../../shared/Plate.svelte'; import Face from '../../../system/Face.svelte'; import Icon, { type IconName } from '../../../components/internal/Icon.svelte'; import { people } from '../../shared/data';
  let { art, who, title, line, icon, onclick, end }: { art?: string; who?: string; title: string; line?: string; icon?: IconName; onclick?: (e: MouseEvent) => void; end?: Snippet } = $props();
</script>
<Plate {art} strength={.95} label={onclick ? title : undefined} {onclick}><div class="row">{#if who}<Face person={people[who]} size={40} dot={false} />{/if}<span class="two"><strong>{title}</strong>{#if line}<span>{line}</span>{/if}</span>{#if end}{@render end()}{:else if icon}<i><Icon name={icon} /></i>{/if}</div></Plate>
<style>.row { display: flex; align-items: center; gap: 12px; height: var(--row); padding-inline: 8px 14px; } .row:not(:has(> :global(.face))) { padding-left: 16px; } .two { flex: 1; text-shadow: 0 1px 6px rgb(0 0 0 / .45); } i { display: grid; filter: drop-shadow(0 1px 3px rgb(0 0 0 / .5)); } i :global(svg) { width: 16px; height: 16px; }</style>
