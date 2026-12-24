// Made-up people. Their faces are drawings and their pictures the demo's own art.
import type { ComponentProps } from 'svelte';
import type { Person, Switcher } from '../../coastal';
import { from } from '../for-you/media';

const files = import.meta.glob('./faces/*.svg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const art = (id: string) => from(0).find((title) => title.id === id)?.tall;
const person = (name: string, line: string, picture?: string, lock = false): Person => {
  const id = name.toLowerCase();
  return { id, name, line, lock, face: files[`./faces/${id}.svg`], art: picture && art(picture) };
};
export const people = [
  person('Morgan', 'Owner', 'saltglass', true),
  person('Rowan', 'Linked', 'kestrel-station', true),
  person('Pip', 'Managed', 'glasshouse-nine'),
  person('June', 'Managed', 'low-sun', true),
  person('Sol', 'Managed', 'winterkeep'),
  person('Backstage', 'Server'),
];
/** The page is about whoever is in use, so it starts somewhere else for each. */
export const start: Record<string, number> = { morgan: 0, rowan: 5, pip: 9, june: 10, sol: 11, backstage: 3 };
/** Open: friends can join whatever you are watching, without an invite. */
export const statuses = [
  { value: 'open', label: 'Open', tone: 'info' },
  { value: 'online', label: 'Online', tone: 'success' }, { value: 'away', label: 'Away', tone: 'warning' },
  { value: 'busy', label: 'Busy', tone: 'danger' }, { value: 'invisible', label: 'Invisible' },
] satisfies ComponentProps<typeof Switcher>['statuses'];
/** Any four digits will do here, except four zeros, to see a wrong one. */
export const unlock = async (_id: string, digits: string) => {
  await new Promise((done) => setTimeout(done, 300));
  return digits !== '0000';
};
