import entries from 'virtual:coastal';
import { examples } from './examples';
import type { IconName } from '../index';
import { startPattern, type Pattern } from '../tools/pattern';
import type { Entry, Knob } from './read';

type Given = Record<string, unknown>;
export type Look = { name: string; options: Given };
export { entries };
export const folders = [...new Set(entries.map(({ folder }) => folder))];
/** What stands side by side. The guide is only words, so it has pages and nothing to compare. */
export const shown = entries.filter(({ folder }) => folder !== 'Guide');
export const aboutOf = (entry: Entry) => examples[entry.name]?.about ?? {};

/** There is something to try by hand. */
export const settable = (entry: Entry) => !!entry.knobs?.some(({ takes }) => takes !== 'made');
/** A name from the code as words: `onLeave` is On leave. */
export const called = (name: unknown) => { const words = String(name).replace(/([A-Z])/g, ' $1').toLowerCase(); return words[0]!.toUpperCase() + words.slice(1); };
export const says = (value: unknown) => (value === true ? 'On' : value === false ? 'Off' : called(value));
/** What stands in front of an option. The same option has the same icon in every piece. */
const signs: Record<string, IconName> = {
  size: 'ruler', width: 'ruler', reach: 'ruler', gap: 'ruler', pad: 'ruler', min: 'ruler', max: 'ruler', step: 'ruler', shape: 'crop', material: 'layers', role: 'uppercase', tone: 'sparkle', status: 'sparkle', tint: 'sparkle', tinted: 'sparkle', highlight: 'sparkle',
  icon: 'smile', art: 'image', src: 'image', logo: 'image', label: 'uppercase', name: 'uppercase', title: 'uppercase', value: 'lowercase', line: 'subtitles', hint: 'info', placeholder: 'lowercase', count: 'bell', news: 'bell', href: 'link', away: 'external',
  open: 'eye', shown: 'eye', covered: 'eye', disabled: 'close', danger: 'warning', busy: 'refresh', pressed: 'check', on: 'check', play: 'play', sound: 'volume', hold: 'clock', from: 'clock', wait: 'clock', pinned: 'pin', at: 'fullscreen', edge: 'fullscreen', arrows: 'arrow', opens: 'right', long: 'subtitles', quiet: 'moon', shade: 'moon',
};
export const signOf = ({ name, takes }: Knob): IconName => signs[name] ?? ({ switch: 'checklist', choice: 'sliders', words: 'lowercase', number: 'ruler', icon: 'smile', made: 'file' } as const)[takes];
/** Everything a piece can look like, option by option, straight from its options. */
export function looks(entry: Entry): { title: string; all: Look[] }[] {
  const { base = {}, with: needs = {}, same = [], more = [] } = aboutOf(entry), knobs = (entry.knobs ?? []).filter(({ name }) => !same.includes(name));
  const look = (knob: Knob, value: unknown): Given => ({ ...base, ...needs[knob.name], [knob.name]: value });
  const switches = knobs.filter(({ takes, name }) => takes === 'switch' && !(name in base));
  return [
    { title: switches.length ? 'On or off' : '', all: [{ name: 'Normal', options: base }, ...switches.map((knob) => ({ name: knob.start ? `${called(knob.name)} off` : called(knob.name), options: look(knob, !knob.start) }))] },
    ...knobs.filter(({ takes }) => takes === 'choice').map((knob) => ({ title: called(knob.name), all: knob.values.map((value) => ({ name: says(value), options: look(knob, value) })) })),
    ...more.map(({ title, all }) => ({ title: called(title), all: Object.entries(all).map(([name, options]) => ({ name: name[0]!.toUpperCase() + name.slice(1), options: { ...base, ...options } })) })),
  ];
}
/** The looks its options alone do not show, by name, to put it in at once. */
export const ready = (entry: Entry) => (aboutOf(entry).more ?? []).flatMap(({ title, all }) => Object.entries(all).map(([name, options]) => ({ id: `${title}: ${name}`, group: called(title), name: name[0]!.toUpperCase() + name.slice(1), options })));
/** Without the ones it would have anyway. */
const set = (entry: Entry, given: Given) => (entry.knobs ?? []).filter(({ name, start, takes }) => given[name] !== undefined && given[name] !== '' && given[name] !== (start ?? (takes === 'switch' ? false : undefined)));
/** How it is written the way it stands there now. */
export function written(entry: Entry, given: Given): string {
  const parts = set(entry, given).map(({ name }) => { const value = given[name]; return value === true ? ` ${name}` : typeof value === 'string' ? ` ${name}="${value}"` : ` ${name}={${JSON.stringify(value)}}`; });
  return entry.knobs?.some(({ name, required }) => name === 'children' && required) ? `<${entry.name}${parts.join('')}>…</${entry.name}>` : `<${entry.name}${parts.join('')} />`;
}
/** The page that draws one piece on a screen of its own. */
export const screenOf = (name: string, options: Given) => `./screen.html#${name}:${encodeURIComponent(JSON.stringify(options))}`;

export type Panel = 'browse' | 'options' | 'canvas';
export class Reference {
  at = $state.raw<Entry>();
  open = $state(false);
  panel = $state<Panel>('browse');
  query = $state('');
  folder = $state('');
  /** How wide the one in the middle is, in px, once someone says so. */
  width = $state<number>();
  /** One more each time it has to come in anew. */
  again = $state(0);
  /** A title, whose picture is behind it. Without one it is the pattern, or black. */
  background = $state('pattern');
  pattern = $state.raw<Pattern>(startPattern);
  highlight = $state('');
  spaces = $state(false);
  rate = $state(false);
  picking = false;
  /** Where it was left, to come back to the same place. */
  last: string | undefined;
  #ready = $state<Record<string, string>>({});
  #given = $state<Record<string, Given>>({});

  constructor() { this.read(); }
  /** The address says where it is, so a link leads to a piece. */
  read = () => {
    const next = entries.find(({ id }) => id === location.hash.slice(1));
    if (next?.id === this.at?.id) return;
    this.last = next ? undefined : this.at?.id;
    this.at = next;
    this.width = undefined;
    // Picked out of the list it stays there, so you can look at one after the other.
    if (!next || !settable(next)) this.panel = 'browse'; else if (!this.picking) this.panel = 'options';
    this.picking = false;
  };
  get found() {
    const words = this.query.trim().toLowerCase();
    return entries.filter((entry) => (!this.folder || entry.folder === this.folder) && (!words || `${entry.name} ${entry.folder} ${entry.about}`.toLowerCase().includes(words)));
  }
  /** What it starts from: its example, in one of the ready looks if one was picked. */
  #start = (entry: Entry): Given => ({ ...aboutOf(entry).base, ...ready(entry).find(({ id }) => id === this.#ready[entry.id])?.options });
  given = (entry: Entry): Given => ({ ...this.#start(entry), ...this.#given[entry.id] });
  ready = (entry: Entry) => this.#ready[entry.id] ?? '';
  pick = (entry: Entry, id: string) => { this.#ready[entry.id] = id; this.#given[entry.id] = {}; };
  change = (entry: Entry, name: string, value: unknown) => { this.#given[entry.id] = { ...this.#given[entry.id], [name]: value === '' && !(name in this.#start(entry)) ? undefined : value }; };
  changed = (entry: Entry) => !!this.#ready[entry.id] || this.width !== undefined || !!Object.keys(this.#given[entry.id] ?? {}).length;
  reset = (entry: Entry) => { this.pick(entry, ''); this.width = undefined; };
  /** The way back for one option, for as long as it is set to something else than at first. */
  undo = (entry: Entry, { name, start, takes }: Knob) => {
    const first = this.#start(entry)[name] ?? start ?? (takes === 'switch' ? false : ''), given = this.#given[entry.id] ?? {};
    if (!(name in given) || (given[name] ?? '') === first) return undefined;
    return () => { const { [name]: _, ...rest } = given; this.#given[entry.id] = rest; };
  };
}
