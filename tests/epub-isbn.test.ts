import { expect, test } from 'bun:test';
import { epubIsbns, normalizedIsbn, packageIsbns } from '../src/lib/reading/epub-isbn.server';
import { container, epub, packageFile, zip } from './support/epub';

const isbn = '9780000000002';
const plain = `<dc:identifier id="id">${isbn}</dc:identifier>`;

async function inspect(file: Uint8Array) {
  const reads: number[] = [];
  const isbns = await epubIsbns({
    async tail(length) {
      const start = Math.max(0, file.length - length);
      reads.push(file.length - start);
      return { bytes: file.subarray(start), start, size: file.length };
    },
    async range(start, length) {
      expect(start >= 0 && start + length <= file.length).toBe(true);
      reads.push(length);
      return file.subarray(start, start + length);
    },
  });
  return { isbns, reads };
}

test('a plain ISBN in the package file is found without reading the chapters', async () => {
  const large = await inspect(epub(plain, 3 * 1024 ** 2));
  expect(large.isbns).toEqual([isbn]);
  expect(large.reads).toHaveLength(3);
  expect(large.reads.reduce((sum, length) => sum + length, 0)).toBeLessThan(80_000);
  const small = await inspect(epub(plain));
  expect(small.isbns).toEqual([isbn]);
  expect(small.reads).toHaveLength(1);
});

test('stored files, archive comments and a long directory are read', async () => {
  const files = [
    { name: 'META-INF/container.xml', text: container, stored: true },
    { name: 'OEBPS/content.opf', text: packageFile(plain), stored: true },
  ];
  expect((await inspect(zip(files, 'a comment'))).isbns).toEqual([isbn]);
  const many = Array.from({ length: 1500 }, (_, index) => ({ name: `OEBPS/images/picture-${index}.jpg`, text: 'x' }));
  const long = await inspect(zip([...files, ...many]));
  expect(long.isbns).toEqual([isbn]);
  expect(long.reads).toHaveLength(4);
});

test('damaged and unusual archives name no ISBN and never throw', async () => {
  const good = epub(plain);
  const end = good.length - 22;
  const changed = (change: (copy: Buffer) => void) => {
    const copy = Buffer.from(good);
    change(copy);
    return copy;
  };
  const broken = [
    Buffer.alloc(0),
    Buffer.from('not a zip'),
    good.subarray(0, -1),
    changed(copy => copy.writeUInt32LE(0xffffffff, end + 16)),
    changed(copy => copy.writeUInt16LE(0xffff, end + 10)),
    changed(copy => copy.writeUInt16LE(1, end + 4)),
    changed(copy => copy.writeUInt32LE(5, end + 12)),
    changed(copy => copy.fill(0xff, 70, end - 250)),
    zip([{ name: 'META-INF/container.xml', text: container }]),
    zip([{ name: 'META-INF/container.xml', text: '<container/>' }]),
    zip([
      { name: 'META-INF/container.xml', text: container },
      { name: 'OEBPS/content.opf', text: packageFile(plain) + ' '.repeat(3 * 1024 ** 2) },
    ]),
  ];
  for (const file of broken) expect((await inspect(file)).isbns).toEqual([]);
  for (let length = 0; length < good.length; length += 7) {
    expect((await inspect(good.subarray(0, length))).isbns).toEqual([]);
  }
});

test('a file that claims a small size cannot unpack into a large one', async () => {
  const file = zip([
    { name: 'META-INF/container.xml', text: container },
    { name: 'OEBPS/content.opf', text: packageFile(plain) + ' '.repeat(3 * 1024 ** 2) },
  ]);
  const entry = file.lastIndexOf('OEBPS/content.opf') - 46;
  file.writeUInt32LE(1000, entry + 24);
  expect((await inspect(file)).isbns).toEqual([]);
});

test('a failed read reaches the caller', async () => {
  const failure = new Error('offline');
  await expect(epubIsbns({ tail: async () => { throw failure; }, range: async () => new Uint8Array() })).rejects.toBe(failure);
});

test('only real ISBNs are taken from the identifiers', () => {
  const found = (identifiers: string) => packageIsbns(packageFile(identifiers));
  expect(found('<dc:identifier opf:scheme="ISBN">978-0-00-000000-2</dc:identifier>')).toEqual([isbn]);
  expect(found('<dc:identifier>urn:isbn:9780000000002</dc:identifier>')).toEqual([isbn]);
  expect(found("<dc:identifier opf:scheme='isbn'>0-00-000000-0</dc:identifier>")).toEqual([isbn]);
  expect(found('<dc:identifier>0000000000</dc:identifier>')).toEqual([]);
  expect(found('<dc:identifier>9780000000003</dc:identifier>')).toEqual([]);
  expect(found('<dc:identifier>4006381333931</dc:identifier>')).toEqual([]);
  expect(found('<dc:identifier>urn:uuid:00000000-0000-4000-8000-000000000000</dc:identifier>')).toEqual([]);
  expect(found(`<!-- ${plain} --><dc:source>${isbn}</dc:source>`)).toEqual([]);
  expect(found(plain + '<dc:identifier opf:scheme="ISBN">0000000000</dc:identifier>')).toEqual([isbn]);
});

test('ISBN check digits are verified', () => {
  expect(normalizedIsbn('9791000000008', false)).toBe('9791000000008');
  expect(normalizedIsbn('9791000000009', false)).toBeNull();
  expect(normalizedIsbn('000000006X', true)).toBe('9780000000064');
  expect(normalizedIsbn('000000006X', false)).toBeNull();
  expect(normalizedIsbn('0000000061', true)).toBeNull();
});
