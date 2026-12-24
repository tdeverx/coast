<script module lang="ts">
  import type {Snippet} from 'svelte';
  import type {IconName} from './internal/Icon.svelte';
  import type {FieldControl} from './internal/FieldControl.svelte';
  import type {FieldPickerRow} from './internal/PickerInput.svelte';
  import type {FieldChoice} from './internal/FieldChoiceValue.svelte';
  import type {FieldValidation} from './internal/FieldFeedback.svelte';
  export type {FieldValidation,Requirement} from './internal/FieldFeedback.svelte';
  export type {FieldCaptionShimmer} from './internal/FieldItemRenderer.svelte';

  type FieldItemBase = {label:string; icon?:IconName; disabled?:boolean; busy?:boolean; describedBy?:string};
  type FieldValueItem = {
    control:FieldControl; validation?:FieldValidation|null; hideLabel?:boolean; note?:string;
    picker?:never; pickerRow?:never; choice?:never; toggle?:never; checked?:never; name?:never; submitValue?:never; onreset?:never; onchange?:never;
  };
  type FieldToggleItem = {
    toggle:true; checked?:boolean; name?:string; submitValue?:string;
    onchange?:(checked:boolean)=>void; onreset?:()=>void;
    picker?:never; pickerRow?:never; choice?:never; control?:never; validation?:never; hideLabel?:never; note?:never;
  };
  type FieldChoiceItem = {
    picker?:never; pickerRow?:never; choice:FieldChoice; control?:never; toggle?:never; checked?:never; name?:never; submitValue?:never;
    onreset?:never; onchange?:never; validation?:never; hideLabel?:never; note?:string;
  };
  type FieldPickerItem = {
    picker:FieldPickerRow; pickerRow?:HTMLDivElement; choice?:never; control?:never; toggle?:never;
    checked?:never; name?:never; submitValue?:never; onreset?:never; onchange?:never;
    validation?:never; hideLabel?:never; note?:never;
  };
  type FieldBranchItem = {
    branch:Snippet; note?:string; control?:never; validation?:never; hideLabel?:never;
    picker?:never; pickerRow?:never; choice?:never; toggle?:never; checked?:never;
    name?:never; submitValue?:never; onreset?:never; onchange?:never;
  };
  type FieldHorizontalActions = Omit<FieldBranchItem,'branch'> & {actionGroup:Snippet;actionDistribution?:'even';branch?:never};
  export type FieldItemProps = FieldItemBase & (({branch?:never;actionGroup?:never;actionDistribution?:never} & (FieldValueItem | FieldToggleItem | FieldChoiceItem | FieldPickerItem)) | ({actionGroup?:never;actionDistribution?:never}&FieldBranchItem) | FieldHorizontalActions);
</script>

<script lang="ts">
  import FieldActionGroup from './internal/FieldActionGroup.svelte';
  import FieldMenuBranch from './internal/FieldMenuBranch.svelte';
  import PickerInput from './internal/PickerInput.svelte';
  import FieldChoiceValue from './internal/FieldChoiceValue.svelte';
  import FieldItemRenderer from './internal/FieldItemRenderer.svelte';
  let {label,icon,disabled,busy,describedBy,picker,pickerRow=$bindable(),choice,branch,actionGroup,actionDistribution,control,validation,hideLabel,note,toggle,checked=$bindable(false),name,submitValue,onreset,onchange}: FieldItemProps=$props();
</script>

{#if actionGroup}
  <FieldActionGroup {label} {icon} {describedBy} {busy} distribution={actionDistribution} children={actionGroup}/>
{:else if branch}
  <FieldMenuBranch {label} {icon} {note} {disabled} children={branch}/>
{:else if picker}
  <PickerInput {label} {icon} {picker} {busy} {disabled} {describedBy} bind:row={pickerRow}/>
{:else if choice}
  <FieldChoiceValue {label} {icon} {choice} {disabled} {note}/>
{:else if toggle}
  <FieldItemRenderer {label} {icon} {disabled} {busy} {describedBy} toggle row bind:checked {name} {submitValue} {onreset} {onchange}/>
{:else}
  <FieldItemRenderer {label} {icon} {disabled} {busy} {describedBy} {control} {validation} {hideLabel} {note}/>
{/if}

