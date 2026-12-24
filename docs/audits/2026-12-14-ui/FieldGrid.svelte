<script lang="ts">
  import type {FieldValidation} from './FieldFeedback.svelte';
  import FieldItem from './FieldItem.svelte';
  import FieldGroupAction from './FieldGroupAction.svelte';
  import Rating from '#lib/ui/components/Rating.svelte';
  import {emojis,reactionLabels} from '#lib/social/model.js';
  import {supportsValidation} from './field-feedback-policy.mjs';
  import FieldPickerSurface from './FieldPickerSurface.svelte';
  import type { FieldTextFormat, FieldType, FieldControl } from './FieldControl.svelte';
  import { fieldKinds, fieldTextModes, fieldStates, supportsReadonly } from './field-preview.mjs';

  const {framed = true}: {framed?: boolean} = $props();

  let kind:FieldType|FieldTextFormat|'picker'|'toggle'|'actions' = $state('text'), state = $state('Rest');
  let validity:'info'|'valid'|'invalid'|null = $state(null);
  let multiline = $state(false), masked = $state(true), showLabel = $state(true), leadingIcon = $state(true);
  let optional = $state(false), required = $state(false);
  let pickerPlacement:'pinned'|'centered' = $state('pinned'), pickerEditable = $state(false), pickerCustomValue = $state('');
  let actionLayout:'field'|'menu'=$state('field');
  let actionExample:'rating'|'reaction'|'main'=$state('rating');
  let rating=$state<number|null>(2.5), reaction=$state<string|null>(null), activeActions=$state<Record<string,boolean>>({});
  const mainActions=[{label:'Watchlist',icon:'bookmark'},{label:'Collection',icon:'collection'},
    {label:'Favourites',icon:'heart'},{label:'Profile background',icon:'image'}] as const;
  const actionDisabled=$derived(state==='Disabled'||state==='Busy');
  let toggleChecked = $state(false);
  let grouped = $state(false), secondary = $state(false);
  let pickerValue = $state('auto');
  const pickerExtras = $derived(framed ? {
    topLayer:true, presentation:pickerPlacement,
    valueEditor:pickerEditable ? {value:pickerCustomValue,placeholder:'Custom value',update:(value:string)=>pickerCustomValue=value} : undefined
  } : {});
  const pickerOptions = fieldKinds.picker.choices.map(({value:id,label})=>({id,label}));
  let customLabel = $state('');
  let values = $state<Record<string,string>>({});
  const preset = $derived(fieldKinds[kind]);
  const icon = $derived(leadingIcon && 'icon' in preset ? preset.icon : undefined);
  const label = $derived(customLabel.trim() || (kind==='picker'&&!framed?'Picker':preset.label));
  const error = $derived(validity==='invalid' && supportsValidation(kind) ? ('error' in preset ? preset.error : `Check the ${preset.label.toLowerCase()} and try again.`) : undefined);
  const busy = $derived(state==='Busy');
  const control = $derived.by(():FieldControl => {
    const common={
      name:'field-preview',value:values[kind]??preset.value,placeholder:preset.label,
      autocomplete:'autocomplete' in preset?preset.autocomplete:undefined,
      readonly:state==='Read-only'&&supportsReadonly(kind), required,
      min:'min' in preset?preset.min:undefined,
      max:'max' in preset?preset.max:undefined,
      step:'step' in preset?preset.step:undefined,
      accept:'accept' in preset?preset.accept:undefined,
      onvalue(value:string){values[kind]=value;}
    };
    if(fieldTextModes.includes(kind))return {...common,kind:'text',format:kind as FieldTextFormat,
      secure:kind==='password'&&masked,multiline:kind==='text'&&multiline};
    if(kind==='date'||kind==='time'||kind==='file'||kind==='range')return {...common,kind};
    // Picker and Toggle render their own controls; no text body is used.
    return {...common,kind:'text'};
  });
  const feedback = $derived.by(():FieldValidation|undefined=>{
    if(!validity||!supportsValidation(kind))return undefined;
    const state=validity==='valid'?'valid':error?'invalid':busy?'pending':'info';
    const message=state==='valid'?`${label} is valid.`:state==='invalid'?error!:state==='pending'?'Checking…':preset.help;
    return {state,message,requirements:[{label:'Expected format',icon:'checkCircle',
      detail:state==='info'?undefined:preset.help,met:state==='valid'?true:state==='invalid'?false:undefined}]};
  });

  function watch(node: HTMLElement) {
    const update = ({detail}: Event & {detail?: Record<string, unknown>}) => {
      if(!detail)return;
      validity=detail.validity==='info'||detail.validity==='valid'||detail.validity==='invalid'?detail.validity:null;
      if(typeof detail.kind==='string' && Object.hasOwn(fieldKinds,detail.kind))kind=detail.kind as FieldType|FieldTextFormat|'picker'|'toggle'|'actions';
      actionLayout=detail.actionLayout==='menu'?'menu':'field';
      actionExample=detail.actionExample==='reaction'||detail.actionExample==='main'?detail.actionExample:'rating';
      pickerPlacement=detail.pickerPlacement==='centered'?'centered':'pinned';
      pickerEditable=!!detail.pickerEditable;
      grouped=!!detail.grouped;
      if(typeof detail.state==='string' && fieldStates.includes(detail.state))state=detail.state;
      multiline=!!detail.multiline;masked=detail.masked!==false;
      showLabel=!!detail.showLabel;leadingIcon=!!detail.leadingIcon;
      customLabel=typeof detail.label==='string'?detail.label:'';
      optional=!!detail.optional;required=!!detail.required;
    };
    node.ownerDocument.defaultView?.addEventListener('coast-field-preview-state', update);
    return {destroy(){node.ownerDocument.defaultView?.removeEventListener('coast-field-preview-state',update);}};
  }
</script>

{#snippet rows()}
  {#if kind==='actions'}
    {#if actionExample==='rating'}
      <Rating mediaId="field-action-preview" value={rating} disabled={actionDisabled} onrated={value=>rating=value}/>
    {:else if actionExample==='reaction'}
      {#snippet reactionActions()}
        {#each emojis as emoji}<FieldGroupAction {emoji} label={reactionLabels[emoji]}
          selected={reaction===emoji} disabled={actionDisabled} onclick={()=>reaction=reaction===emoji?null:emoji}/>{/each}
      {/snippet}
      <FieldItem label="Reactions" icon="smile" actionGroup={reactionActions} {busy}/>
    {:else}
      {#snippet actions()}
        {#each mainActions as action}<FieldGroupAction icon={action.icon} label={action.label}
          selected={!!activeActions[action.label]} disabled={actionDisabled} onclick={()=>activeActions[action.label]=!activeActions[action.label]}/>{/each}
      {/snippet}
      <FieldItem label="Main actions" icon="more" actionDistribution="even" actionGroup={actions} {busy}/>
    {/if}
  {:else if kind==='toggle'}
    <FieldItem {busy} toggle {label} {icon}
      bind:checked={toggleChecked} disabled={state==='Disabled'}/>
  {:else}
    <FieldItem {busy} disabled={state==='Disabled'} hideLabel={!showLabel}
      {label} {icon} note={optional && !required ? 'Optional' : undefined} {control} validation={feedback}/>
  {/if}
  {#if framed && grouped}<FieldItem toggle label="Remember preference" bind:checked={secondary}/>{/if}
{/snippet}

<div class="shared-field-stage" data-field-grid data-field-action-preview-layout={kind==='actions'?actionLayout:undefined} data-field-preview-state={state.toLowerCase()} use:watch>
  {#if framed}
    <FieldPickerSurface stableFrame picker={{...pickerExtras,busy,label,icon,
      options:pickerOptions,defaultValue:'auto',disabled:state==='Disabled'}}
      replacedBy={kind==='picker'?undefined:rows} bind:value={pickerValue}/>
  {:else if kind==='picker'}
    <FieldItem {label} {icon} picker={{value:'Automatic'}} {busy} disabled={state==='Disabled'}/>
  {:else}
    {@render rows()}
  {/if}
</div>

<style>
  .shared-field-stage{width:min(100%,380px);min-inline-size:0}
</style>
