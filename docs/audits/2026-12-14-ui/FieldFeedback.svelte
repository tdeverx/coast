<script module lang="ts">
  import type {IconName} from '#lib/ui/components/Icon.svelte';
  export type Requirement = {label:string; temporal?:boolean; icon?:IconName; met:boolean|undefined; detail?:string};
  export type FieldValidation = {state:'info'|'pending'|'valid'|'invalid'; message:string; requirements?:Requirement[]};
</script>

<script lang="ts">
  import Button from '#lib/ui/components/Button.svelte';
  import Icon from '#lib/ui/components/Icon.svelte';
  let {label,validation}: {label:string; validation:FieldValidation}=$props();
  const success=$derived(validation.state==='valid');
</script>

  <div class="field-status-control menu-row-indicator" class:invalid={validation.state === 'invalid'} class:success data-field-validation={validation.state}>
    <Button actionSize="small" iconShape="pill" menu align="end" icon={success ? 'checkCircle' : validation.state === 'invalid' ? 'closeCircle' : 'info'} iconSize={16} label={label} title={validation.message} triggerClass="icon-button field-info">
      {#if validation.message}<Button item text={validation.message} />{/if}
      {#if validation.requirements?.length}
        {#each validation.requirements as rule (rule.label)}
          <Button item keepOpen icon={rule.icon}>
            <span class="requirement">
              <span class="menu-row-copy">
                <span>{rule.label}<span class="sr-only"> {rule.met === undefined ? 'not checked' : rule.met ? 'met' : 'not met'}</span></span>
                {#if rule.detail}<small>{rule.detail}</small>{/if}
              </span>
              <span class="requirement-check" class:met={rule.met} class:unmet={rule.met === false}><Icon name={rule.met === undefined ? 'info' : rule.met ? 'checkCircle' : 'closeCircle'} size={16} /></span>
            </span>
          </Button>
        {/each}
      {/if}
    </Button>
  </div>

<style>
  .requirement { display: flex; align-items: center; justify-content: space-between; gap: var(--menu-item-inset); }
  .requirement small { white-space:pre-line; }
  .requirement-check { display: grid; place-items: center; flex: 0 0 var(--icon-inline); color: var(--muted); }
  .requirement-check.unmet { color: var(--danger); }
  .requirement-check.met { color: var(--field-success, var(--success)); }
  .field-status-control:is(.success, .invalid) { --field-info-opacity: 1; }
  .field-status-control.success { --field-info-color: var(--field-success, var(--success)); }
  .field-status-control.invalid { --field-info-color: var(--danger); }
</style>
