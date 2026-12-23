<script module lang="ts">
  import type {FieldValidation as SharedValidation} from '/docs/audits/2026-12-14-ui/FieldFeedback.svelte';
  export type {Requirement} from '/docs/audits/2026-12-14-ui/FieldFeedback.svelte';
  export type FieldValidation=Omit<SharedValidation,'state'>&{state:SharedValidation['state']|'verified'};
</script>

<script lang="ts">
  import Field, {type FieldPickerConfig} from '/docs/audits/2026-12-14-ui/Field.svelte';
  import FieldItemRenderer, { type FieldItemRendererProps } from '/docs/audits/2026-12-14-ui/FieldItemRenderer.svelte';

  let { label, icon, name, disabled, busy, temporal, note, children, control, hideLabel, submitValue, describedBy, onreset,
    surface = false, descriptionBelow, description, hint, toggle, row, checked = $bindable(false),
    value = $bindable(''), class: ignoredLegacyClass, stacked: ignoredLegacyLayout,
    validation, requirements, error, options,emptyLabel,defaultValue,onopen,topLayer,presentation,valueEditor,onchange
  }: Omit<FieldItemRendererProps,'onchange'|'validation'> & {surface?: boolean; class?: string; stacked?: boolean; descriptionBelow?: boolean; value?:string;
    hint?:string; description?:string; error?:string; requirements?:Requirement[]; validation?:FieldValidation|null;
    onchange?: FieldItemRendererProps['onchange'] | FieldPickerConfig['onchange'];
  } & Partial<Pick<FieldPickerConfig,'options'|'emptyLabel'|'defaultValue'|'onopen'|'topLayer'|'presentation'|'valueEditor'>> = $props();
  const switchChange=$derived(onchange as FieldItemRendererProps['onchange']);
  const feedback:SharedValidation|undefined=$derived.by(()=>{
    if(validation===null)return undefined;
    const checks=validation?.requirements??requirements;
    const copy=hint??description;
    if(validation)return {...validation,state:validation.state==='verified'?'valid':validation.state,requirements:checks};
    if(error)return {state:'invalid',message:error,requirements:checks};
    if(copy||checks?.length)return {state:'info',message:copy??'Requirements',requirements:checks};
  });
</script>

{#if options!==undefined}
  <Field picker={{options,label,icon,name,disabled,busy,
    hint,emptyLabel,defaultValue,onopen,topLayer,presentation,valueEditor,onchange:onchange as FieldPickerConfig['onchange']}} bind:value/>
{:else if surface || descriptionBelow}
  <div class={toggle ? 'settings-control switch-field' : 'settings-control settings-field'}>
    <Field>
      <FieldItemRenderer {label} {icon} {name} {disabled} {busy} {temporal} {note} {children} {control} {hideLabel} {submitValue} {describedBy} {onreset} onchange={switchChange} {toggle} bind:checked validation={feedback} row={row ?? true}/>
    </Field>
  </div>
{:else}
  <FieldItemRenderer {label} {icon} {name} {disabled} {busy} {temporal} {note} {children} {control} {hideLabel} {submitValue} {describedBy} {onreset} onchange={switchChange} {toggle} row={row ?? false} bind:checked validation={feedback}/>
{/if}
