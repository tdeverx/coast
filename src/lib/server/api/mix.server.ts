import * as v from 'valibot';
import { mixChoices, mixCommand, mixOf } from '#lib/mix/service.server.js';
import { readJsonBody } from '#lib/server/security/request-body.js';

const page = v.pipe(v.optional(v.string(), '1'), v.toNumber(), v.integer(), v.minValue(1), v.maxValue(500));
const words = v.pipe(v.optional(v.string(), ''), v.trim(), v.maxLength(200));

/** Someone's own mix. Who asks is always the one who is signed in. Nothing for an address there is none of. */
export async function handleMix(viewer: string, path: string[], request: Request, params: URLSearchParams): Promise<unknown> {
  const [, what] = path;
  if (!what) return request.method === 'GET' ? mixOf(viewer) : request.method === 'POST' ? mixCommand(viewer, await readJsonBody(request)) : undefined;
  if (what === 'choices' && request.method === 'GET') return mixChoices(viewer, v.parse(page, params.get('page') ?? undefined), v.parse(words, params.get('q') ?? undefined));
}
