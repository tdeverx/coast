<!-- Tonight as a guide, where every friend is a channel. The line is now, and what crosses it is what they are on. -->
<script lang="ts">
  import { Card, Guide, Section, screen } from '../../coastal';
  import { NOW, evening, face } from './feed';
  import type { Does } from './ideas';
  import { one, wideOf } from './pool';
  let { does }: { does: Does } = $props();
  const clock = (minutes: number) => `${String(Math.floor(minutes / 60) % 24).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
  const channels = evening.map(({ name, all }) => ({ name, all: all.map(({ title, line, at, minutes }) => ({ id: `${name} ${title.id}`, name: title.name, line, art: wideOf(title), at, minutes })) }));
  const who = (id: string) => ({ badges: [{ id: 'who', faces: [face(id.split(' ')[0]!)], label: id.split(' ')[0]! }], corners: { 'top-left': ['who'] } });
</script>

<Section title="Friends tonight" steps>
  {#if screen.phone}{#each channels as { name, all } (name)}{@const slot = all.at(-1)!}<Card shape="wide" caption name={slot.name} line={`${name}, ${slot.line[0]!.toLowerCase()}${slot.line.slice(1)}`} art={slot.art} {...who(slot.id)} onclick={() => does.meet(name)} />{/each}
  {:else}<Guide {channels} start={19 * 60} now={NOW} says={clock}>{#snippet children(slot, picture)}<Card shape="wide" name={slot.name} {picture} {...who(slot.id)} action={slot.id === 'Mira lanterns' ? { icon: 'play', label: 'Join Mira', onclick: () => does.join('Mira') } : undefined} onclick={() => does.open(one(slot.id.slice(slot.id.indexOf(' ') + 1)).id)} />{/snippet}</Guide>{/if}
</Section>
