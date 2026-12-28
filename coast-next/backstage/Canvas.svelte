<!--
  Way 7: one canvas for everything. The map of Backstage, and an automation is on it too: press one and its steps come in under the part it belongs to, and the canvas goes there.
  A block is a block, a press opens its settings beside it, and a plus adds something right there, whatever it is.
-->
<script lang="ts">
  import { Cell, Cells, Flow, Page, passed, type FlowPlace, type FlowStep } from '../../coastal';
  import { Studio } from '../../coastal/studio';
  import Block from '../automations/Block.svelte';
  import { find, troubles } from '../automations/steps';
  import type { Stage } from './stage.svelte';
  import Thing from './Thing.svelte';
  import { lotsOf, rooms, type RoomId } from './things.svelte';
  let { stage }: { stage: Stage } = $props();
  const { hub, auto, trail } = $derived(stage), aside = $derived(!!trail.length || hub.open);
  /** The part it stands in. The one for backups is a line of its own there. */
  const part = $derived(auto && (stage.thing(`auto/${auto.id}`)?.room ?? 'upkeep')), HEAD = 'head';
  const steps = $derived<FlowStep[]>([{ id: 'coast', ways: rooms.map(({ id, name }) => ({ id, label: name, steps: [{ id, ...(auto && part === id && { ways: [{ id: auto.id, label: '', steps: [{ id: HEAD }, ...auto.steps] }] }) }] })) }]);
  const wrong = $derived(auto ? troubles(auto.steps) : undefined), run = $derived(auto?.runs.find(({ id }) => id === stage.ran));
  const lit = $derived(auto && run ? passed(steps, [`coast/${part}`, `${part}/${auto.id}`, ...run.ways]) : undefined);
  /** What a plus under a part is for. */
  const adds: Partial<Record<string, string>> = { people: 'invites', library: 'another', messages: 'tell', upkeep: 'own' };
  const takes = ({ after, way }: FlowPlace) => after === HEAD ? !auto?.steps.length : after === 'coast' || (way !== undefined && way === auto?.id && after === part) ? false : !!adds[after] || !!(auto && find(auto.steps, after));
  const look = (id: string) => { hub.open = false; stage.trail = trail[0] === id ? [] : [id]; };
  const add = ({ after, way }: FlowPlace) => { if (after === HEAD) look(`start/${auto!.id}`); else if (adds[after]) stage.open(adds[after]); else look(`place/${after}/${way ?? ''}`); };
  /** What the canvas is about: a step or a place, else the automation that is open, else the part, else all of it. */
  const at = $derived.by((): string | FlowPlace | undefined => {
    const [kind, of, way] = (trail[0] ?? '').split('/');
    if (auto) return kind === 'step' ? of : kind === 'place' ? { after: of!, way: way || undefined } : kind === 'start' ? { after: HEAD } : `${part}/${auto.id}`;
    const room = stage.thing(trail[0])?.room ?? (stage.at.all ? undefined : stage.at.room);
    return room && `coast/${room}`;
  });
  let whole = $state(true);
  // A hand may have moved it, and whoever asks for all of it means it.
  $effect(() => { if (!at) whole = true; });
</script>

{#snippet none()}<!-- What is set stands in the side by itself. -->{/snippet}
{#snippet flow(within: boolean)}
  <Flow label="Everything Backstage holds" {steps} {lit} {at} {within} {aside} full={!within} bind:whole onadd={add} {takes}>{#snippet children(step)}
    {@const one = auto && find(auto.steps, step.id)}{@const now = one?.list[one.at]}
    {#if step.id === 'coast'}<Cells label="Coast"><Cell icon="checkCircle" tone="success" label="Coast" value="Works" /><Cell icon="bell" label="Needs you" value={String(stage.needs.length)} opens open={trail.includes('needs')} onclick={() => stage.open('needs')} /></Cells>
    {:else if step.id === HEAD && auto}<Cells label={auto.name}><Cell icon={auto.icon} label={auto.name} value={hub.running.automations.state(auto)} opens open={trail[0] === `auto/${auto.id}`} onclick={() => look(`auto/${auto.id}`)} /></Cells>
    {:else if now}<Block step={now} trouble={wrong?.get(now.id)} open={trail[0] === `step/${now.id}`} onopen={() => look(`step/${now.id}`)} />
    {:else}<Cells label={rooms.find(({ id }) => id === step.id)?.name}>{#each lotsOf(stage.of(step.id as RoomId)) as { name, all } (name)}{#if name}<Cell heading label={name} />{/if}{#each all as one (one.id)}<Thing {one} {stage} line />{/each}{/each}</Cells>{/if}
  {/snippet}</Flow>
{/snippet}

{#snippet hero()}<Studio fill full id={auto?.id ?? 'map'} title="Backstage" open={aside} onbeside={(to) => (stage.preview = to?.preview)} options={auto && trail.length ? none : undefined}>{#snippet children(small)}{@render flow(small)}{/snippet}</Studio>{/snippet}
<Page {hero} {aside} />
