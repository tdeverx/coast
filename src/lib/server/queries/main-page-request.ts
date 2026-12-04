import { mainPageDestination } from '#lib/actions.js';
import { classifyFailure, logDiagnostic } from '../diagnostics';

/** Stream the unfiltered destination on a main-page handoff. Direct visits and
 * same-page refreshes keep their server-rendered results and error status. */
export function isMainPageRequest(event: { isDataRequest: boolean; request: Request; url: URL }) {
  if (!event.isDataRequest) return false;
  const { url, request } = event;
  for (const key of url.searchParams.keys()) {
    if (key !== 'view' && key !== 'surface') return false;
  }
  const referrer = request.headers.get('referer');
  if (!referrer || !URL.canParse(referrer)) return false;
  const from = new URL(referrer);
  return from.origin === url.origin && !!mainPageDestination(from.pathname, url.pathname);
}

/** A failed chunk can arrive before the client mounts. Send a retryable empty
 * result, keeping the cause in the server's normal redacted diagnostics. */
export function streamMainPage<T>(read: Promise<T>, signal?: AbortSignal): Promise<T | null> {
  return read.catch(cause => {
    if (!signal?.aborted) void logDiagnostic('error', 'application.failed', { failure: classifyFailure(cause) });
    return null;
  });
}
