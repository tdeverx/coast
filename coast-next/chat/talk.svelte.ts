// What friends say and feel while a film plays, all made up. They answer you, and now and then they start.
import { untrack } from 'svelte';
import type { ChatLine, Felt, Who } from '../../coastal';

/** Which of the friends says it, however many there are. */
type Said = [friend: number, text: string];
const starts: Said[][] = [
  [[1, 'Wait, who lit the lamp?'], [1, 'Nobody’s supposed to be up there']],
  [[2, 'I knew it']],
  [[0, 'Pause in ten? I need a drink']],
  [[2, 'That shot of the harbour, though'], [0, 'I want it on my wall']],
  [[1, 'If the dog doesn’t make it I’m leaving this party and never speaking to whoever picked this']],
];
const answers: Said[] = [[0, 'Ha, exactly'], [1, 'Shh, watch this bit'], [2, 'No spoilers!'], [1, 'Same']];
const signs = ['😂', '😮', '❤️', '🔥', '👏'];

export class Talk {
  lines = $state.raw<ChatLine[]>([]);
  felt = $state.raw<Felt[]>([]);
  #next = 0; #start = 0; #answer = 0;
  #waits = new Set<ReturnType<typeof setTimeout>>();
  /** Friends start by themselves every now and then, unless they are asked to be quiet. */
  alive = $state(true);
  #tick: ReturnType<typeof setInterval> | undefined;

  /** `friends` is who is in the party. Without anyone there is nothing to say. */
  constructor(private friends: () => Who[]) {}
  /** A party begins, with what was said before you came in. */
  begin() {
    this.stop();
    this.felt = [];
    this.lines = untrack(() => [{ id: `said-${this.#next++}`, from: this.#who(0), text: 'Everyone in?' }, { id: `said-${this.#next++}`, text: 'Here, with snacks' }, { id: `said-${this.#next++}`, from: this.#who(2), text: 'Lights off then', signs: [{ sign: '👏', count: 2 }] }]);
    this.#tick = setInterval(() => { if (this.alive && !document.hidden) this.speak(); }, 14_000);
  }
  #who(at: number) { const all = this.friends(); return all[at % all.length]; }

  #later(seconds: number, act: () => void) { const wait = setTimeout(() => { this.#waits.delete(wait); act(); }, seconds * 1000); this.#waits.add(wait); }
  #say(text: string, friend?: number) { const from = friend === undefined ? undefined : this.#who(friend); if (friend === undefined || from) this.lines = [...this.lines, { id: `said-${this.#next++}`, text, from }]; }
  #feel(sign: string, from?: Felt['from']) { this.felt = [...this.felt, { id: `felt-${this.#next++}`, sign, from }]; }

  speak = () => starts[this.#start++ % starts.length]!.forEach((said, i) => this.#later(i * 1.3, () => this.#say(said[1], said[0])));
  cheer = () => { const sign = signs[this.#start++ % signs.length]!; [0, 1, 2, 1].forEach((friend, i) => this.#later(i * 0.22, () => this.#feel(i === 2 ? '😮' : sign, this.#who(friend)))); };
  send = (text: string) => {
    this.#say(text);
    const id = this.lines.at(-1)!.id;
    this.#later(1.4, () => this.#stick(id, '❤️'));
    this.#later(2.3, () => { const [friend, words] = answers[this.#answer++ % answers.length]!; this.#say(words, friend); });
  };
  react = (sign: string, line?: ChatLine) => { if (line) this.#stick(line.id, sign); else { this.#feel(sign); this.#later(0.9, () => this.#feel(sign, this.#who(2))); } };
  #stick(id: string, sign: string) {
    this.lines = this.lines.map((line) => {
      if (line.id !== id) return line;
      const had = line.signs ?? [];
      return { ...line, signs: had.some((one) => one.sign === sign) ? had.map((one) => (one.sign === sign ? { ...one, count: one.count + 1 } : one)) : [...had, { sign, count: 1 }] };
    });
  }
  gone = ({ id }: Felt) => { this.felt = this.felt.filter((one) => one.id !== id); };
  stop() { clearInterval(this.#tick); this.#waits.forEach(clearTimeout); this.#waits.clear(); }
}
