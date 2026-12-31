<!--
  The one button: an icon, a word, or both. Light passes through what it says while it is pointed at, on or busy.
-->
<script lang="ts">
  import { useLine } from './line';
  import type { Snippet } from 'svelte';
  import { useInside, useOpener } from '../layout/menus.svelte';
  import Shimmer from '../effects/Shimmer.svelte';
  import Badge from './Badge.svelte';
  import Dot from './Dot.svelte';
  import Ring from './Ring.svelte';
  import type { Ends } from './note';
  import Logo from './Logo.svelte';
  import Icon, { type IconName } from './Icon.svelte';
  import Stack from '../layout/Stack.svelte';
  import Swap from '../materials/Swap.svelte';
  import Surface from './Surface.svelte';
  import Text from './Text.svelte';
  import Changing from './Changing.svelte';
  type Says = { icon?: IconName; label?: string };
  /** by hand: from where the arrow to the left points */
  const degrees = { left: 0, down: -90, right: -180, up: 90 };
  let { label, icon, sign, logo, bare = false, news = false, count = 0, wide = false, size = 'normal', material = 'glass', pressed, passed = false, whenOn, disabled: mine, busy, whenBusy, danger, tinted = false, tone, hint, lit = false, ends, colour, changes = false, connected, from, onjoin, href, submit, form, menu, opens, open, points, controls, onclick }: {
    /** What it says. With `bare`, only a screen reader says it. */
    label: string;
    icon?: IconName;
    /** An emoji in place of the icon, for a reaction. */
    sign?: string;
    /** What it says as a picture, see-through round it, like the logo of a franchise. It takes the place of the icon too. Without one, or `bare`, it is said in words. */
    logo?: string;
    /** The icon alone, in a circle that never changes shape, whatever its size and however little room there is. */
    bare?: boolean;
    /** A dot at the icon: there is something new behind it. Say so in the label too. */
    news?: boolean;
    /** How many are new, in the icon itself. Only for one with room in it, like `chat`. Say it in the label too. */
    count?: number;
    /** As wide as there is room. Without it, as wide as what it says. */
    wide?: boolean;
    /** Small is for a badge or a control in a line. Large is for the one thing a screen is about. */
    size?: 'small' | 'normal' | 'large';
    /** Glass on its own, clear over a picture that should stay sharp, or nothing: then only its icon and words answer, never a background. A fill is for a badge. */
    material?: 'glass' | 'clear' | 'fill' | 'none';
    /** On or off, for one that switches. */
    pressed?: boolean;
    /** Another one beside it is picked. What it says steps back until it is pointed at. For things without a second look, like an emoji. */
    passed?: boolean;
    /** What it shows instead while it is on. With another label the words tell it is on. */
    whenOn?: Says;
    disabled?: boolean;
    /** Is doing it. It keeps the keyboard, and its size unless `whenBusy` says something else. */
    busy?: boolean;
    /** What it shows instead while it is busy. */
    whenBusy?: Says;
    /** Takes something away or cannot be undone. */
    danger?: boolean;
    /** Tinted glass, for the one or two actions something is about, like Join. White, or in the colour of its `tone`. Without glass only what it says is in that colour. */
    tinted?: boolean;
    /** How it went, in its icon, or in all of it when it is `tinted`. Only next to words that say it too. */
    tone?: 'success' | 'warning' | 'info' | 'danger';
    /** A few words more, shown when a pointer rests on it. A bare one shows its label by itself. */
    hint?: string;
    /** Light keeps passing through it, for a badge that stands out. */
    lit?: boolean;
    /** When it goes by itself: a tint in it runs out until then. */
    ends?: Ends;
    /** The colour of its light, like one taken from a picture. */
    colour?: string;
    /** A number in its words turns like a counter when it changes, past every one between. Anything else still goes out of focus. See `Changing`. */
    changes?: boolean;
    /** One with its neighbour in a `Group`, or pulled away from it, or held between the two. */
    connected?: boolean | number;
    /** What it is one with while `connected`, when that is not the nearest. */
    from?: HTMLElement;
    /** It has flowed back into what it is `connected` with. */
    onjoin?: () => void;
    /** Goes there: a real link, that opens in a new tab like any other. */
    href?: string;
    /** Sends the form it stands in. */
    submit?: boolean;
    /** The id of the form it sends, when it stands outside it. */
    form?: string;
    /** `Cell`s that come up next to it when it is pressed. */
    menu?: Snippet;
    /** What it opens, when that is not its own `menu`. */
    opens?: 'menu' | 'dialog';
    /** Whether what it opens is open. An arrow as its icon turns along. */
    open?: boolean;
    /** The way its arrow points, with `left` as its icon. It turns there when that changes, like the way back that says where the page will go. */
    points?: 'left' | 'down' | 'right' | 'up';
    /** The id of what it opens, when that is on the page. */
    controls?: string;
    /** Without this, `href`, `submit` or `menu` it is a badge: it says something and cannot be pressed. */
    onclick?: (event: MouseEvent) => void;
  } = $props();
  let element = $state<HTMLElement>();
  const line = useLine();
  const disabled = $derived(mine || line?.disabled || undefined);
  const opener = useOpener(() => ({ label, menu, element })), inside = useInside();
  const now = $derived<Says>({ ...(pressed && whenOn), ...(busy && whenBusy) });
  const says = $derived(now.label ?? label), picture = $derived(sign ? undefined : now.icon ?? icon);
  const isOpen = $derived(menu ? opener.open : open);
  const press = $derived(onclick || menu ? (event: MouseEvent) => {
    onclick?.(event);
    if (menu) opener.toggle();
    // An action in a menu is the end of it. One that switches can be looked at.
    else if (pressed === undefined && !event.defaultPrevented) inside?.close();
  } : undefined);
</script>

<Surface {material} shape={bare ? 'circle' : 'round'} size={size === 'large' ? 'row' : size === 'small' ? 'small' : 'control'} fit={!wide && !bare} leads={!!picture && !bare} label={bare ? says : undefined} hint={hint ?? (bare ? says : undefined)}
  {pressed} {passed} {disabled} {busy} {danger} tinted={tinted && (danger ? 'danger' : tone ?? true)} {connected} {from} {onjoin} {href} {submit} {form} tells={{ opens: menu ? 'menu' : opens, open: isOpen, controls, named: !!whenOn?.label }} onclick={press} bind:element>
  {#if ends}<Ring {ends} />{/if}
  <span class="middle"><Shimmer on={lit || undefined} colour={colour ?? (tinted && (danger || tone) ? 'var(--highlight)' : undefined)}><Stack across gap={size === 'small' ? 'tight' : 'nest'}>
    {#if sign}<span class="sign" class:own={!disabled && !passed}><Text role={bare ? 'title' : 'body'}>{sign}</Text></span>{/if}
    {#if picture && (bare || !logo)}<Swap what={picture}>{#snippet children(name)}{#if count}<Badge icon={name} {count} />{:else}<Icon {name} {size} {tone} on={pressed} turned={points && name === 'left' ? degrees[points] : isOpen !== undefined && name === 'right' ? isOpen : undefined} />{/if}{/snippet}</Swap>{/if}
    {#if !bare && changes && !logo}<Changing text={says} role={size === 'small' ? 'small' : 'body'} />{:else if !bare}<Swap id={logo ?? says} what={{ logo, says }}>{#snippet children({ logo, says })}{#if logo}<span class="logo"><Logo src={logo} name={says} size="button" /></span>{:else}<Text role={size === 'small' ? 'small' : 'body'}>{says}</Text>{/if}{/snippet}</Swap>{/if}
  </Stack></Shimmer>{#if news}<span class="news"><Dot full /></span>{/if}</span>
</Surface>

<style>
  /* It has colours of its own, like a picture, so it is not ink that steps back, unless it cannot be used or another one is picked. */
  .sign.own { --share: 100%; }
  /* As high as the button lets it, so a small word in it can be read. */
  .logo { display: block; clip-path: inset(calc((var(--size-control-small) - var(--size-control)) / 2)); } /* a glow ends where the button does */
  .news { position: absolute; display: flex; top: calc(var(--space-nest) / -2); right: calc((100% - var(--size-icon) - var(--space-nest)) / 2); }
  .middle { position: relative; display: grid; flex: 1; justify-content: center; min-width: 0; white-space: nowrap; }
</style>
