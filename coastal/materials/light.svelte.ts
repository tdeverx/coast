// What fills the screen is as light as paper. All glass keeps a shade in it then, so the words on it can still be read, wherever it stands.
import { untrack } from 'svelte';
let many = $state(0);
export const light = {
  get on() { return many > 0; },
  /** For as long as it is there. Gives back what ends it. */
  stand() { many = untrack(() => many) + 1; return () => { many = untrack(() => many) - 1; }; },
};
