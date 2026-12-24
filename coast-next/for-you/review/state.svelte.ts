import type { LayerName } from '../../../coastal';

/** What the review panel has switched on. The hub is the only one the page itself changes. */
class Review {
  on = $state<Record<LayerName, boolean>>({
    backdrop: true, content: true, stage: false, bar: true, blur: true,
    hub: false, pill: true, player: false, dialog: false, menu: false, toast: false,
  });
  /** One of every material, over the page. */
  materials = $state(false);
  /** The frame rate, along the foot of the screen. */
  rate = $state(true);
}
export const review = new Review();
