// What friends say and feel while a film plays, all made up. They answer you, and now and then they start.
import type { ChatLine, Felt } from '../../coastal';
import { people } from '../hub/people';

const who = (id: string) => { const { name, face } = people.find((one) => one.id === id)!; return { name, art: face }; };
const rowan = who('rowan'), june = who('june'), sol = who('sol');
type Said = Pick<ChatLine, 'from' | 'text'>;
const starts: Said[][] = [
  [{ from: june, text: 'Wait, who lit the lamp?' }, { from: june, text: 'Nobody’s supposed to be up there' }],
  [{ from: sol, text: 'I knew it' }],
  [{ from: rowan, text: 'Pause in ten? I need a drink' }],
  [{ from: sol, text: 'That shot of the harbour, though' }, { from: rowan, text: 'I want it on my wall' }],
  [{ from: june, text: 'If the dog doesn’t make it I’m leaving this party and never speaking to whoever picked this' }],
];
const answers: Said[] = [{ from: rowan, text: 'Ha, exactly' }, { from: june, text: 'Shh, watch this bit' }, { from: sol, text: 'No spoilers!' }, { from: june, text: 'Same' }];
const signs = ['😂', '😮', '❤️', '🔥', '👏'];

export class Talk {
  lines = $state.raw<ChatLine[]>([
    { id: 'a', from: rowan, text: 'Everyone in?' }, { id: 'b', text: 'Here, with snacks' }, { id: 'c', from: sol, text: 'Lights off then', signs: [{ sign: '👏', count: 2 }] },
  ]);
  felt = $state.raw<Felt[]>([]);
  #next = 0; #start = 0; #answer = 0;
  #waits = new Set<ReturnType<typeof setTimeout>>();
  /** Friends start by themselves every now and then, unless they are asked to be quiet. */
  alive = $state(true);
  #tick = setInterval(() => { if (this.alive && !document.hidden) this.speak(); }, 14_000);

  #later(seconds: number, act: () => void) { const wait = setTimeout(() => { this.#waits.delete(wait); act(); }, seconds * 1000); this.#waits.add(wait); }
  #say(said: Said) { this.lines = [...this.lines, { id: `said-${this.#next++}`, ...said }]; }
  #feel(sign: string, from?: Felt['from']) { this.felt = [...this.felt, { id: `felt-${this.#next++}`, sign, from }]; }

  speak = () => starts[this.#start++ % starts.length]!.forEach((said, i) => this.#later(i * 1.3, () => this.#say(said)));
  cheer = () => { const sign = signs[this.#start++ % signs.length]!; [rowan, june, sol, june].forEach((from, i) => this.#later(i * 0.22, () => this.#feel(i === 2 ? '😮' : sign, from))); };
  send = (text: string) => {
    this.#say({ text });
    const id = this.lines.at(-1)!.id;
    this.#later(1.4, () => this.#stick(id, '❤️'));
    this.#later(2.3, () => this.#say(answers[this.#answer++ % answers.length]!));
  };
  react = (sign: string, line?: ChatLine) => { if (line) this.#stick(line.id, sign); else { this.#feel(sign); this.#later(0.9, () => this.#feel(sign, sol)); } };
  #stick(id: string, sign: string) {
    this.lines = this.lines.map((line) => {
      if (line.id !== id) return line;
      const had = line.signs ?? [];
      return { ...line, signs: had.some((one) => one.sign === sign) ? had.map((one) => (one.sign === sign ? { ...one, count: one.count + 1 } : one)) : [...had, { sign, count: 1 }] };
    });
  }
  gone = ({ id }: Felt) => { this.felt = this.felt.filter((one) => one.id !== id); };
  stop() { clearInterval(this.#tick); this.#waits.forEach(clearTimeout); }
}
