<!-- One day of a run: as narrow as a closed slice, and as wide as a wide card of its height once it is pointed at. -->
<script lang="ts">
  import { Icon, Text, pointed, useAnswer, useMotion } from './kit';
  let { day, short, name, art, today = false, open = false, onpoint, onclick }: { day: string; short: string; name: string; art?: string; today?: boolean; open?: boolean; onpoint: (is: boolean) => void; onclick: () => void } = $props();
  const { share, focus } = useMotion(), answer = useAnswer(() => !!art || today, () => false);
</script>
<div class="day" class:free={!art && !today} class:today={today && !art} {@attach (node) => pointed(node, onpoint)} {@attach share('--open', () => open && !!art, 'push')} {@attach share('--near', () => answer.steps > 0, 'carry')}>
  <button type="button" aria-label="{day}, {name}" disabled={!art && !today} {onclick} onfocus={() => onpoint(true)} onblur={() => onpoint(false)} {@attach answer.watch}>{#if art}<img src={art} alt="" draggable="false" />{:else if today}<Icon name="plus" />{:else}<span class="dot"></span>{/if}</button>
  <div class="under"><div class="short" {@attach focus(() => !(open && !!art), 'push')}><Text quiet>{short}</Text></div>{#if art}<div class="words" {@attach focus(() => open, 'push')}><Text lines={1}>{name}</Text><Text role="small" quiet lines={1}>{day}</Text></div>{/if}</div>
</div>
<style>
  /* by hand: a wide card of this height, as in tokens.css */
  .day { --open: 0; --near: 0; --high: var(--height-rows); --long: calc(var(--high) * 16 / 9); flex: none; display: grid; gap: var(--space-nest); width: calc(var(--height-row) + var(--open) * (var(--long) - var(--height-row))); }
  .free { width: var(--space-edge); }
  .today { width: var(--high); }
  button { position: relative; display: grid; place-items: center; width: 100%; height: var(--high); padding: 0; border: 0; background: none; color: inherit; overflow: hidden; cursor: pointer; }
  .free > button { cursor: default; }
  /* Today is still open, so only its outline is there. */
  .today > button { border: var(--size-line) dashed color-mix(in srgb, var(--ink) calc(var(--opacity-line) + var(--near) * (100% - var(--opacity-line))), transparent); border-radius: var(--radius-round); }
  .dot { width: var(--space-nest); height: var(--space-nest); border-radius: var(--radius-round); background: color-mix(in srgb, var(--ink) var(--opacity-line), transparent); }
  img { position: absolute; top: 0; left: calc(100% / 2); translate: calc(-100% / 2); height: 100%; width: var(--long); max-width: none; object-fit: cover; }
  .under { display: grid; width: 0; min-width: 100%; }
  .under > * { grid-area: 1 / 1; width: 0; min-width: 100%; opacity: 0; visibility: hidden; }
  .short { display: grid; justify-items: center; }

</style>
