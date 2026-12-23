<script module lang="ts">
  import type {IconName} from '#lib/ui/components/Icon.svelte';
  export type FieldGroupAction = {
    label:string; selected?:boolean; disabled?:boolean; onclick:(event:MouseEvent)=>void;
  } & (
    {icon:IconName;emoji?:never;star?:never}|
    {emoji:string;icon?:never;star?:never}|
    {star:{dimOutline:boolean;previewHover?:boolean;fill:number;tone:'normal'|'selected'|'remove';score:number;halfSelected:boolean;wholeSelected:boolean;onhalf:()=>void;
      onhalfFocus:()=>void; onfocus:(event:FocusEvent)=>void;onblur:()=>void;onkeydown:(event:KeyboardEvent)=>void};icon?:never;emoji?:never}
  );
</script>

<script lang="ts">
  import {getContext} from 'svelte';
  import Button from '#lib/ui/components/Button.svelte';
  import Label from './Label.svelte';
  const {label,icon,emoji,star,selected,disabled,onclick}:FieldGroupAction=$props();
  const inMenu=!!getContext('coast-context-menu');
</script>

{#snippet face()}
{#if icon}
  <Button fieldGroup={{}} contentSpec={{icon,label}} actionSize="regular" finish="clear" iconShape="circle"
    ownedButton {disabled} {onclick} pressed={selected} title={label}/>
{:else}
  <Button fieldGroup={star?{...star,rating:true,ratingValue:star.score}:{reaction:true}} actionSize="regular" finish="clear" iconShape="circle"
    ownedButton glyph {label} {disabled} {onclick} pressed={star?star.wholeSelected:selected} actionActive={!!star&&star.fill>0&&selected} title={label}>
    {#if star}
      <span class="star-mark" data-rating-star-mark aria-hidden="true" style:--fraction={100*star.fill+'%'}>
        <span class="star-outline" class:dimmed={star.dimOutline}><Label scale="regular" icon="star"/></span>
        <span class="star-fill" data-star-tone={star.tone}><Label scale="regular" icon="star" filled/></span>
      </span>
    {:else}<span class="emoji-ink" data-label-size="regular" aria-hidden="true">{emoji}</span>{/if}
  </Button>
{/if}
{/snippet}

{#if star}
  <span class="rating-cell">
    <button class="half-choice" type="button" role={inMenu?'menuitemradio':undefined}
      aria-label={`${star.score-0.5} stars`} aria-checked={inMenu?star.halfSelected:undefined}
      aria-pressed={inMenu?undefined:star.halfSelected} {disabled} data-menu-keep-open data-menu-focus
      data-rating-choice={star.score-0.5} onclick={star.onhalf} onfocus={star.onhalfFocus}
      onblur={star.onblur} onkeydown={star.onkeydown}></button>
    {@render face()}
  </span>
{:else}{@render face()}{/if}

<style>
  .rating-cell{display:grid;position:relative}
  /* Keyboard and assistive technology can focus both values. The existing
     visual Button still owns the full pointer surface and its gesture. */
  .half-choice{position:absolute;inset:0;inline-size:50%;block-size:100%;opacity:0;pointer-events:none}
  @media(forced-colors:active),(prefers-contrast:more){
    .rating-cell:has(.half-choice:focus-visible){outline:2px solid currentColor;outline-offset:2px;border-radius:50%}
  }

  .emoji-ink{font-size:var(--label-mark-size,var(--icon-control));line-height:1}
  .star-mark{display:grid;place-items:center}
  .star-mark > :is(.star-outline,.star-fill){grid-area:1 / 1}
  /* Each point is painted by only one star layer, including at half fill. */
  .star-outline{display:grid;clip-path:inset(0 0 0 var(--fraction));transition:opacity var(--action-feedback)}
  @media(prefers-reduced-motion:reduce){.star-outline{transition:none}}
  /* The Button already applies ink opacity. Match the disabled ink's final opacity,
     rather than multiplying the two values and dimming the outline twice. */
  .star-outline.dimmed{
    opacity:calc(var(--control-ink-inactive-opacity) / var(--content-ink-opacity,1));
  }
  :global([data-field-action-group]:is(:hover,:has(:focus-visible))) .star-outline.dimmed{
    opacity:1;
  }
  .star-fill{display:grid;clip-path:inset(0 calc(100% - var(--fraction)) 0 0)}
  .star-fill[data-star-tone=selected]{color:var(--rating)}
  .star-fill[data-star-tone=remove]{color:var(--danger)}
</style>
