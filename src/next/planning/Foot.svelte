<!-- The one button everything in planning a party leads to, at the foot of the sidebar. It says what comes next. -->
<script lang="ts">
  import { Button } from 'coastal';
  import { best } from '#lib/planning/parties.js';
  import type { Hub } from '../hub/hub.svelte';
  import { isStep, steps } from './draft.svelte';
  import { amid, says } from './moments';
  import { and } from './planning.svelte';
  let { hub }: { hub: Hub } = $props();
  const { planning } = $derived(hub), at = $derived(hub.at.at(-1) ?? ''), { draft } = $derived(planning), party = $derived(isStep(at) ? undefined : planning.of(at.split(':')[1] ?? ''));
  const next = $derived(isStep(at) ? steps[steps.indexOf(at) + 1] : undefined), ready = $derived(isStep(at) && !!draft?.has(at));
  const names = $derived(draft?.who.map((id) => planning.named(id)?.name ?? '').filter(Boolean) ?? []);
  const own = $derived(party && planning.own(party)), top = $derived(party?.slots.length && party.asked.some((one) => one.slots.length) ? best(party) : undefined), makes = $derived(party ? planning.made(party) : []);
  const same = $derived(own?.answer === 'yes' && makes.length === own.slots.length && makes.every((one) => own.slots.includes(one)));
</script>

{#if isStep(at)}
  {#if next}<Button label={ready || at === 'how' ? 'Next' : at === 'what' ? 'Pick something' : 'Pick who comes'} disabled={!ready} onclick={() => (hub.at = [...hub.at, next])} />
  {:else}<Button tinted tone="success" label={!ready ? 'Pick a time' : !names.length ? 'Pick who comes' : !draft?.titles.length ? 'Pick something' : draft.of ? 'Save' : `Ask ${and(names)}`} disabled={!draft?.whole} busy={planning.busy} onclick={() => void planning.ask()} />{/if}
{:else if party && planning.mine(party)}
  {#if party.slots.length}<Button tinted tone="success" label={top ? `Make it ${amid(says(top))}` : 'Waiting for answers'} disabled={!top} busy={planning.busy} onclick={() => top && void planning.tell(party, { action: 'settle', at: top }, 'Picking the time')} />
  {:else}<Button icon="play" label="Start now" onclick={() => void planning.start(party, 0, hub.going.invite, hub.going.with)} />{/if}
{:else if party && own}
  {#if party.slots.length}<Button tinted tone="success" label={!makes.length ? 'Pick what you can make' : same ? 'They know when you can' : 'I’m in'} disabled={!makes.length || same} busy={planning.busy} onclick={() => void planning.tell(party, { action: 'answer', answer: 'yes', slots: makes }, 'That answer')} />
  {:else if own.answer === 'yes'}<Button tinted danger label="Can’t go" busy={planning.busy} onclick={() => void planning.tell(party, { action: 'answer', answer: 'no' }, 'That answer')} />
  {:else}<Button tinted tone="success" label="I’m in" busy={planning.busy} onclick={() => void planning.tell(party, { action: 'answer', answer: 'yes' }, 'That answer')} />{/if}
{/if}
