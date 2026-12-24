import type { LayerName } from '../../../coastal';

/** What the review panel has switched on. The hub is the only one the page itself changes. */
class Review {
  on = $state<Record<LayerName, boolean>>({
    backdrop: true, content: true, stage: false, bar: true, blur: true,
    hub: false, player: false, dialog: false, menu: false, toast: false,
  });
}
export const review = new Review();
