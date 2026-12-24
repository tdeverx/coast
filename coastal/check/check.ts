// The strict check. `bun run check` fails on anything outside the system, `bun run docs` refreshes the option tables.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { kit, kitFiles, pieces, walk, withOptions } from './pieces';
import { checkFile, tokenNames, type Problem } from './rules';

const args = process.argv.slice(2), problems: Problem[] = [];
const read = (path: string) => readFileSync(path, 'utf8');
const tokens = tokenNames(read(join(kit, 'tokens/tokens.css')));
const approved: string[] = JSON.parse(read(join(kit, 'tokens/approved.json')));

for (const name of tokens) if (!approved.includes(name)) problems.push({ file: 'tokens/tokens.css', line: 0, text: `--${name} is new. It needs a good reason and Taylor's yes, then a line in approved.json` });
for (const name of approved) if (!tokens.includes(name)) problems.push({ file: 'tokens/approved.json', line: 0, text: `--${name} is approved but no longer exists` });

for (const file of kitFiles()) {
  if (!/\.(svelte|css|ts)$/.test(file) || /\/(tokens|check|docs|fonts)\//.test(file)) continue;
  problems.push(...checkFile(relative(kit, file), read(file), 'kit', new Set(tokens)));
}

const index = read(join(kit, 'index.ts'));
for (const piece of pieces()) {
  if (!index.includes(`./${piece.file}'`)) problems.push({ file: piece.file, line: 0, text: 'is not exported from index.ts' });
  const doc = existsSync(piece.usage) ? read(piece.usage) : '';
  const fresh = withOptions(doc, piece), shown = relative(kit, piece.usage);
  if (args.includes('--write') && doc !== fresh) writeFileSync(piece.usage, fresh);
  else if (!doc) problems.push({ file: shown, line: 0, text: `${piece.name} has no docs` });
  else if (doc !== fresh) problems.push({ file: shown, line: 0, text: `${piece.name} changed and its docs did not. Run bun run docs, then read the usage again` });
  if (!/## Use\s+\S/.test(fresh) || !fresh.includes(`<${piece.name}`)) problems.push({ file: shown, line: 0, text: 'needs a "## Use" part with an example' });
}

// Anything built on the kit: bun check/check.ts ../coast-next/for-you
for (const page of args.filter((arg) => !arg.startsWith('--'))) for (const file of walk(resolve(page))) {
  if (/\.(svelte|css|ts)$/.test(file)) problems.push(...checkFile(relative(process.cwd(), file), read(file), 'page', new Set(tokens)));
}

for (const { file, line, text } of problems) console.error(`${file}${line ? `:${line}` : ''}  ${text}`);
console.log(problems.length ? `${problems.length} outside the system` : 'Everything is in the system');
process.exitCode = problems.length ? 1 : 0;
