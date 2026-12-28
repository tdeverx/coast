// What a search finds in Backstage: everything in it, and every single setting, each with the thing to open.
import type { TileContent } from '../../coastal';
import { server } from '../settings/server';
import { connected } from '../settings/services';
import type { Stage } from './stage.svelte';

/** `to` goes to `stage.open`. */
export type Found = TileContent & { to: string };
const every = [...server.flatMap(({ groups }) => groups).flatMap(({ id, settings }) => settings.map((setting) => ({ group: id, setting }))), ...connected.flatMap(({ id, groups }) => groups.flatMap(({ settings }) => settings.map((setting) => ({ group: `service/${id}`, setting }))))];
export const findIn = (stage: Stage, words: string): Found[] => {
  const text = words.trim().toLowerCase();
  if (!text) return [];
  const has = (words: string) => ` ${words.toLowerCase()}`.includes(` ${text}`);
  const things = stage.all.filter(({ name, id }) => has(name) && !id.startsWith('stream')).slice(0, 6).map(({ id, name, icon, art, says, shape }): Found => ({ id: `found-${id}`, to: id, label: name, line: says, icon, fit: 'row', art, shape: shape === 'circle' ? 'circle' : undefined }));
  const settings = every.filter(({ setting }) => has(`${setting.label} ${setting.also}`)).slice(0, 6).flatMap(({ group, setting }): Found[] => { const one = stage.all.find(({ id, of }) => id === group || of?.includes(group)); return one ? [{ id: `set-${setting.id}`, to: one.id, label: setting.label, line: one.name, icon: setting.icon, fit: 'row' }] : []; });
  return [...things, ...settings];
};
