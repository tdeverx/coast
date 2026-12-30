import { expect, test } from 'bun:test';

/** The same thing to do has the same picture everywhere in the new interface. What a word means can differ from place to place, so only those with one meaning are here. */
const one: Record<string, string> = {
  'Try again': 'retry', 'Username': 'atSign', 'Password': 'key', 'API key': 'key', 'Address': 'globe', 'View history': 'history', 'History': 'history', 'Authenticator app': 'phone',
  'Plan a party': 'party', 'Show more': 'down', 'Remove entry': 'trash', 'Delete': 'trash', 'Take it back': 'trash', 'Disconnect': 'close', 'Decline': 'close', 'Version': 'layers',
  'Keep for later': 'bookmark', 'Watch together': 'party', 'Sign out everywhere': 'logout', 'Edit metadata': 'settings', 'Forget your place': 'rewind',
  'Send to a friend': 'send', 'Remove from history': 'trash', 'More lists': 'down', 'Settings': 'settings', 'Title': 'uppercase', 'Mail server': 'mail', 'Jellyfin account': 'server', 'Playback': 'play',
};

test('the same action has the same icon everywhere in the new interface', async () => {
  const other: string[] = [], seen = new Set<string>();
  for await (const path of new Bun.Glob('src/next/**/*.{svelte,ts}').scan('.')) {
    const text = await Bun.file(path).text();
    const found = [...text.matchAll(/icon="(\w+)" label="([^"]+)"/g)].map(([, icon, label]) => [icon!, label!])
      .concat([...text.matchAll(/label: '([^']+)', icon: '(\w+)'/g)].map(([, label, icon]) => [icon!, label!]));
    for (const [icon, label] of found) if (label! in one) { seen.add(label!); if (one[label!] !== icon) other.push(`${path}: ${label} has ${icon}, not ${one[label!]}`); }
  }
  expect(other).toEqual([]);
  expect(Object.keys(one).filter((label) => !seen.has(label))).toEqual([]);
});
