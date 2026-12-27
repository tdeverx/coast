import { inflateRawSync } from 'node:zlib';

/** A slice of one file. `start` is where it begins and `size` is the length of the whole file. */
export interface EpubSlice {
  bytes: Uint8Array;
  start: number;
  size: number;
}
/** Reads parts of one file, so a book is never downloaded whole. Failures to read are the reader's to throw. */
export interface EpubReader {
  tail(length: number): Promise<EpubSlice>;
  range(start: number, length: number): Promise<Uint8Array>;
}
interface ZipEntry {
  method: number;
  packed: number;
  unpacked: number;
  offset: number;
}

const endRecordLength = 22;
// The end record can be followed by a comment of at most 65,535 bytes.
const tailLength = endRecordLength + 0xffff;
const directoryLimit = 4 * 1024 ** 2;
const entryLimit = 10_000;
const containerLimit = 64 * 1024;
const packageLimit = 2 * 1024 ** 2;
const localHeaderLength = 30;
// A local header can carry a longer extra field than the directory says.
const localExtraSlack = 1024;
const isbnLimit = 3;

function buffer(bytes: Uint8Array) {
  return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}

/** The central directory's place, or null for ZIP64, split and damaged archives. */
function directoryRange({ bytes, start, size }: EpubSlice) {
  const data = buffer(bytes);
  for (let at = data.length - endRecordLength; at >= 0; at--) {
    if (data.readUInt32LE(at) !== 0x06054b50) continue;
    if (at + endRecordLength + data.readUInt16LE(at + 20) !== data.length) continue;
    const entries = data.readUInt16LE(at + 10);
    const length = data.readUInt32LE(at + 12);
    const offset = data.readUInt32LE(at + 16);
    const split = data.readUInt32LE(at + 4) !== 0 || data.readUInt16LE(at + 8) !== entries;
    if (split || !entries || entries > entryLimit || length > directoryLimit) return null;
    if (start + data.length !== size || offset + length > start + at) return null;
    return { entries, length, offset };
  }
  return null;
}

function directoryEntries(bytes: Uint8Array, count: number) {
  const data = buffer(bytes);
  const entries = new Map<string, ZipEntry>();
  let at = 0;
  for (let index = 0; index < count; index++) {
    if (at + 46 > data.length || data.readUInt32LE(at) !== 0x02014b50) return null;
    const nameEnd = at + 46 + data.readUInt16LE(at + 28);
    const next = nameEnd + data.readUInt16LE(at + 30) + data.readUInt16LE(at + 32);
    if (next > data.length) return null;
    const name = data.toString('utf8', at + 46, nameEnd);
    const encrypted = (data.readUInt16LE(at + 8) & 1) === 1;
    if (!encrypted && !entries.has(name)) {
      entries.set(name, {
        method: data.readUInt16LE(at + 10),
        packed: data.readUInt32LE(at + 20),
        unpacked: data.readUInt32LE(at + 24),
        offset: data.readUInt32LE(at + 42),
      });
    }
    at = next;
  }
  return entries;
}

/** One stored or deflated text file, given the bytes from its local header onwards. */
function entryText(bytes: Uint8Array, entry: ZipEntry, limit: number) {
  const data = buffer(bytes);
  if (data.length < localHeaderLength || data.readUInt32LE(0) !== 0x04034b50) return null;
  const begin = localHeaderLength + data.readUInt16LE(26) + data.readUInt16LE(28);
  if (begin + entry.packed > data.length) return null;
  const packed = data.subarray(begin, begin + entry.packed);
  let content: Uint8Array;
  try {
    content = entry.method === 0 ? packed : inflateRawSync(packed, { maxOutputLength: limit });
  } catch {
    return null;
  }
  if (content.length !== entry.unpacked) return null;
  const encoding = content[0] === 0xff && content[1] === 0xfe ? 'utf-16le'
    : content[0] === 0xfe && content[1] === 0xff ? 'utf-16be' : 'utf-8';
  return new TextDecoder(encoding).decode(content);
}

function withoutComments(xml: string) {
  let kept = '';
  let from = 0;
  while (true) {
    const open = xml.indexOf('<!--', from);
    if (open < 0) return kept + xml.slice(from);
    kept += xml.slice(from, open);
    const close = xml.indexOf('-->', open + 4);
    if (close < 0) return kept;
    from = close + 3;
  }
}

function attribute(attributes: string, name: string) {
  const match = new RegExp(`(?:^|[\\s:])${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i').exec(attributes);
  return match ? match[1] ?? match[2] : null;
}

function packagePath(container: string) {
  const root = /<(?:[\w.-]{1,50}:)?rootfile\s([^>]{1,2000})>/i.exec(withoutComments(container));
  const path = root && attribute(root[1], 'full-path');
  return path ? path.replaceAll('&apos;', "'").replaceAll('&quot;', '"').replaceAll('&amp;', '&') : null;
}

function isbn13CheckDigit(digits: string) {
  let sum = 0;
  for (let index = 0; index < 12; index++) sum += Number(digits[index]) * (index % 2 ? 3 : 1);
  return String((10 - sum % 10) % 10);
}

/** A valid ISBN as 13 digits. Ten digits count only when the book itself calls them an ISBN. */
export function normalizedIsbn(value: string, labelled: boolean) {
  const digits = value.replace(/[\s-]/g, '').toUpperCase();
  if (/^97[89][0-9]{10}$/.test(digits)) return isbn13CheckDigit(digits) === digits[12] ? digits : null;
  if (!labelled || !/^[0-9]{9}[0-9X]$/.test(digits)) return null;
  let sum = 0;
  for (let index = 0; index < 10; index++) sum += (digits[index] === 'X' ? 10 : Number(digits[index])) * (10 - index);
  if (sum % 11) return null;
  const converted = `978${digits.slice(0, 9)}`;
  return converted + isbn13CheckDigit(converted);
}

/** ISBNs named by the package file's `dc:identifier` values, in file order. */
export function packageIsbns(xml: string) {
  const isbns = new Set<string>();
  const identifiers = /<(?:[\w.-]{1,50}:)?identifier(\s[^>]{0,2000})?>([^<]{1,200})</gi;
  for (const [, attributes = '', value] of withoutComments(xml).matchAll(identifiers)) {
    const prefix = /^\s*(?:urn:)?isbn(?:-?1[03])?[\s:]*/i.exec(value)?.[0] ?? '';
    const labelled = !!prefix || /^isbn/i.test(attribute(attributes, 'scheme')?.trim() ?? '');
    const isbn = normalizedIsbn(value.slice(prefix.length), labelled);
    if (isbn) isbns.add(isbn);
    if (isbns.size === isbnLimit) break;
  }
  return [...isbns];
}

/** Reads only the ZIP directory, the container file and the package file.
 * Anything unusual or damaged means the book names no ISBN. */
export async function epubIsbns(reader: EpubReader): Promise<string[]> {
  const tail = await reader.tail(tailLength);
  const directory = directoryRange(tail);
  if (!directory) return [];
  const read = async (start: number, length: number) => {
    const from = start - tail.start;
    if (from >= 0 && from + length <= tail.bytes.length) return tail.bytes.subarray(from, from + length);
    return reader.range(start, length);
  };
  const entries = directoryEntries(await read(directory.offset, directory.length), directory.entries);
  const text = async (name: string, limit: number) => {
    const entry = entries?.get(name);
    if (!entry || ![0, 8].includes(entry.method)) return null;
    if (!entry.packed || entry.packed > limit || entry.unpacked > limit) return null;
    const available = directory.offset - entry.offset;
    const wanted = localHeaderLength + Buffer.byteLength(name) + localExtraSlack + entry.packed;
    if (available < localHeaderLength) return null;
    return entryText(await read(entry.offset, Math.min(available, wanted)), entry, limit);
  };
  const container = await text('META-INF/container.xml', containerLimit);
  const path = container && packagePath(container);
  const content = path ? await text(path, packageLimit) : null;
  return content ? packageIsbns(content) : [];
}
