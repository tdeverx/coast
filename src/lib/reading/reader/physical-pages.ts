import type { ReadingFormat, ReadingLocation } from '../model';
import type { ReadingLook } from '../look';
import type { Found, Place } from '../pages/book';
import type { PaperTone } from './physical/model';
import type { ReaderOptions } from './engine';
import { openComicArchive, COMIC_PAGE_LIMIT } from './comic-archive';
import { readerLoad } from './load';
import { physicalImage } from './physical-image';
import { remoteComic } from './remote-comic';
import { normalizeComicPages } from './physical/page-layout';
export type PhysicalPages = {
    readonly count: number;
    page(index: number, signal: AbortSignal): Promise<HTMLCanvasElement>;
    location(index: number): ReadingLocation | undefined;
    pageFor(location: ReadingLocation | null): number;
    /** How many pages it has as people count them, which page a face shows, and which face shows a page. */
    readonly total: number;
    number(face: number): number;
    face(number: number): number;
    readonly chapters: { at: number; title: string; level: number }[];
    /** One page, small. */
    still?(number: number, wide: number): Promise<HTMLCanvasElement>;
    text?: TextPages;
    close(): Promise<void> | void;
};
/** What more there is to a book whose words Coast sets itself. How many pages it has is a guess until it is `ready`. */
export type TextPages = {
    readonly tone: PaperTone;
    ready: Promise<void>;
    /** Lays it out anew. */
    set(look: ReadingLook): Promise<void>;
    find(query: string): (Found & { title: string })[];
    /** Marks these words, and says which faces have to be drawn again. */
    mark(found?: Found): number[];
    at(place: Place): ReadingLocation;
    /** Where a press on a face leads, if there is a link under it. */
    link(face: number, u: number, v: number): ReadingLocation | undefined;
};
/** The pages people count in a book whose pages are fixed in its file. */
export const fixedPages = (pages: Pick<PhysicalPages, 'location' | 'pageFor'>, format: Exclude<ReadingFormat, 'epub'>, total: number): Pick<PhysicalPages, 'total' | 'number' | 'face' | 'chapters'> => ({
    total,
    number(face) {
        for (let at = Math.max(0, face); at >= 0; at--) {
          const location = pages.location(at);
          if (location && location.format !== 'epub')
            return location.page;
        }
        return 1;
    },
    face: number => pages.pageFor({ format, page: Math.min(total, Math.max(1, Math.round(number))), total }) - 1,
    chapters: [],
});
export async function physicalPages(options: ReaderOptions): Promise<PhysicalPages> {
    const { source, format, signal } = options;
    signal.throwIfAborted();
    if (format === 'epub')
        return (await import('./physical-epub')).physicalEpubPages(options);
    if (format === 'pdf')
        return (await import('./physical-pdf')).physicalPdfPages(options);
    const remote = options.manifest ? await remoteComic(options.manifest, signal, options.progress) : undefined;
    if (remote && remote.manifest.format !== format)
        throw new Error('This reading edition changed.');
    const archive = remote ? undefined : await openComicArchive(source, format, signal, options.progress);
    const total = remote ? remote.manifest.pages.length : archive!.entries.length;
    try {
        if (!total)
            throw new Error('No readable images were found in this comic.');
        if (!remote)
            options.progress?.({ phase: 'inspect', loaded: 0, total });
        const pages = await normalizeComicPages({
            count: total,
            async dimensions(index: number, pageSignal: AbortSignal) {
                if (remote)
                    return remote.manifest.pages[index];
                const entry = archive!.entries[index];
                if (!entry || entry.size > COMIC_PAGE_LIMIT)
                    throw new Error('This comic page is too large.');
                const owner = AbortSignal.any([signal, pageSignal]);
                return physicalImage(await readerLoad(archive!.read(entry.index, owner), owner), owner, true);
            },
            async page(index: number, pageSignal: AbortSignal) {
                const owner = AbortSignal.any([signal, pageSignal]);
                if (remote)
                    return physicalImage(await remote.read(index, owner), owner);
                const entry = archive!.entries[index];
                if (!entry || entry.size > COMIC_PAGE_LIMIT)
                    throw new Error('This comic page is too large.');
                const blob = await readerLoad(archive!.read(entry.index, owner), owner);
                return physicalImage(blob, owner);
            },
            close: () => archive?.close(),
        }, signal, { sanitizeOddPages: options.sanitizeOddPages, onProgress: (loaded, total) => {
                if (!remote)
                    options.progress?.({ phase: 'inspect', loaded, total });
            } });
        const faces: Pick<PhysicalPages, 'location' | 'pageFor'> = {
            location(index) {
                const original = pages.sourcePage(index);
                return original === undefined ? undefined : { format, page: options.sanitizeOddPages !== false && index === pages.count - 1 ? total : original + 1, total };
            },
            pageFor(location) {
                return location?.format === format ? pages.physicalPage(location.page - 1) + 1 : 1;
            },
        };
        return { ...pages, ...faces, ...fixedPages(faces, format, total) };
    }
    catch (cause) {
        await archive?.close();
        throw cause;
    }
}
