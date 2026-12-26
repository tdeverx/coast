import { describe, expect, test } from 'bun:test';
import { DOMParser } from '@xmldom/xmldom';
import { words } from '../src/lib/reading/pages/layout';
import { openEpub, inside, type Files } from '../src/lib/reading/pages/epub';

const container = '<?xml version="1.0"?><container xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OPS/book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>';
const pack = `<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>The Lamp</dc:title><dc:creator>A. Keeper</dc:creator></metadata>
<manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="one" href="text/one.xhtml" media-type="application/xhtml+xml"/><item id="two" href="text/two.xhtml" media-type="application/xhtml+xml"/><item id="map" href="art/map.png" media-type="image/png"/></manifest>
<spine><itemref idref="one"/><itemref idref="two"/></spine></package>`;
const page = (body: string) => `<?xml version="1.0"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>x</title></head><body>${body}</body></html>`;
const book: Record<string, string> = {
  'META-INF/container.xml': container, 'OPS/book.opf': pack,
  'OPS/nav.xhtml': page('<nav xmlns:epub="http://www.idpf.org/2007/ops" epub:type="toc"><ol><li><a href="text/one.xhtml">First light</a></li><li><a href="text/two.xhtml#stairs">The stairs</a></li></ol></nav>'),
  'OPS/text/one.xhtml': page('<h1>First light</h1><p>The lamp was <em>old</em> and\n   the sea was   wide.</p><script>alert(1)</script><p>See <a href="two.xhtml#stairs">the stairs</a>.</p>'),
  'OPS/text/two.xhtml': page('<h1>Two</h1><p>Down.</p><p id="stairs">Up the <b>stairs</b> again.</p><p><img src="../art/map.png" alt="A map"/></p>'),
  'OPS/art/map.png': 'png',
};
const files = (all = book): Files => ({ has: (path) => path in all, read: async (path) => { if (!(path in all)) throw new Error('missing'); return new Blob([all[path]!]); } });
const open = (all = book, signal = new AbortController().signal) => openEpub(files(all), { parse: (text, type) => new DOMParser({ onError() {} }).parseFromString(text, type) as never, picture: async () => ({ width: 400, height: 300 }) }, signal);

describe('an EPUB', () => {
  test('says on its outside what it is, and inside has its words without anything that runs', async () => {
    const outside = await open(), { chapters } = await outside.open();
    expect([outside.title, outside.by]).toEqual(['The Lamp', 'A. Keeper']);
    expect(chapters).toHaveLength(2);
    expect(chapters[0]!.text).toContain('The lamp was old and the sea was wide.');
    expect(chapters[0]!.text).not.toContain('alert');
    const { spans, text } = chapters[0]!;
    expect(spans.filter(({ style }) => style.slant).map(({ from, to }) => text.slice(from, to).trim())).toEqual(['old']);
    expect(chapters[1]!.pictures.map(({ href, name }) => [href, name])).toEqual([['OPS/art/map.png', 'A map']]);
  });
  test('its contents lead to the place inside a chapter', async () => {
    const inner = await (await open()).open(), stairs = inner.contents[1]!;
    expect(inner.contents.map(({ title }) => title)).toEqual(['First light', 'The stairs']);
    expect(stairs.chapter).toBe(1);
    expect(inner.chapters[1]!.text.slice(stairs.at)).toStartWith('Up the stairs');
  });
  test('every word has a place that is found again', async () => {
    const inner = await (await open()).open();
    inner.chapters.forEach((one, chapter) => { for (const at of words(one).from) expect(inner.placeOf(inner.cfiOf({ chapter, at }))).toEqual({ chapter, at }); });
  });
  test('a place another reader saved is found, and one that is none is not', async () => {
    const inner = await (await open()).open(), found = inner.placeOf('epubcfi(/6/4!/4/6/1:3)')!;
    expect(inner.chapters[found.chapter]!.text.slice(found.at)).toStartWith('the stairs');
    expect(inner.placeOf('page 3')).toBeUndefined();
  });
  test('without its package it does not open, and stops when it is no longer wanted', async () => {
    const { 'OPS/book.opf': _, ...rest } = book, gone = new AbortController();
    await expect(open(rest)).rejects.toThrow();
    gone.abort();
    await expect(open(book, gone.signal)).rejects.toMatchObject({ name: 'AbortError' });
  });
});
test('a link stays inside the book', () => {
  expect(inside('OPS/text/', '../art/map.png')).toBe('OPS/art/map.png');
  for (const href of ['https://example.com/a.png', '//example.com/a', '/etc/passwd', '../../../a', 'javascript:alert(1)']) expect(inside('OPS/text/', href)).toBeUndefined();
});
