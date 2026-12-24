import type { LayerName } from '../../../coastal';
import { Talk } from '../../notes/talk.svelte';

/** What the review panel has switched on. The hub is the only one the page itself changes. */
class Review {
  on = $state<Record<LayerName, boolean>>({
    backdrop: true, content: true, stage: false, bar: true, blur: true,
    hub: false, pill: true, player: false, dialog: false, menu: false, toast: true,
  });
  /** One of every material, over the page. */
  materials = $state(false);
  /** The frame rate, along the foot of the screen. */
  rate = $state(true);
  /** What Coast has to say right now. */
  talk = new Talk();
}
export const review = new Review();
