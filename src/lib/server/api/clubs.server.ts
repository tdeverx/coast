import * as v from 'valibot';
import { chatInClub, clubChat, editChat, unchat } from '#lib/clubs/chat.server.js';
import { clubCommand, clubPage, clubsOf, nearBy, startClub } from '#lib/clubs/service.server.js';
import { clubWords, editInClub, feelInClub, sayInClub, unsayInClub } from '#lib/clubs/words.server.js';
import { readJsonBody } from '#lib/server/security/request-body.js';

const uuid = v.pipe(v.string(), v.uuid());
/** How many pages back from now, so that what was read stays while more comes. by hand: far more than anyone scrolls */
const pages = v.pipe(v.optional(v.string(), '1'), v.toNumber(), v.integer(), v.minValue(1), v.maxValue(50));

/** A club, and all that is said in it. Who asks is always the one who is signed in. Nothing for an address there is none of. */
export async function handleClubs(viewer: string, path: string[], request: Request, params: URLSearchParams): Promise<unknown> {
  const { method, signal } = request, [, club, what, one] = path, body = () => readJsonBody(request);
  if (!club) return method === 'GET' ? clubsOf(viewer, signal) : method === 'POST' ? startClub(viewer, await body()) : undefined;
  if (club === 'near') return method === 'GET' && !what ? nearBy(viewer, params.get('name')) : undefined;
  const id = v.parse(uuid, club), many = () => v.parse(pages, params.get('pages') ?? undefined);
  if (!what) return method === 'GET' ? clubPage(viewer, id, many(), signal) : method === 'POST' ? clubCommand(viewer, id, await body()) : undefined;
  if (what === 'feel') return method === 'POST' && !one ? feelInClub(viewer, id, await body()) : undefined;
  if (what !== 'words' && what !== 'chat') return;
  const words = what === 'words';
  if (!one) {
    if (method === 'GET') return words ? clubWords(viewer, id, v.parse(uuid, params.get('track')), many(), signal) : clubChat(viewer, id, many());
    return method === 'POST' ? (words ? sayInClub : chatInClub)(viewer, id, await body()) : undefined;
  }
  const line = v.parse(uuid, one);
  if (method === 'PATCH') return (words ? editInClub : editChat)(viewer, id, line, await body());
  if (method === 'DELETE') return (words ? unsayInClub : unchat)(viewer, id, line);
}
