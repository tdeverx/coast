import { crc32, deflateRawSync } from 'node:zlib';

export interface ZipFile {
  name: string;
  text: string | Uint8Array;
  stored?: boolean;
  localExtra?: number;
}

/** A small ZIP with the same layout an EPUB has. */
export function zip(files: ZipFile[], comment = '') {
  const parts: Buffer[] = [];
  const directory: Buffer[] = [];
  let offset = 0;
  for (const file of files) {
    const content = Buffer.from(file.text as Uint8Array);
    const data = file.stored ? content : deflateRawSync(content);
    const name = Buffer.from(file.name);
    const extra = Buffer.alloc(file.localExtra ?? 0);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(file.stored ? 0 : 8, 8);
    local.writeUInt32LE(crc32(content), 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(content.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(extra.length, 28);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0);
    local.copy(entry, 10, 8, 28);
    entry.writeUInt16LE(name.length, 28);
    entry.writeUInt32LE(offset, 42);
    directory.push(entry, name);
    parts.push(local, name, extra, data);
    offset += local.length + name.length + extra.length + data.length;
  }
  const central = Buffer.concat(directory);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(central.length, 12);
  end.writeUInt32LE(offset, 16);
  end.writeUInt16LE(Buffer.byteLength(comment), 20);
  return Buffer.concat([...parts, central, end, Buffer.from(comment)]);
}

export const container = `<?xml version="1.0"?><container xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`;

export const packageFile = (identifiers: string) => `<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:opf="http://www.idpf.org/2007/opf">${identifiers}</metadata></package>`;

/** `padding` stands for the chapters and pictures that Coast must not download. */
export function epub(identifiers: string, padding = 0) {
  return zip([
    { name: 'mimetype', text: 'application/epub+zip', stored: true },
    { name: 'META-INF/container.xml', text: container },
    { name: 'OEBPS/content.opf', text: packageFile(identifiers), localExtra: 40 },
    { name: 'OEBPS/chapter.xhtml', text: Buffer.alloc(padding, 'x'), stored: true },
  ]);
}
