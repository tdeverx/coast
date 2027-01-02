import {
  browserDiagnosticLevels,
  diagnosticLevels,
  correlationId,
  enabled,
  type DiagnosticEvent,
  type DiagnosticLevel,
  safeFields,
} from '#lib/diagnostics.js';
export let browserCorrelationId = '';
let level: DiagnosticLevel = 'info';
let sent = 0,
  routineSent = 0,
  windowStarted = 0;
export function diagnosticHeaders(): Record<string, string> {
  try {
    browserCorrelationId ||= correlationId();
    return { 'x-coast-correlation-id': browserCorrelationId };
  } catch {
    return {};
  }
}
export function receiveDiagnosticLevel(response: Response) {
  try {
    const value = response.headers.get('x-coast-diagnostic-level');
    if (diagnosticLevels.includes(value as DiagnosticLevel)) level = value as DiagnosticLevel;
  } catch {
    /* Leave the last known level. */
  }
}
export function browserDiagnostic(event: DiagnosticEvent, fields: Record<string, unknown> = {}) {
  try {
    // The invitation surface has no account diagnostics endpoint.
    if (typeof location !== 'undefined' && /^\/share\/?$/.test(location.pathname)) return;
    if (!Object.hasOwn(browserDiagnosticLevels, event)) return;
    const severity = browserDiagnosticLevels[event as keyof typeof browserDiagnosticLevels];
    if (!enabled(severity, level)) return;
    if (Date.now() - windowStarted > 60_000) {
      sent = routineSent = 0;
      windowStarted = Date.now();
    }
    // Keep capacity for failures even during sustained playback at Trace.
    if (sent >= 50 || severity !== 'error' && routineSent >= 40) return;
    sent++;
    if (severity !== 'error') routineSent++;
    void fetch('/api/v1/diagnostics', {
      method: 'POST',
      headers: { ...diagnosticHeaders(), 'content-type': 'application/json' },
      body: JSON.stringify({ event, fields: safeFields(fields) }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    /* Reporting never interrupts playback. */
  }
}
/** Which kind of page it is, by the first part of its address and never more of it. */
const pageKind = () => typeof location === 'undefined' ? undefined : location.pathname.split('/')[1] || undefined;
/** Where in Coast's own built files it went wrong. An address of anything else says nothing, and neither does the message: it may hold what someone typed or watches. */
const codePlace = (text: unknown) => typeof text === 'string' ? /\/_app\/immutable\/([\w./-]+\.js:\d+:\d+)/.exec(text)?.[1] : undefined;
const describe = (cause: unknown, place?: string) => ({
  browserError: cause instanceof Error ? cause.name : undefined,
  codePlace: codePlace(cause instanceof Error ? cause.stack : undefined) ?? codePlace(place),
  operation: pageKind(),
});

/** Glass went away. Says why, on which kind of page, how long it had been there, and what the page held on the graphics card. */
export const glassStopped = ({ why, cards, bytes, stood, cause }: { why: 'taken' | 'refused' | 'broken'; cards: number; bytes: number; stood: number; cause?: unknown }) =>
  browserDiagnostic('browser.glass-stopped', { ...describe(cause), glassStop: why, graphicsCards: cards, graphicsBytes: bytes, uptimeMs: stood });

export function installBrowserDiagnostics() {
  let stopped = false, pending = false;
  let imageWindowStarted = -Infinity;
  const controller = new AbortController();
  const onError = (event: Event) => {
    // A picture drawn inside an SVG calls itself `image`, in small letters.
    const tag = event.target instanceof Element ? event.target.tagName.toUpperCase() : '';
    if (tag === 'IMG' || tag === 'IMAGE') {
      // Cards can repeat the same artwork many times. Reserve the error budget
      // for application failures and emit at most one image warning per minute.
      const now = performance.now();
      if (now - imageWindowStarted < 60_000) return;
      imageWindowStarted = now;
      browserDiagnostic('browser.image-failed', { browserSource: 'image' });
      return;
    }
    const browserSource = tag === 'SCRIPT' ? 'script' : tag === 'LINK' ? 'style'
      : tag === 'VIDEO' || tag === 'AUDIO' ? 'media' : tag ? 'resource' : 'runtime';
    const thrown = !tag && typeof ErrorEvent !== 'undefined' && event instanceof ErrorEvent ? event : undefined;
    // The browser says so when a size changed again while sizes were being answered, and tells the rest with the next frame. Nothing is broken.
    if (thrown && !thrown.error && thrown.message.startsWith('ResizeObserver loop')) return;
    browserDiagnostic('browser.error', { failure: 'unexpected', browserSource,
      ...describe(thrown?.error, thrown && `${thrown.filename}:${thrown.lineno}:${thrown.colno}`) });
  };
  const onRejection = (event: PromiseRejectionEvent) => browserDiagnostic('browser.rejection', {
    failure: 'unexpected', browserSource: 'promise', ...describe(event.reason),
  });
  window.addEventListener('error', onError, true);
  window.addEventListener('unhandledrejection', onRejection);
  const refresh = () => {
    if (stopped || document.hidden || pending) return;
    pending = true;
    void fetch('/api/v1/diagnostics', { headers: diagnosticHeaders(), signal: controller.signal })
      .then(response => { if (!stopped) receiveDiagnosticLevel(response); })
      .catch(() => {})
      .finally(() => { pending = false; });
  };
  const visible = () => { if (!document.hidden) refresh(); };
  document.addEventListener('visibilitychange', visible);
  refresh();
  const timer = setInterval(refresh, 30_000);
  return () => {
    stopped = true;
    controller.abort();
    clearInterval(timer);
    document.removeEventListener('visibilitychange', visible);
    window.removeEventListener('error', onError, true);
    window.removeEventListener('unhandledrejection', onRejection);
  };
}
