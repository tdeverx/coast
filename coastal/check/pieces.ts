import { readdirSync, readFileSync } from 'node:fs';
import { basename, join, relative } from 'node:path';
import ts from 'typescript';

export const kit = join(import.meta.dirname, '..');
/** Vendored renderer: its own project with its own rules. */
const vendored = join(kit, 'materials/liquid-glass');

export function walk(folder: string, skip: string[] = []): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    if (skip.includes(path) || entry.name === 'node_modules' || entry.name.startsWith('.')) return [];
    return entry.isDirectory() ? walk(path, skip) : [path];
  });
}
/** Shows every piece. A page like any other: it only arranges them. */
export const reference = join(kit, 'reference');
export const kitFiles = () => walk(kit, [vendored, reference]);

export type Option = { name: string; type: string; required: boolean; fallback: string; note: string };
export type Piece = { name: string; file: string; about: string; options: Option[]; usage: string };

const flat = (text: string) => text.replace(/\s+/g, ' ').trim();

/** Reads a piece's options straight from its own $props() line. */
export function readPiece(file: string): Piece {
  const raw = readFileSync(file, 'utf8');
  const about = flat(raw.match(/^<!--([\s\S]*?)-->/)?.[1] ?? '');
  const script = [...raw.matchAll(/<script lang="ts"(?: generics="[^"]*")?>([\s\S]*?)<\/script>/g)].map((match) => match[1]).join('\n');
  const source = ts.createSourceFile(file, script, ts.ScriptTarget.Latest, true);
  const options: Option[] = [];
  const members = (type: ts.TypeNode, defaults: Map<string, string>): void => {
    if (ts.isIntersectionTypeNode(type)) return type.types.forEach((part) => members(part, defaults));
    if (!ts.isTypeLiteralNode(type)) {
      options.push({ name: '…', type: flat(type.getText()), required: false, fallback: '', note: '' });
      return;
    }
    for (const member of type.members) {
      if (!ts.isPropertySignature(member) || !member.type) continue;
      const name = member.name.getText();
      const comment = ts.getJSDocCommentsAndTags(member).map((doc) => ('comment' in doc && typeof doc.comment === 'string' ? doc.comment : '')).join(' ');
      options.push({ name, type: flat(member.type.getText()), required: !member.questionToken, fallback: defaults.get(name) ?? '', note: flat(comment) });
    }
  };
  const visit = (node: ts.Node): void => {
    if (ts.isVariableDeclaration(node) && node.initializer?.getText() === '$props()' && node.type && ts.isObjectBindingPattern(node.name)) {
      members(node.type, new Map(node.name.elements.filter((item) => item.initializer).map((item) => [item.name.getText(), item.initializer!.getText()])));
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return { name: basename(file, '.svelte'), file: relative(kit, file), about, options, usage: join(kit, 'docs', `${basename(file, '.svelte')}.md`) };
}
/** What `Graph` can be drawn as is a part of `Graph`, and its docs say all of them. */
export const pieces = () => kitFiles().filter((file) => file.endsWith('.svelte') && !relative(kit, file).startsWith('graphs/')).map(readPiece);

const open = '<!-- options: written by `bun run docs`, from the piece itself -->', close = '<!-- /options -->';
const cell = (text: string) => text.replaceAll('|', '\\|');

export function optionsTable(piece: Piece): string {
  const rows = piece.options.map((option) =>
    `| \`${option.name}\` | \`${cell(option.type)}\` | ${option.required ? 'required' : option.fallback ? `\`${cell(option.fallback)}\`` : ''} | ${cell(option.note)} |`);
  return [open, '', piece.about, '', ...(rows.length ? ['| Option | Takes | Default | |', '| --- | --- | --- | --- |', ...rows] : ['No options.']), '', close].join('\n');
}
/** Puts the current options into a page of docs, leaving the hand-written part alone. */
export function withOptions(doc: string, piece: Piece): string {
  const start = doc.indexOf(open), end = doc.indexOf(close);
  if (start < 0 || end < 0) return `# ${piece.name}\n\n${optionsTable(piece)}\n\n${doc.trim()}\n`;
  return doc.slice(0, start) + optionsTable(piece) + doc.slice(end + close.length);
}
