// Made-up people. Their faces are drawings.
import type { Person } from '../../coastal';

const files = import.meta.glob('./faces/*.svg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const person = (name: string, line: string, lock = false): Person => {
  const id = name.toLowerCase();
  return { id, name, line, lock, face: files[`./faces/${id}.svg`] };
};
export const people = [
  person('Morgan', 'Owner', true),
  person('Rowan', 'Linked', true),
  person('Pip', 'Managed'),
  person('June', 'Managed', true),
  person('Sol', 'Managed'),
  person('Backstage', 'Server'),
];
/** The page is about whoever is in use, so it starts somewhere else for each. */
export const start: Record<string, number> = { morgan: 0, rowan: 5, pip: 9, june: 10, sol: 11, backstage: 3 };
/** Any four digits will do here, except four zeros, to see a wrong one. */
export const unlock = async (_id: string, digits: string) => {
  await new Promise((done) => setTimeout(done, 300));
  return digits !== '0000';
};
