<!--
  Coast asks something of you, between the rows: the feature row of a title, with why it is there beside the one thing to do about it. That is the same button as everywhere: Comment, Review, Start a party.
-->
<script lang="ts">
  import { Button, Hero, type IconName } from '../../coastal';
  import { useCore } from '../core/core.svelte';
  import { artOf, nameOf, shown, type Thing } from './data';
  let { thing, note, story, icon, label, done = false, onclick }: { thing: Thing; /** Why it is here. */ note: string; story?: string; icon: IconName; label: string; /** It has been done, so the button only says so. */ done?: boolean; onclick: () => void } = $props();
  const core = useCore(), open = () => { if (thing.title) core.open(thing.id); else core.openWork(thing.work!.kind, thing.work!.id); };
  /** What has only a cover stands there whole. */
  const one = $derived(thing.title ? shown(thing.title, { note, story }) : { id: `on ${thing.id}`, name: nameOf(thing), cover: { art: artOf(thing) }, note, story });
</script>

<Hero place="across" titles={[one]} onopen={open}>
  {#snippet actions()}
    <Button material="clear" icon={done ? 'check' : icon} {label} onclick={onclick} />
    <Button bare material="none" icon="info" label="Learn more" onclick={open} />
  {/snippet}
</Hero>
