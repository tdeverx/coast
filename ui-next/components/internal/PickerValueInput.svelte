<script module lang="ts">
  export type PreviewValueEditor = {
    value: string;
    defaultValue?: string;
    placeholder: string;
    inputmode?: 'text' | 'decimal';
    update: (value: string) => void;
  };
</script>

<script lang="ts">
  import Button from './ButtonRenderer.svelte';
  import FieldItem from '../FieldItem.svelte';
  // Field Item owns label and input geometry.

  let { label, value, defaultValue = '', placeholder, inputmode = 'text', update, onfocus, resettable = false }: PreviewValueEditor & {
    label: string;
    onfocus?: () => void;
    resettable?: boolean;
  } = $props();
  let host: HTMLDivElement;
</script>

<div class="value-control" bind:this={host}>
  <FieldItem {label} icon="list" hideLabel control={{kind:'text',value,placeholder,inputmode,maxLength:200,onfocus,onvalue:update}}/>
  {#if resettable && value !== defaultValue}
    <div class="reset-action">
      <Button actionSize="small" size="icon" class="settings-trailing-action" emphasis="subtle" icon="retry" danger
        label={`Reset ${label} to default`} title={`Reset ${label} to default`}
        onclick={() => { update(defaultValue); host.querySelector('input')?.focus({ preventScroll: true }); }} />
    </div>
  {/if}
</div>

<style>
  .value-control { position:relative; }
  .reset-action {
    position:absolute;
    inset-inline-start:calc(100% + var(--editor-menu-frame) + var(--editor-side-action-offset));
    inset-block-start:50%;
    translate:0 -50%;
  }
  :global(.card-preview.in-sidebar) .reset-action {
    inset-inline-start: auto;
    inset-inline-end: calc(100% + var(--editor-menu-frame) + var(--settings-reset-gap));
  }

</style>
