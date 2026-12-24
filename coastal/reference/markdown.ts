/** The few shapes the kit's docs are written in. */
export type Block =
  | { kind: 'words' | 'heading' | 'code'; text: string }
  | { kind: 'list'; items: string[] }
  | { kind: 'table'; head: string[]; rows: string[][] };

/** Without the marks: a page shows the words, and the names in them are names either way. */
export const plain = (text: string) => text.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1').replace(/^[-*] /, '').trim();
/** Not at a `|` that is part of what a cell says. */
const cells = (line: string) => line.trim().slice(1, -1).split(/(?<!\\)\|/).map((cell) => plain(cell.trim().replaceAll('\\|', '|')));

export function blocks(text: string): Block[] {
  const found: Block[] = [], lines = text.split('\n');
  for (let i = 0; i < lines.length;) {
    const line = lines[i]!;
    if (!line.trim()) { i += 1; continue; }
    const take = (while_: (line: string) => boolean) => { const from = i; while (i < lines.length && while_(lines[i]!)) i += 1; return lines.slice(from, i); };
    if (line.startsWith('```')) {
      i += 1;
      const code = take((next) => !next.startsWith('```'));
      i += 1;
      found.push({ kind: 'code', text: code.join('\n') });
    } else if (line.startsWith('#')) { found.push({ kind: 'heading', text: plain(line.replace(/^#+\s*/, '')) }); i += 1; }
    else if (/^([-*]|\d+\.) /.test(line)) {
      const items: string[] = [];
      for (const part of take((next) => !!next.trim())) if (/^([-*]|\d+\.) /.test(part)) items.push(part.replace(/^([-*]|\d+\.) /, '')); else items[items.length - 1] += ` ${part.trim()}`;
      found.push({ kind: 'list', items: items.map(plain) });
    } else if (line.startsWith('|')) {
      const [head, , ...rows] = take((next) => next.startsWith('|')).map(cells);
      found.push({ kind: 'table', head: head!, rows });
    } else found.push({ kind: 'words', text: plain(take((next) => !!next.trim() && !/^(```|#|\||[-*] )/.test(next)).join(' ')) });
  }
  return found;
}
