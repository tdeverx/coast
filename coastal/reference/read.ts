// Everything the reference shows, read from the kit itself while it is built: the pieces, their options, their docs and the tokens.
// So nothing on it is written twice, and a piece that is new is there by itself.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { kit, pieces, type Option } from '../check/pieces';
import { hands } from '../tokens/hands';
import { layers } from '../tokens/layers';
import { motions } from '../tokens/motion';
import { blocks, plain, type Block } from './markdown';

/** How an option can be set by hand. `made` is for what is made of pieces or does something, which only code can give. */
export type Knob = Option & { takes: 'switch' | 'choice' | 'words' | 'number' | 'icon' | 'made'; values: (string | boolean)[]; start?: string | boolean | number };
export type Value = { name: string; value: string; phone?: string; note?: string };
export type Entry = { id: string; name: string; folder: string; about: string; docs: Block[]; knobs?: Knob[]; values?: Value[]; /** Where it is written, in the kit. */ file?: string; /** The pieces it is made of, and the ones made with it. */ made?: string[]; used?: string[] };

/** The pieces another file brings in, by name. */
export const brings = (text: string) => [...new Set([...text.matchAll(/^\s*import (?!type )[^;]*?['"][^'"]*?([A-Z]\w+)\.svelte['"]/gm)].map((match) => match[1]!))];

const word = /^'([^']*)'$/;
/** The parts of a type like `boolean | 'tight'`, or nothing when it is not a short list of words. */
export function values(type: string): (string | boolean)[] | undefined {
  const parts = type.split('|').map((part) => part.trim()).filter((part) => part && part !== 'undefined');
  if (!parts.length || !parts.every((part) => word.test(part) || part === 'boolean')) return undefined;
  return parts.flatMap((part): (string | boolean)[] => (part === 'boolean' ? [false, true] : [part.match(word)![1]!]));
}
export function knob(option: Option): Knob {
  const given = option.fallback.replace(/^\$bindable\((.*)\)$/, '$1').trim();
  const start = word.test(given) ? given.match(word)![1] : given === 'true' || given === 'false' ? given === 'true' : given && !Number.isNaN(Number(given)) ? Number(given) : undefined;
  const type = option.type.split('|').map((part) => part.trim()).filter((part) => part !== 'undefined').join(' | '), all = values(type) ?? [];
  const takes = type === 'boolean' ? 'switch' : all.length ? 'choice' : type === 'IconName' ? 'icon' : type === 'number' ? 'number' : type === 'string' ? 'words' : 'made';
  return { ...option, takes, values: all, start };
}

const line = /--([\w-]+):\s*([^;]+);(?:[^\S\n]*\/\*\s*(.*?)\s*\*\/)?/g;
const bare = (value: string) => value.replaceAll('var(--font)', '').trim();
/** The token file, group by group, with what each is on a phone. */
export function tokens(css: string): { title: string; values: Value[] }[] {
  const roots = [...css.matchAll(/^:root \{([\s\S]*?)^\}/gm)].map((match) => match[1]!);
  const small = css.match(/@media \(max-width[^{]*\{\s*:root \{([\s\S]*?)\}/)?.[1] ?? '';
  const phone = new Map([...small.matchAll(line)].map(([, name, value]) => [name!, bare(value!)]));
  const read = (part: string) => [...part.matchAll(line)].map(([, name, value, note]) => ({ name: name!, value: bare(value!), phone: phone.get(name!), note }));
  const chosen = roots[0]!.split(/\n\s*\n/).map((part) => ({ title: part.match(/\/\* ([\w ]+)/)?.[1]?.trim() ?? '', values: read(part) }));
  return [...chosen, { title: 'Worked out', values: roots.slice(1).flatMap(read) }].filter(({ values }) => values.length);
}

const folders = ['Guide', 'Elements', 'Layout', 'Materials', 'Effects', 'Charts', 'Tokens', 'Studio', 'Tools'];
export function entries(): Entry[] {
  const file = (path: string) => readFileSync(join(kit, path), 'utf8');
  const all = pieces().sort((a, b) => a.name.localeCompare(b.name)), made = new Map(all.map(({ name, file: path }) => [name, brings(file(path)).filter((other) => other !== name && all.some((piece) => piece.name === other)).sort()]));
  const found: Entry[] = [
    ...tokens(file('tokens/tokens.css')).map(({ title, values }) => ({ id: `tokens-${title.toLowerCase().replaceAll(' ', '-')}`, name: title, folder: 'Tokens', about: '', docs: [], values })),
    ...all.map((piece): Entry => ({
      id: piece.name.toLowerCase(), name: piece.name, folder: folders.find((folder) => piece.file.startsWith(`${folder.toLowerCase()}/`)) ?? 'Tools',
      about: plain(piece.about), docs: blocks(readFileSync(piece.usage, 'utf8').split(/^## Use$/m)[1] ?? ''), knobs: piece.options.map(knob),
      file: piece.file, made: made.get(piece.name), used: all.filter(({ name }) => made.get(name)!.includes(piece.name)).map(({ name }) => name),
    })),
  ];
  // Two kinds of value are not in the CSS, since no CSS may use them.
  found.find(({ id }) => id === 'tokens-motion')?.values?.push(...Object.entries(motions).map(([name, { response, bounce }]) => ({ name, value: `${response}s, bounce ${bounce}` })));
  found.splice(found.findIndex(({ folder }) => folder !== 'Tokens'), 0, { id: 'tokens-layers', name: 'Layers', folder: 'Tokens', about: 'What sits on top of what, from the back of the screen to the front.', docs: [],
    values: layers.map((layer) => ({ name: layer.name, value: 'covers' in layer ? 'Nothing under it can be used' : 'flows' in layer ? 'Scrolls with the page' : '' })) });
  found.splice(found.findIndex(({ folder }) => folder !== 'Tokens'), 0, { id: 'tokens-hands', name: 'Waits and distances', folder: 'Tokens', about: 'How long something waits, how long it is there, and how far a hand goes before it counts. Only for scripts.', docs: [], values: hands.map(({ name, value }) => ({ name: name.slice(4), value })) });
  // A part of the README goes with what it is about, or else stands on its own.
  const [start, ...parts] = file('README.md').split(/^## /m);
  for (const part of [`The kit\n${start!.replace(/^# .*\n/, '')}`, ...parts]) {
    const end = part.indexOf('\n'), name = part.slice(0, end).trim(), docs = blocks(part.slice(end));
    const about = found.find((entry) => entry.folder === 'Tokens' && entry.name === name) ?? found.find((entry) => entry.name === name);
    if (about) about.docs.push(...docs);
    else found.push({ id: `guide-${name.toLowerCase().replaceAll(' ', '-')}`, name, folder: 'Guide', about: '', docs });
  }
  return found.map((entry, i) => ({ entry, i })).sort((a, b) => folders.indexOf(a.entry.folder) - folders.indexOf(b.entry.folder) || a.i - b.i).map(({ entry }) => entry);
}

/** Hands it to the page as `virtual:coastal`. */
export const coastal = () => ({
  name: 'coastal-reference',
  resolveId: (id: string) => (id === 'virtual:coastal' ? '\0virtual:coastal' : undefined),
  load: (id: string) => (id === '\0virtual:coastal' ? `export default ${JSON.stringify(entries())}` : undefined),
  handleHotUpdate({ file, server }: { file: string; server: { restart(): void } }) { if (/\.md$|tokens\.css$/.test(file)) server.restart(); },
});
