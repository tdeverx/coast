import { isHttpError } from '@sveltejs/kit';
import { classifyFailure, diagnosticErrorCode, logDiagnostic } from '#lib/server/diagnostics/index.js';
import { AppError } from '#lib/server/security/errors.js';
import { plainly, providerApiError } from '#lib/server/security/provider-api-error.js';
import { ProviderHttpError } from '#lib/server/security/provider-fetch.js';

const elsewhere = ['http', 'network', 'timeout', 'local-busy', 'local-queue-timeout'];

/** The answer for a read that needs TMDB and did not get through. Anything else that went wrong is logged as an error, and answered as everywhere in the API. */
export function providerReadFailure(cause: unknown, signal: AbortSignal): Response {
  if (cause instanceof AppError) return Response.json({ error: cause.message, code: cause.code }, { status: plainly(cause.status) });
  if (isHttpError(cause)) return Response.json({ error: cause.body.message, code: 'request_failed' }, { status: cause.status });
  const failure = classifyFailure(cause);
  if (signal.aborted && failure === 'aborted') return new Response(null, { status: 499 });
  const theirs = elsewhere.includes(failure);
  void logDiagnostic(theirs ? 'warn' : 'error', 'application.failed', {
    operation: 'people', stage: 'provider-read', provider: 'tmdb',
    status: cause instanceof ProviderHttpError ? cause.status : undefined, failure, errorCode: diagnosticErrorCode(cause),
  });
  if (cause instanceof ProviderHttpError) {
    const { status, body, headers } = providerApiError(cause);
    return Response.json(body, { status: plainly(status), headers });
  }
  if (!theirs) return Response.json({ error: 'This action could not be completed. Please try again.', code: 'service_unavailable' }, { status: 503 });
  return Response.json({ error: 'TMDB can’t be reached right now. Try again in a moment.', code: 'provider_unavailable' }, { status: 503 });
}
