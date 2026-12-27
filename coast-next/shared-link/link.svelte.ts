// The one design: a page and one side beside it, for every moment a link has. What someone does in one moment is still there in the next.
import type { Face } from '../../coastal';
import { people } from '../hub/people';

export type Moment = 'sent' | 'tonight' | 'after' | 'coast' | 'closed' | 'wrong' | 'full' | 'failed';
/** by hand: long enough before it starts to look round first, and how soon the others are ready once you are in */
const BEFORE = 42 * 60 + 10, READY = 3;
/** Whoever has no picture gets one of these, and another one with every press. */
const drawn = people.filter(({ id, face }) => face && !['rowan', 'june'].includes(id)).slice(0, 8);

export class SharedLink {
  /** The side is open. It opens by itself when it asks for something: a name, or what they thought. */
  open = $state(false);
  name = $state('');
  /** Which picture. The first one is unlike the two who are already there. */
  at = $state(1);
  /** You said you will be there. */
  joined = $state(false);
  ready = $state(false);
  /** It was watched with the others, so there is a ticket to keep. */
  together = $state(false);
  stars = $state(0);
  felt = $state<string>();
  back = $state('');
  sent = $state(false);
  left = $state(BEFORE);
  readonly you = $derived<Face>({ name: this.name.trim() || 'You', art: drawn[this.at % drawn.length]?.face });
  readonly answered = $derived(!!this.stars || !!this.felt || !!this.back.trim());

  /** Another moment, from its start. */
  begin(moment: Moment) {
    this.open = moment === 'tonight' || moment === 'after';
    this.joined = this.ready = this.sent = false;
    this.stars = 0; this.felt = undefined; this.back = ''; this.left = BEFORE;
    if (moment !== 'after') this.together = false;
  }
  join = () => { this.joined = true; setTimeout(() => { if (this.joined) this.ready = true; }, READY * 1000); };
  other = () => { this.at += 1; };
}
