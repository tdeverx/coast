import css from '../../../coastal/tokens/tokens.css?raw';

export type Value = { name: string; value: string; phone?: string; note?: string };
export type Group = { title: string; values: Value[] };

// Read from the token file itself, so this list can never disagree with it.
const [chosen, small] = [css.slice(css.indexOf(':root'), css.indexOf('@media')), css.slice(css.indexOf('@media (max-width'), css.indexOf('@media (prefers'))];
const line = /--([\w-]+):\s*([^;]+);(?:\s*\/\*\s*(.*?)\s*\*\/)?/g;
const phone = Object.fromEntries([...small.matchAll(line)].map(([, name, value]) => [name, value]));

export const groups: Group[] = chosen.split(/\n\s*\n/).map((part) => ({
  title: part.match(/\/\* ([\w ]+)/)?.[1] ?? '',
  values: [...part.matchAll(line)].map(([, name, value, note]) => ({ name, value: value.replaceAll('var(--font)', '').trim(), phone: phone[name]?.replaceAll('var(--font)', '').trim(), note })),
}));
