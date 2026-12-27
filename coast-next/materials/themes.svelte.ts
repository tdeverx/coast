import type { Theme } from '../../coastal';
import type { Values } from '../settings/list.svelte';
import { slots } from '../../src/next/settings/slots';
import { Themes } from '../../src/next/settings/themes.svelte';
import { finishOf } from './finishes';

export type { Themes };
/** The app's themes over the settings of these pages: the materials are lines in them, so the search sets them too. Nothing is kept between visits. */
export const themesOf = (settings: Values) => new Themes({
  get theme(): Theme { const { now } = settings; return { primary: finishOf(now, 'primary'), secondary: finishOf(now, 'secondary'), controls: finishOf(now, 'controls') }; },
  put(theme) {
    for (const { id } of slots) {
      const { kind, ...rest } = theme[id];
      settings.now[id] = kind;
      for (const [part, value] of Object.entries(rest)) settings.now[`${id}-${part}`] = value;
    }
  },
});
