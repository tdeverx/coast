// Puts the pictures the real emails carry into src/lib/server/mail/pictures.ts, as large as a card shows them on a sharp screen. draw.mjs runs it: node coast-next/emails/pack.mjs
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

const art = join(import.meta.dirname, 'art'), made = [];
const put = (name, from, ...how) => made.push(`  '${name}': '${execFileSync('convert', [join(art, from), '-strip', ...how]).toString('base64')}',`);
for (const [way, end] of [['day', '-day'], ['night', '']]) {
  for (const sky of ['dawn', 'dusk', 'night', 'clear', 'overcast']) put(`${sky}-${way}`, `${sky}-fading${end}.jpg`, '-resize', '880x', '-quality', '80', '-sampling-factor', '4:2:0', 'jpg:-');
  put(`ticket-${way}`, `dawn-ticket${end}.jpg`, '-quality', '80', 'jpg:-');
  put(`mark-${way}`, way === 'day' ? 'mark-dark.png' : 'mark.png', '-resize', '60x60', 'png:-');
}
writeFileSync(join(import.meta.dirname, '../../src/lib/server/mail/pictures.ts'), `/** The pictures in Coast's emails. Made by coast-next/emails/pack.mjs, not by hand. They are in the code because an email carries them itself. */\nexport const pictures = {\n${made.join('\n')}\n} as const;\n`);
