<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = {
    base: { label: 'Play', icon: 'play' },
    with: { news: { bare: true, icon: 'bell', label: 'Activity' }, pressed: { icon: 'check', label: 'Watched' }, danger: { icon: 'trash', label: 'Remove' }, tone: { icon: 'info', label: 'News' } },
    more: [
      { title: 'tone, tinted', all: Object.fromEntries(['success', 'warning', 'info', 'danger'].map((tone) => [tone, { tinted: true, tone }])) },
      { title: 'label, icon, sign', all: { 'A word': { icon: undefined }, 'Both': {}, 'An emoji': { icon: undefined, sign: '🎉', label: '12' } } },
      { title: 'As little as it can say', all: { Small: { size: 'small', icon: undefined, label: '1' }, Normal: { icon: undefined, label: '1' }, Large: { size: 'large', icon: undefined, label: '1' }, 'A badge': { still: true, size: 'small', material: 'fill', icon: undefined, label: '1' } } },
      { title: 'whenOn, whenBusy', all: { On: { pressed: true, whenOn: { icon: 'check', label: 'In your list' } }, Busy: { busy: true, whenBusy: { icon: 'refresh', label: 'Saving' } } } },
      { title: 'href, menu', all: { 'A link': { href: '#button', icon: 'external', label: 'Open' }, 'A menu': { menus: true, icon: 'more', label: 'More' } } },
      { title: 'A badge', all: { Small: { still: true, size: 'small', material: 'fill', icon: undefined, label: '4K' }, Tinted: { still: true, size: 'small', tinted: true, tone: 'success', label: 'New', icon: undefined } } },
    ],
  };
</script>
<script lang="ts">
  import { Button, Cell } from '../../index';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
  const { menus, still, ...rest } = $derived(options);
  const press = () => { if (options.pressed !== undefined) change('pressed', !options.pressed); };
</script>

{#snippet menu()}<Cell icon="plus" label="Add to a list" onclick={press} /><Cell icon="share" label="Share" onclick={press} /><Cell icon="trash" label="Remove" danger onclick={press} />{/snippet}
<Button {...rest} menu={menus ? menu : undefined} onclick={menus || still || options.href ? undefined : press} />
