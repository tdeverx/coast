// The strict check. `bun run check` fails on anything outside the system, `bun run docs` refreshes the option tables.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import * as pictures from '@hugeicons/core-free-icons';
import { centre } from '../elements/centre';
import { centreOf, iconsIn } from './centre';
import { kit, kitFiles, pieces, reference, walk, withOptions } from './pieces';
import { hands } from '../tokens/hands';
import { layers } from '../tokens/layers';
import { drawn, loose, looseWaits } from './numbers';
import { checkFile, greys, idle, iconWeight, sameNames, tokenNames, type Problem } from './rules';

const args = process.argv.slice(2), problems: Problem[] = [];
const read = (path: string) => readFileSync(path, 'utf8');
const tokens = tokenNames(read(join(kit, 'tokens/tokens.css')));
/** What needs Taylor's yes besides the CSS values: every layer, every wait and distance, and every colour that is only for the sky or a tint, and every font someone can pick. */
const named = [...tokens.map((name) => `--${name}`), ...layers.map(({ name }) => `the layer ${name}`), ...hands.map(({ name }) => name), ...[...read(join(kit, 'tokens/sky.ts')).matchAll(/(\w+): '#/g)].map(([, name]) => `the ${name} of Sky`), ...[...read(join(kit, 'tokens/tints.ts')).matchAll(/(\w+): '#/g)].map(([, name]) => `the tint ${name}`), ...[...read(join(kit, 'tokens/words.ts')).matchAll(/^  (\w+): '(?!var)/gm)].map(([, name]) => `the face ${name}`)];
const approved: string[] = JSON.parse(read(join(kit, 'tokens/approved.json')));

/** In use, but still waiting for Taylor: the name and its reason. Said out loud on every run, never passed off as approved. */
const proposed: Record<string, string> = JSON.parse(read(join(kit, 'tokens/proposed.json')));

const yes = (name: string) => approved.includes(name.replace(/^--/, ''));
for (const name of named) if (!yes(name) && !(name in proposed)) problems.push({ file: 'tokens', line: 0, text: `${name} is new. It needs a good reason and Taylor's yes, then a line in approved.json` });
for (const name of Object.keys(proposed)) if (!named.includes(name) || yes(name)) problems.push({ file: 'tokens/proposed.json', line: 0, text: `${name} is no longer waiting, take it out` });
for (const name of approved) if (!named.includes(name) && !named.includes(`--${name}`)) problems.push({ file: 'tokens/approved.json', line: 0, text: `${name} is approved but no longer exists` });

for (const name of greys(read(join(kit, 'tokens/tokens.css')))) problems.push({ file: 'tokens/tokens.css', line: 0, text: `${name} is a solid grey. Use the ink at an opacity, so what is under it can tint it` });

const heavier = iconWeight(read(join(kit, 'tokens/tokens.css')), read(join(kit, 'elements/Icon.svelte')));
if (!(heavier >= 1.1 && heavier <= 1.25)) problems.push({ file: 'elements/Icon.svelte', line: 0, text: `an icon is 10 to 25% heavier than the text beside it, this is ${Math.round((heavier - 1) * 100)}%. Move its stroke-width` });

// Every icon knows where it looks centred in a circle, so nothing that uses one has to.
const icon = read(join(kit, 'elements/Icon.svelte')), centres: Record<string, readonly [number, number] | undefined> = { ...centre }, icons = iconsIn(icon);
for (const [name, picture] of Object.entries(icons)) {
  const [across, down] = centreOf((pictures as unknown as Record<string, Parameters<typeof centreOf>[0]>)[picture]!, Number(/stroke-width:\s*([\d.]+)/.exec(icon)?.[1])), [x, y] = centres[name] ?? [0, 0];
  if (Math.abs(across - x) > 0.05 || Math.abs(down - y) > 0.05) problems.push({ file: 'elements/centre.ts', line: 0, text: `${name} looks centred in a circle at [${across}, ${down}], not at [${x}, ${y}]` });
}
for (const name of Object.keys(centres)) if (!(name in icons)) problems.push({ file: 'elements/centre.ts', line: 0, text: `there is no icon called ${name}` });

for (const file of kitFiles()) {
  if (!/\.(svelte|css|ts)$/.test(file) || /\/(tokens|check|docs|fonts)\//.test(file)) continue;
  problems.push(...checkFile(relative(kit, file), read(file), 'kit', new Set(tokens)));
}

// Every number that is not a token says why it is worked out by hand. `--why` reads them all out.
const byHand: string[] = [], styled = new Map<string, string>();
for (const file of kitFiles()) {
  const name = relative(kit, file);
  if (/^(check|docs|fonts|tokens)\//.test(name)) continue;
  if (/\.(svelte|css|ts)$/.test(name)) styled.set(name, read(file));
  for (const { line, what, why } of styled.has(name) ? loose(name, styled.get(name)!) : []) {
    if (why) byHand.push(`${name}:${line}  ${what}: ${why}`);
    else problems.push({ file: name, line, text: `${what} is a loose number. Take it from tokens/, or say \`by hand:\` and why in a comment above it` });
  }
}
for (const name of Object.keys(drawn)) if (!styled.has(name)) problems.push({ file: 'check/numbers.ts', line: 0, text: `${name} is excused and no longer exists` });
problems.push(...idle(styled, tokens));

problems.push(...sameNames(kitFiles().map((file) => relative(kit, file))));

const index = read(join(kit, 'index.ts')), apart = read(join(kit, 'studio/index.ts'));
for (const piece of pieces()) {
  const optional = piece.file.startsWith('studio/'), tool = optional || piece.file.startsWith('tools/'), shipped = index.includes(`./${piece.file}'`);
  if (shipped === tool) problems.push({ file: piece.file, line: 0, text: tool ? `is ${optional ? 'not for every app' : 'for building only'}, index.ts must not export it` : 'is not exported from index.ts' });
  if (optional && !apart.includes(`./${piece.name}.svelte'`)) problems.push({ file: piece.file, line: 0, text: 'is not exported from studio/index.ts' });
  if (!existsSync(join(reference, 'examples', `${piece.name}.svelte`))) problems.push({ file: `reference/examples/${piece.name}.svelte`, line: 0, text: `${piece.name} has nothing to show in the reference` });
  const doc = existsSync(piece.usage) ? read(piece.usage) : '';
  const fresh = withOptions(doc, piece), shown = relative(kit, piece.usage);
  if (args.includes('--write') && doc !== fresh) writeFileSync(piece.usage, fresh);
  else if (!doc) problems.push({ file: shown, line: 0, text: `${piece.name} has no docs` });
  else if (doc !== fresh) problems.push({ file: shown, line: 0, text: `${piece.name} changed and its docs did not. Run bun run docs, then read the usage again` });
  if (!/## Use\s+\S/.test(fresh) || !fresh.includes(`<${piece.name}`)) problems.push({ file: shown, line: 0, text: 'needs a "## Use" part with an example' });
}

// Anything built on the kit: bun check/check.ts ../coast-next/for-you
for (const page of [reference, ...args.filter((arg) => !arg.startsWith('--'))]) {
  const files = walk(resolve(page));
  problems.push(...sameNames(files.map((file) => relative(process.cwd(), file))));
  for (const file of files) if (/\.(svelte|css|ts)$/.test(file)) {
    const name = relative(process.cwd(), file), text = read(file);
    problems.push(...checkFile(name, text, 'page', new Set(tokens)));
    // Not for demos: they wait on purpose, to pretend there is a server.
    if (args.includes('--waits') && !/\.css$|\.test\.ts$/.test(file)) for (const { line, what, why } of looseWaits(text, file.endsWith('.svelte'))) if (!why) problems.push({ file: name, line, text: `waits ${what} ms of its own. Take \`waits\` or \`lasts\` from coastal, or say \`by hand:\` and why in a comment above it` });
  }
}

for (const { file, line, text } of problems) console.error(`${file}${line ? `:${line}` : ''}  ${text}`);
for (const [name, reason] of Object.entries(proposed)) console.log(`${name} is waiting for Taylor's yes: ${reason}`);
if (args.includes('--why')) for (const one of byHand) console.log(one);
console.log(`${byHand.length} numbers are worked out by hand and say why, bun run why reads them out`);
console.log(problems.length ? `${problems.length} outside the system` : 'Everything is in the system');
process.exitCode = problems.length ? 1 : 0;
