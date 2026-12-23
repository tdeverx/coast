<script lang="ts">
  import Dialog from '#lib/ui/components/Dialog.svelte';
  import Button from '#lib/ui/components/Button.svelte';
  import FormActions from '#lib/ui/components/FormActions.svelte';
  import Field from './Field.svelte';
  import FieldItem from './FieldItem.svelte';
  import Label from './Label.svelte';

  const {index=0}:{index?:number}=$props();
  const wide=$derived(index===1),alert=$derived(index===2),long=$derived(index===3);
  let open=$state(true),titleQuery=$state('The Magicians'),language=$state('English'),result=$state('');
  const title=$derived(wide?'Find subtitles':alert?'Remove from history?':long?'Review import changes':'Delete this list?');
  const message=$derived(wide?'Choose a language and search for a subtitle file.':alert
    ?'This removes the selected entry from your watch history. Your current playback position is kept.'
    :long?'Review the changes before applying them to your library.'
    :'The list will be removed. Your titles and watch history will stay in Coast.');
  const languages=[{id:'English',label:'English'},{id:'French',label:'French'},{id:'Spanish',label:'Spanish'}];
  function dismiss(){open=false}
</script>

<div class="dialog-specimen-stage">
  <Button ownedButton actionSize="regular" finish="glass" text="Open dialog" onclick={()=>{result='';open=true}}/>
</div>
<Dialog bind:open {title} {wide} {alert} {message}>
  {#if wide}
    <Field>
      <FieldItem label="Title" icon="search" control={{kind:'text',name:'subtitle-title',value:titleQuery,onvalue:value=>titleQuery=value}}/>
    </Field>
    <Field picker={{label:'Language',icon:'subtitles',options:languages,defaultValue:'English',topLayer:true}} bind:value={language}/>
    {#if result}<p role="status">{result}</p>{/if}
  {:else if long}
    <div class="dialog-specimen-review">
      {#each Array.from({length:12},(_,i)=>i) as i}
        <section>
          <h3><Label scale="regular" text={'Import group '+(i+1)}/></h3>
          <p>New matches and existing entries are reviewed separately. Items with no match stay unchanged.</p>
        </section>
      {/each}
    </div>
  {/if}
  {#snippet footer()}
    <FormActions>
      <Button ownedButton actionSize="regular" finish={alert?'glass':'clear'} text="Cancel" onclick={dismiss}/>
      {#if wide}
        <Button ownedButton actionSize="regular" finish="glass" text="Search" disabled={!titleQuery.trim()}
          onclick={()=>result='No new subtitle matches in this preview.'}/>
      {:else}
        <Button ownedButton actionSize="regular" finish="glass" danger={!long}
          text={long?'Apply changes':alert?'Continue':'Delete list'} onclick={dismiss}/>
      {/if}
    </FormActions>
  {/snippet}
</Dialog>

<style>
  .dialog-specimen-stage{display:grid;min-block-size:180px;place-items:center}
  .dialog-specimen-review{display:grid;gap:var(--space-group)}
  .dialog-specimen-review section{border-block-start:var(--space-hairline) solid var(--line);padding-block-start:var(--space-group)}
  .dialog-specimen-review :is(h3,p){margin:0}
  .dialog-specimen-review p{margin-block-start:var(--space-inset);line-height:var(--leading-normal)}
</style>
