<!-- One of the two arrows that go through what is side by side: a row, a few titles that take turns, a line of choices. Always without glass, so they are the same everywhere. -->
<script lang="ts">
  import Button from './Button.svelte';
  let { way, label, disabled, onclick }: {
    /** Back to what came before, or on to what comes next. */
    way: 'back' | 'on';
    /** Only a screen reader says it, and a pointer that rests on it. */
    label: string;
    /** There is nothing more that way. */
    disabled?: boolean;
    onclick: () => void;
  } = $props();
</script>

<Button bare material="none" icon={way === 'back' ? 'left' : 'right'} {label} {disabled} {onclick} />
