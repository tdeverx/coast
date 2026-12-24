import type { LayerName, WeatherKind } from '../../../coastal';
import { Talk } from '../../notes/talk.svelte';

/** What the review panel has switched on. The hub is the only one the page itself changes. */
class Review {
  on = $state<Record<LayerName, boolean>>({
    backdrop: true, content: true, stage: false, bar: true, blur: true,
    hub: false, pill: true, player: false, dialog: false, weather: true, dialog: false, menu: false, toast: true,
  });
  /** One of every material, over the page. */
  materials = $state(false);
  /** The frame rate, along the foot of the screen. */
  rate = $state(true);
  /** What falls while the seasonal effects are on: what the time of year brings, unless the panel says otherwise. */
  falls = $state<WeatherKind>([11, 0, 1].includes(new Date().getMonth()) ? 'snow' : 'rain');
  /** What Coast has to say right now. */
  talk = new Talk();
}
export const review = new Review();
