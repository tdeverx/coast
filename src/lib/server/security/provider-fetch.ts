import { assertJobFeaturePolicy, JobYield } from '#lib/server/queue/execution.js';
import { logDiagnostic, classifyFailure, context, diagnosticRequest, diagnosticErrorCode } from '../diagnostics';
import { traktOAuthError } from '#lib/diagnostics.js';
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { AppError } from './errors';
import { queueProviderRequest, deferProviderRequests, retryAfterSeconds, tmdbReadConcurrency, type DispatchGate } from './request-priority';

export interface ProviderFetchConfig {
  baseUrl: string;
  provider?: 'jellyfin' | 'trakt' | 'tmdb' | 'seerr' | 'igdb' | 'steam' | 'openlibrary' | 'comic-vine' | 'watch-order' | 'discord';
  approved?: boolean;
  allowPrivateNetwork?: boolean;
  allowedPorts?: number[];
  timeoutMs?: number;
  /** Queue admission has its own bound; provider pacing does not consume I/O time. */
  queueTimeoutMs?: number;
  /** Recheck account access after waiting for a provider slot and before sending a request. */
  beforeDispatch?: () => Promise<void | 'job-policy-checked'>;
  maxResponseBytes?: number;
}

function ipv6Number(address: string): bigint {
  let text = address.toLowerCase();
  if (text.includes('.')) {
    const last = text.lastIndexOf(':');
    const bytes = text
      .slice(last + 1)
      .split('.')
      .map(Number);
    text = `${text.slice(0, last)}:${((bytes[0] << 8) | bytes[1]).toString(16)}:${((bytes[2] << 8) | bytes[3]).toString(16)}`;
  }
  const halves = text.split('::');
  const left = halves[0] ? halves[0].split(':') : [];
  const right = halves[1] ? halves[1].split(':') : [];
  const words =
    halves.length === 2
      ? [...left, ...Array(8 - left.length - right.length).fill('0'), ...right]
      : left;
  return words.reduce((n, part) => (n << 16n) | BigInt(`0x${part}`), 0n);
}

/** Private LANs can be explicitly approved; translated addresses must retain their IPv4 restrictions. */
export function isAllowedAddress(address: string, allowPrivate = false): boolean {
  const version = isIP(address);
  if (version === 4) {
    const [a, b, c] = address.split('.').map(Number);
    if (a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168))
      return allowPrivate;
    if (
      a === 0 ||
      a === 127 ||
      a >= 224 ||
      (a === 169 && b === 254) ||
      (a === 100 && b >= 64 && b <= 127)
    )
      return false;
    if (
      (a === 192 && b === 0 && (c === 0 || c === 2)) ||
      (a === 192 && b === 88 && c === 99) ||
      (a === 198 && (b === 18 || b === 19)) ||
      (a === 198 && b === 51 && c === 100) ||
      (a === 203 && b === 0 && c === 113)
    )
      return false;
    return true;
  }
  if (version !== 6 || address.includes('%')) return false;
  const n = ipv6Number(address);
  // DNS64 can synthesize this RFC 6052 well-known prefix for public IPv4
  // providers. Validate the embedded destination, never the translator alone.
  // Private/metadata/loopback targets stay blocked even with LAN approval;
  // network-specific translation prefixes remain untrusted.
  if (n >> 32n === 0x64ff9b0000000000000000n) {
    const v4 = Number(n & 0xffffffffn);
    return isAllowedAddress([v4 >>> 24, (v4 >>> 16) & 255, (v4 >>> 8) & 255, v4 & 255].join('.'), false);
  }
  if (n >> 32n === 0xffffn) {
    const v4 = Number(n & 0xffffffffn);
    return isAllowedAddress(
      [v4 >>> 24, (v4 >>> 16) & 255, (v4 >>> 8) & 255, v4 & 255].join('.'),
      allowPrivate
    );
  }
  if (n >> 121n === 0x7en) return allowPrivate; // fc00::/7 (ULA)
  if (n >> 125n !== 1n) return false; // Only global unicast 2000::/3 otherwise.
  if (
    n >> 112n === 0x2002n ||
    n >> 96n === 0x20010db8n ||
    n >> 105n === 0x20010000000000000000000000000000n >> 105n
  )
    return false;
  return true;
}

export function validateProviderUrl(config: ProviderFetchConfig, path = ''): URL {
  if (!config.approved)
    throw new AppError(403, 'An administrator must approve this service instance.');
  let base: URL;
  try {
    base = new URL(config.baseUrl);
  } catch {
    throw new AppError(400, 'Enter a valid server URL.');
  }
  if (
    !['http:', 'https:'].includes(base.protocol) ||
    base.username ||
    base.password ||
    base.hash ||
    base.search
  )
    throw new AppError(
      400,
      'Service URLs must be HTTP or HTTPS without credentials, queries or fragments.'
    );
  const port = Number(base.port || (base.protocol === 'https:' ? 443 : 80));
  if (!(config.allowedPorts || [80, 443, 8096, 8920, 5055]).includes(port))
    throw new AppError(403, 'This service port is not allowed.');
  // A provider path cannot change the approved origin or escape a configured reverse-proxy prefix.
  const prefix = base.pathname.replace(/\/$/, '');
  const target = new URL(`${base.origin}${prefix}/${path.replace(/^\/+/, '')}`);
  if (target.origin !== base.origin || (prefix && !target.pathname.startsWith(`${prefix}/`)))
    throw new AppError(403, 'The service path is not allowed.');
  return target;
}

function limitedBody(
  body: ReadableStream<Uint8Array>,
  max: number,
  controller: AbortController,
  timeout: number,
  diagnostics: { provider: ProviderFetchConfig['provider']; correlationId?: string; requestId?: string; stream?: boolean; callerSignal?: AbortSignal | null; deadline?: number }
) {
  const reader = body.getReader();
  let bytes = 0;
  let cancelled = false;
  return new ReadableStream<Uint8Array>({
    async pull(output) {
      const timer = setTimeout(
        () => controller.abort(new DOMException('Service response timed out.', 'TimeoutError')),
        diagnostics.deadline === undefined ? timeout : Math.max(0, diagnostics.deadline - Date.now())
      );
      const signal = diagnostics.callerSignal ? AbortSignal.any([controller.signal, diagnostics.callerSignal]) : controller.signal;
      let onAbort: (() => void) | undefined;
      try {
        const aborted = new Promise<never>((_, reject) => {
          onAbort = () => { void reader.cancel(signal.reason).catch(()=>{}); reject(signal.reason); };
          if(signal.aborted) onAbort(); else signal.addEventListener('abort', onAbort, {once:true});
        });
        const result = await Promise.race([reader.read(), aborted]);
        if(signal.aborted)throw signal.reason;
        if (result.done) {
          output.close();
          return;
        }
        bytes += result.value.byteLength;
        if (bytes > max) {
          if (diagnostics.stream) void logDiagnostic(
            'warn',
            'provider.failed',
            { provider: diagnostics.provider, failure: 'validation', stage: 'response-body' },
            diagnostics.correlationId, diagnostics.requestId
          );
          controller.abort();
          await reader.cancel();
          output.error(new Error('Service response exceeded its size limit.'));
          return;
        }
        output.enqueue(result.value);
      } catch (error) {
        const failure = classifyFailure(controller.signal.aborted ? controller.signal.reason : error);
        if (diagnostics.stream) void logDiagnostic(
          cancelled || failure === 'aborted' ? 'debug' : 'warn',
          'provider.failed',
          {
            provider: diagnostics.provider,
            failure,
            stage: 'response-body',
          },
          diagnostics.correlationId, diagnostics.requestId
        );
        output.error(controller.signal.aborted ? controller.signal.reason : error);
      } finally {
        clearTimeout(timer);
        if(onAbort) signal.removeEventListener('abort',onAbort);
      }
    },
    async cancel(reason) {
      cancelled = true;
      controller.abort();
      try { await reader.cancel(reason); }
      catch (error) {
        // Aborting fetch can error its body before cancel settles. A disconnected
        // client has already cancelled this stream; its expected abort is complete.
        if (classifyFailure(error) !== 'aborted') throw error;
      }
    },
  });
}

/** Native DNS/fetch cancellation must not determine whether our deadline settles.
 * A response arriving after its caller leaves no longer has a body consumer. */
async function providerRead<T>(signal: AbortSignal, read: () => Promise<T>, discard?: (value: T) => void | Promise<void>): Promise<T> {
  signal.throwIfAborted();
  const pending = read();
  let onAbort: (() => void) | undefined;
  let accepted = false;
  try {
    const value = await Promise.race([pending, new Promise<never>((_, reject) => {
      onAbort = () => reject(signal.reason);
      signal.addEventListener('abort', onAbort, { once: true });
      if (signal.aborted) onAbort();
    })]);
    signal.throwIfAborted();
    accepted = true;
    return value;
  } finally {
    if (onAbort) signal.removeEventListener('abort', onAbort);
    if (!accepted && discard) void pending.then(discard).catch(() => {});
  }
}

async function providerFetch(
  config: ProviderFetchConfig,
  path: string,
  init: RequestInit = {},
  options: { stream?: boolean; maxBytes?: number } = {},
  dispatch?: DispatchGate
): Promise<Response> {
  const original = validateProviderUrl(config, path);
  const host = original.hostname.replace(/^\[|\]$/g, '');
  const timeout = config.timeoutMs || 15_000;
  const deadline = Date.now() + timeout;
  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(new DOMException('The service did not respond in time.', 'TimeoutError')),
    timeout
  );
  const signal = init.signal
    ? AbortSignal.any([init.signal, controller.signal])
    : controller.signal;
  try {
    const addresses = isIP(host)
      ? [{ address: host, family: isIP(host) }]
      : await providerRead(signal, () => lookup(host, { all: true, verbatim: true }));
    if (
      !addresses.length ||
      addresses.some(({ address }) => !isAllowedAddress(address, config.allowPrivateNetwork))
    )
      throw new AppError(403, 'This service resolves to a restricted network address.');
    const chosen = addresses[0];
    const pinned = new URL(original);
    pinned.hostname = chosen.family === 6 ? `[${chosen.address}]` : chosen.address;
    const headers = new Headers(init.headers);
    headers.set('Host', original.host);
    headers.delete('Cookie');
    headers.delete('Proxy-Authorization');
    const fetchOptions = {
      ...init,
      headers,
      signal,
      redirect: 'manual',
      proxy: false,
      ...(original.protocol === 'https:'
        ? { tls: { serverName: host, rejectUnauthorized: true } }
        : {}),
    };
    // Bun supports proxy:false; bun-types currently omits that value. Never inherit a proxy.
    const send = () => providerRead(signal, () => fetch(pinned, fetchOptions as RequestInit),
      late => late.body?.cancel());
    const response = await (dispatch ? dispatch(signal, send) : send());
    if (response.status >= 300 && response.status < 400 && response.status !== 304) {
      await response.body?.cancel();
      throw new AppError(502, 'The service returned a redirect. Configure its final URL.');
    }
    const max =
      options.maxBytes ||
      (options.stream ? 32 * 1024 ** 3 : config.maxResponseBytes || 8 * 1024 ** 2);
    const declared = Number(response.headers.get('content-length') || 0);
    if (declared > max) {
      await response.body?.cancel();
      throw new AppError(502, 'The service response is too large.');
    }
    return new Response(
      response.body
        ? limitedBody(response.body, max, controller, options.stream ? 30_000 : timeout, {
            provider: config.provider,
            correlationId: context.getStore(),
            requestId: diagnosticRequest.getStore(),
            stream: options.stream,
            callerSignal: init.signal,
            deadline: options.stream ? undefined : deadline,
          })
        : null,
      { status: response.status, statusText: response.statusText, headers: response.headers }
    );
  } catch (error) {
    throw signal.aborted ? signal.reason : error;
  } finally {
    clearTimeout(timer);
  }
}

export class ProviderHttpError extends Error {
  // Provider adapters can inspect small structured denials without serializing
  // upstream bodies into diagnostics or exposing them in error messages.
  #responseBody: unknown;
  get responseBody() { return this.#responseBody; }
  constructor(
    public status: number,
    public retryAfterSeconds: number | null = null,
    responseBody?: unknown,
    public localDeferred = false
  ) {
    super(`The connected service returned HTTP ${status}.`);
    this.name = 'ProviderHttpError';
    this.#responseBody = responseBody;
  }
}

export function createProviderTransport(config: ProviderFetchConfig) {
  return async (path: string, init: RequestInit = {}): Promise<unknown> => {
    const response = await secureProviderFetch(config, path, init);
    if (!response.ok) {
      let body: unknown;
      const token = config.provider === 'trakt' && path === '/oauth/token' && init.method === 'POST';
      const denial = token ? [400, 401, 403].includes(response.status)
        : config.provider !== 'trakt' && response.status === 403;
      if (denial && response.headers.get('content-type')?.toLowerCase().includes('application/json')) {
        // secureProviderFetch has already buffered and bounded this response.
        const bytes = await response.arrayBuffer();
        if (bytes.byteLength <= 16_384) {
          try {
            const parsed = JSON.parse(new TextDecoder().decode(bytes));
            // Never attach the OAuth payload or description to an exception.
            body = token ? traktOAuthError(parsed?.error) : parsed;
          } catch { /* Keep the HTTP failure. */ }
        }
      } else await response.body?.cancel();
      throw new ProviderHttpError(
        response.status,
        retryAfterSeconds(response.headers.get('retry-after')),
        body
      );
    }
    if (response.status === 204 || response.headers.get('content-length') === '0') return null;
    const text = await response.text();
    if (!text.trim()) return null;
    try {
      return JSON.parse(text);
    } catch {
      throw new AppError(502, 'The connected service returned an invalid response.');
    }
  };
}

export async function secureProviderFetch(
  config: ProviderFetchConfig,
  path: string,
  init: RequestInit = {},
  options: { stream?: boolean; maxBytes?: number } = {}
): Promise<Response> {
  const started = performance.now();
  let providerWaitMs: number | undefined;
  let stage = 'provider-queue';
  void logDiagnostic('trace', 'provider.start', {
    provider: config.provider,
    method: init.method || 'GET',
    stream: !!options.stream,
  });
  const tmdbRead = config.provider === 'tmdb' && (init.method ?? 'GET').toUpperCase() === 'GET';
  try {
    const perform = async (dispatch?: DispatchGate) => {
      providerWaitMs = performance.now() - started;
      stage = 'provider-read';
      // The adapter must attest that the live policy and lease were checked
      // at admission. Other transports still perform the separate check.
      const checked = await config.beforeDispatch?.();
      const combined = config.provider==='trakt' || config.provider==='jellyfin';
      if (!combined || checked !== 'job-policy-checked') await assertJobFeaturePolicy(tmdbRead);
      const response = await providerFetch(config, path, init, options, dispatch);
      if (response.status === 429 && (!options.stream || tmdbRead))
        deferProviderRequests(new URL(config.baseUrl).origin,(retryAfterSeconds(response.headers.get('retry-after'))??60)*1000);
      if (options.stream) return response;
      // Buffer the bounded body before releasing the lane.
      stage = 'response-body';
      const bytes = await response.arrayBuffer();
      return new Response([204,205,304].includes(response.status) ? null : bytes, {status:response.status,statusText:response.statusText,headers:response.headers});
    };
    // Reading discovery is human-driven. Conservative Comic Vine pacing stays
    // below its 200-per-resource hourly budget without a second hidden queue.
    const interval = tmdbRead ? 0 : config.provider === 'openlibrary' ? 1100 : config.provider === 'watch-order' ? 1500 : config.provider === 'comic-vine' ? 18_100 : config.provider === 'igdb' ? 260 : ['trakt','steam','tmdb'].includes(config.provider ?? '') ? 250 : 0;
    const response = options.stream && !tmdbRead ? await perform() : await queueProviderRequest(new URL(config.baseUrl).origin,interval,perform,init.signal ?? undefined,config.queueTimeoutMs,tmdbRead?'dispatch':'completion',tmdbRead?tmdbReadConcurrency:1,
      remaining => new ProviderHttpError(429,Math.ceil(remaining/1000),undefined,true));
    const durationMs = performance.now() - started;
    const { status } = response;
    const success = response.ok || status === 304;
    const routine = durationMs < 1000 && (options.stream || status === 304);
    const level = success ? (routine ? 'debug' : 'info') : status === 404 && !options.stream ? 'info' : 'warn';
    void logDiagnostic(level, 'provider.complete', {
      provider: config.provider,
      method: init.method || 'GET',
      status,
      failure: success ? undefined : 'http',
      durationMs, providerWaitMs,
      stream: !!options.stream,
    });
    return response;
  } catch (error) {
    // Policy withdrawal yields before any upstream request; it is worker control flow.
    if (error instanceof JobYield) throw error;
    if(error instanceof ProviderHttpError && error.localDeferred){
      void logDiagnostic('debug','provider.deferred',{provider:config.provider,method:init.method||'GET',
        status:429,stage:'provider-cooldown',durationMs:performance.now()-started});
      throw error;
    }
    const failure = classifyFailure(init.signal?.aborted ? init.signal.reason : error);
    const durationMs = performance.now() - started;
    const status = error instanceof AppError ? error.status : undefined;
    void logDiagnostic(failure === 'aborted' ? 'debug' : 'warn', 'provider.failed', {
      provider: config.provider,
      failure, status, stage, errorCode: diagnosticErrorCode(error),
      providerWaitMs: providerWaitMs ?? (stage === 'provider-queue' ? durationMs : undefined),
      method: init.method || 'GET',
      stream: !!options.stream,
      durationMs,
    });
    throw error;
  }
}
