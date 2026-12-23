<script lang="ts">
  import Plate from '../../shared/Plate.svelte';
  import Face from '../../../system/Face.svelte';
  import { people, wide } from '../../shared/data';
  import { useNav, type Hub } from '../system/hub.svelte';
  let { item }: { item: Hub['news'][number] } = $props();
  const nav = useNav();
</script>
<Plate art={item.title} strength={item.unread ? .85 : .4} label={item.text} onclick={e => { item.unread = false; nav.go(item.group === 'social' && item.who ? { kind: 'friend', id: item.who } : { kind: 'title', id: item.title }, e); }}>
  <div class="row"><span class="lead">{#if item.who}<Face person={people[item.who]} size={36} dot={false} />{:else}<img src={wide(item.title)} alt="" />{/if}{#if item.unread}<i></i>{/if}</span>
    <span class="two"><strong>{item.text}</strong><span>{item.line}</span></span><time>{item.when}</time></div>
</Plate>
<style>
  .row { display: flex; align-items: center; gap: 12px; height: var(--row); padding-inline: 10px 14px; } .two { flex: 1; text-shadow: 0 1px 6px rgb(0 0 0 / .45); }
  .lead { position: relative; display: block; } img { width: 36px; height: 36px; border-radius: 9px; object-fit: cover; display: block; }
  i { position: absolute; top: -2px; right: -2px; width: 10px; height: 10px; border-radius: 50%; background: var(--accent); box-shadow: 0 0 0 2px rgb(8 10 15 / .9); }
  time { font: 650 12px/16px var(--font-sans); text-shadow: 0 1px 4px rgb(0 0 0 / .6); }
</style>
