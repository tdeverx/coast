// The requests that wait, and what someone has not watched yet. Made up.
import { from, type Title } from '../for-you/media';

const film = (id: string) => from(0).find((title) => title.id === id)!;
export type Held = { id: string; title: Title; who: string; why: string };

export class Queue {
  held = $state.raw<Held[]>([
    { id: 'low', title: film('low-sun'), who: 'june', why: 'waits for quota, about Sunday' },
    { id: 'under', title: film('understory'), who: 'pip', why: 'has 4 titles to start' },
    { id: 'paper', title: film('paper-astronomers'), who: 'rowan', why: 'waits for quota, about Sunday' },
    { id: 'tide', title: film('hollow-tide'), who: 'rowan', why: 'waits for quota, about Tuesday' },
  ]);
  /** What nobody watched, and how many days there are to say something. */
  quiet = $state.raw<{ id: string; title: Title; who: string; days: number }[]>([{ id: 'glass', title: film('glasshouse-nine'), who: 'rowan', days: 3 }, { id: 'ember', title: film('emberline'), who: 'june', days: 14 }]);
  drop(id: string) { this.held = this.held.filter((one) => one.id !== id); }
  settle(id: string) { this.quiet = this.quiet.filter((one) => one.id !== id); }
  /** Before the one its owner asked for just before it. */
  sooner(id: string) {
    const at = this.held.findIndex((one) => one.id === id), before = this.held.findLastIndex((one, i) => i < at && one.who === this.held[at].who);
    if (before < 0) return;
    const next = [...this.held];
    // Its turn changes, not when that turn is.
    [next[before], next[at]] = [{ ...next[at], why: next[before].why }, { ...next[before], why: next[at].why }];
    this.held = next;
  }
  first = (id: string) => this.held.find((one) => one.who === this.held.find((one) => one.id === id)?.who)?.id === id;
}
