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
/** Seconds from the first letter to a message. */
const WRITES = 2;
const signs = ['😂', '😮', '❤️', '🔥', '👏'];

/** What was said while everyone came in. Below nought it was you. */
const before: [number, string][] = [[1, 'Is it tonight?'], [0, 'It is, at nine'], [-1, 'I will be there'], [2, 'Bringing my blanket'], [1, 'Nobody tell me how it ends'], [0, 'You have seen it twice'], [1, 'Still']];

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
    this.lines = untrack(() => [...before.map(([friend, text]) => ({ id: `said-${this.#next++}`, from: friend < 0 ? undefined : this.#who(friend), text })), { id: `said-${this.#next++}`, from: this.#who(0), text: 'Everyone in?' }, { id: `said-${this.#next++}`, text: 'Here, with snacks' }, { id: `said-${this.#next++}`, from: this.#who(2), text: 'Lights off then', signs: [{ sign: '👏', count: 2, by: [this.#who(0), this.#who(1)] }] }]);
    this.#tick = setInterval(() => { if (this.alive && !document.hidden) this.speak(); }, 14_000);
  }
  #who(at: number) { const all = this.friends(); return all[at % all.length]; }

  #later(seconds: number, act: () => void) { const wait = setTimeout(() => { this.#waits.delete(wait); act(); }, seconds * 1000); this.#waits.add(wait); }
  /** What is being written stays under everything said. */
  #add(line: ChatLine) { const all = this.lines.filter(({ id }) => id !== line.id), at = line.writing ? -1 : all.findIndex(({ writing }) => writing); this.lines = at < 0 ? [...all, line] : [...all.slice(0, at), line, ...all.slice(at)]; return line.id; }
  /** A friend writes for a moment, and then says it. */
  #say(text: string, friend: number) {
    const from = this.#who(friend);
    if (!from) return;
    const id = this.#add({ id: `said-${this.#next++}`, text: '', from, writing: true });
    this.#later(WRITES, () => this.#add({ id, text, from }));
  }
  #feel(sign: string, from?: Felt['from']) { this.felt = [...this.felt, { id: `felt-${this.#next++}`, sign, from }]; }

  speak = () => starts[this.#start++ % starts.length]!.forEach((said, i) => this.#later(i * (WRITES + 0.6), () => this.#say(said[1], said[0])));
  cheer = () => { const sign = signs[this.#start++ % signs.length]!; [0, 1, 2, 1].forEach((friend, i) => this.#later(i * 0.22, () => this.#feel(i === 2 ? '😮' : sign, this.#who(friend)))); };
  send = (text: string) => {
    const id = this.#add({ id: `said-${this.#next++}`, text });
    this.#later(1.4, () => this.#stick(id, '❤️', this.#who(1)));
    this.#later(1.9, () => { const [friend, words] = answers[this.#answer++ % answers.length]!; this.#say(words, friend); });
  };
  react = (sign: string, line?: ChatLine) => { if (line) this.#stick(line.id, sign); else { this.#feel(sign); this.#later(0.9, () => this.#feel(sign, this.#who(2))); } };
  #stick(id: string, sign: string, from?: Who) {
    this.lines = this.lines.map((line) => {
      if (line.id !== id) return line;
      const had = line.signs ?? [];
      return { ...line, signs: had.some((one) => one.sign === sign) ? had.map((one) => (one.sign === sign ? { ...one, count: one.count + 1, by: [...(one.by ?? []), from] } : one)) : [...had, { sign, count: 1, by: [from] }] };
    });
  }
  gone = ({ id }: Felt) => { this.felt = this.felt.filter((one) => one.id !== id); };
  stop() { clearInterval(this.#tick); this.#waits.forEach(clearTimeout); this.#waits.clear(); }
}
