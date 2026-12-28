<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = {
    wide: true, base: { label: 'Subtitles', icon: 'subtitles' },
    with: { pressed: { icon: undefined, label: 'Best there is', press: true }, disabled: { press: true }, busy: { press: true }, number: { press: true, icon: undefined, label: 'Slow Harbour', value: '3:34', number: 3 }, plays: { press: true, icon: undefined, label: 'Slow Harbour', value: '3:34', number: 3, plays: 'now' }, danger: { press: true, icon: 'trash', label: 'Remove' }, tone: { label: 'Backup', icon: 'server', line: 'An hour ago' }, away: { href: 'https://github.com/unzoid/liquid-glass', icon: 'external', label: 'On GitHub' }, opens: { press: true }, open: { more: true }, long: { control: 'switch', label: 'Skip the profile picker', icon: 'user', line: 'Opens your profile straight away when it’s the only one in your home.' } },
    more: [
      { title: 'What it says', all: { 'line': { line: 'English, for the hard of hearing' }, 'value': { value: 'English' }, 'art': { picture: true, icon: undefined, label: 'Saltglass', line: 'Drama' }, 'onreset': { control: 'switch', back: true, label: 'Skip the intro', icon: 'skip' }, 'menu': { menus: true, value: 'English' } } },
      { title: 'A control of its own', all: { Switch: { control: 'switch', label: 'Skip the intro', icon: 'skip' }, Slider: { control: 'slider', label: 'Volume', icon: 'volume' }, Rating: { control: 'rating', label: 'Your rating', icon: 'star' }, Field: { control: 'field', label: 'Name', icon: 'user' }, Buttons: { control: 'buttons', label: 'Rowan', line: 'Wants to join', icon: 'friends' } } },
    ],
  };
</script>
<script lang="ts">
  import { Button, Cell, Cells, Field, Rating, Slider, Switch } from '../../index';
  import { saltglass } from '../made-up';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
  const { press, more, menus, picture, control, back, ...rest } = $derived(options);
  const flip = () => { if (options.pressed !== undefined) change('pressed', !options.pressed); };
</script>

{#snippet choices()}<Cell label="English" pressed onclick={flip} /><Cell label="Dutch" pressed={false} onclick={flip} />{/snippet}
{#snippet inside()}<Cell label="Size" value="Normal" /><Cell label="Behind them"><Switch label="Behind them" /></Cell>{/snippet}
{#snippet end()}
  {#if control === 'switch'}<Switch on />{/if}
  {#if control === 'slider'}<Slider value={60} />{/if}
  {#if control === 'rating'}<Rating value={3.5} />{/if}
  {#if control === 'field'}<Field value="Morgan" />{/if}
  {#if control === 'buttons'}<Button bare size="small" tinted tone="success" icon="check" label="Let them in" onclick={flip} /><Button bare size="small" icon="close" label="Not now" onclick={flip} />{/if}
{/snippet}
<Cells label="Example">
  <Cell {...rest} art={picture ? saltglass.tall : undefined} menu={menus ? choices : undefined} details={more ? inside : undefined} bind:open={() => !!options.open, (open) => change('open', open)} onclick={press ? flip : undefined} onreset={back ? () => change('back', false) : undefined} children={control ? end : undefined} />
</Cells>
