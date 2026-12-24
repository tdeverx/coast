import entries from 'virtual:coastal';
import { examples } from './examples';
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
const says = (value: unknown) => (value === true ? 'on' : value === false ? 'off' : String(value));
/** Everything a piece can look like, option by option, straight from its options. */
export function looks(entry: Entry): { title: string; all: Look[] }[] {
  const { base = {}, with: needs = {}, same = [], more = [] } = aboutOf(entry), knobs = (entry.knobs ?? []).filter(({ name }) => !same.includes(name));
  const look = (knob: Knob, value: unknown): Given => ({ ...base, ...needs[knob.name], [knob.name]: value });
  const switches = knobs.filter(({ takes, name }) => takes === 'switch' && !(name in base));
  return [
    { title: switches.length ? 'On or off' : '', all: [{ name: 'Normal', options: base }, ...switches.map((knob) => ({ name: knob.start ? `${knob.name} off` : knob.name, options: look(knob, !knob.start) }))] },
    ...knobs.filter(({ takes }) => takes === 'choice').map((knob) => ({ title: knob.name, all: knob.values.map((value) => ({ name: says(value), options: look(knob, value) })) })),
    ...more.map(({ title, all }) => ({ title, all: Object.entries(all).map(([name, options]) => ({ name, options: { ...base, ...options } })) })),
  ];
}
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
  background = $state('');
  highlight = $state('');
  spaces = $state(false);
  rate = $state(false);
  /** Where it was left, to come back to the same place. */
  last: string | undefined;
  #given = $state<Record<string, Given>>({});

  constructor() { this.read(); }
  /** The address says where it is, so a link leads to a piece. */
  read = () => {
    const next = entries.find(({ id }) => id === location.hash.slice(1));
    if (next?.id === this.at?.id) return;
    this.last = next ? undefined : this.at?.id;
    this.at = next;
    this.panel = next && settable(next) ? 'options' : 'browse';
  };
  get found() {
    const words = this.query.trim().toLowerCase();
    return entries.filter((entry) => !words || `${entry.name} ${entry.folder} ${entry.about}`.toLowerCase().includes(words));
  }
  given = (entry: Entry): Given => ({ ...aboutOf(entry).base, ...this.#given[entry.id] });
  change = (entry: Entry, name: string, value: unknown) => { this.#given[entry.id] = { ...this.#given[entry.id], [name]: value === '' && !(name in (aboutOf(entry).base ?? {})) ? undefined : value }; };
  changed = (entry: Entry) => !!Object.keys(this.#given[entry.id] ?? {}).length;
  reset = (entry: Entry) => { this.#given[entry.id] = {}; };
}
