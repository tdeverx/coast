<!-- The questions of a step, as glass rows. -->
<script lang="ts">
  import Field from '../../../components/Field.svelte'; import FieldItem from '../../../components/FieldItem.svelte'; import { jelly, useArrival, type Entry } from '../arrival.svelte';
  let { list, focus = true }: { list?: Entry[]; focus?: boolean } = $props(); const a = useArrival(), shown = $derived(list ?? a.asked);
  // Ready to type in, but never raising a keyboard on a phone unasked.
  const ready = (node: HTMLElement) => { if (focus && matchMedia('(hover: hover)').matches) node.querySelector<HTMLInputElement>('input:not([type=hidden])')?.focus({ preventScroll: true }); };
</script>
<div use:ready><Field>{#each shown as e (e.key)}<FieldItem label={e.label} icon={e.icon} validation={list === jelly ? null : a.check(e)} control={{ kind: 'text', format: e.format, name: e.key, value: a.values[e.key], placeholder: e.optional ? 'Optional' : '', autocomplete: e.complete as undefined, multiline: e.long, maxLength: 128, readonly: a.busy, onvalue: (v: string) => a.set(e.key, v) } as never} />{/each}</Field></div>
