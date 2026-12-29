import { audiobooksAlone } from '#lib/audiobooks/query.server.js';
import { libraryTypeEnabled, libraryTypeQuery, libraryTypes, type LibraryTypeSummary } from '#lib/library-types.js';
import { getFeatureConfig } from '#lib/server/features.js';
import { classifyFailure, diagnosticErrorCode, logDiagnostic } from '#lib/server/diagnostics/index.js';
import { libraryContent } from './library-content.js';

/** As many as a wall of posters shows. */
const COVERS = 6;
/** What the menu says about each type. It asks for the very list the type's page shows, so the two never disagree. */
export async function libraryTypeSummaries(userId: string, signal?: AbortSignal): Promise<LibraryTypeSummary[]> {
  const config = await getFeatureConfig(userId);
  return Promise.all(libraryTypes.filter((type) => libraryTypeEnabled(config, type)).map(async (type): Promise<LibraryTypeSummary> => {
    try {
      const [{ items: known, total, failure }, heard] = await Promise.all([libraryContent(userId, new URL(`http://coast/library?${libraryTypeQuery(type)}`), signal), type === 'book' ? audiobooksAlone(userId, COVERS) : undefined]);
      // The page of all books also has what can be heard that is no book Coast knows.
      const items = [...known, ...heard?.items ?? []];
      if (failure && !items.length) return { type };
      return { type, total: total + (heard?.total ?? 0), item: items.find((item) => 'backdrop' in item && item.backdrop) ?? items.find(({ poster }) => poster), covers: items.filter(({ poster }) => poster).slice(0, COVERS) };
    } catch (cause) {
      signal?.throwIfAborted();
      // One source that is away takes only its own number along.
      void logDiagnostic('warn', 'application.failed', { operation: 'library', stage: 'library-page', failure: classifyFailure(cause), errorCode: diagnosticErrorCode(cause) });
      return { type };
    }
  }));
}
