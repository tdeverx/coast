import { restartPlaylist } from '#lib/core/lists/sequence.server.js';

import * as v from 'valibot';
import { AppError } from '#lib/server/security/errors.js';
import * as lists from '#lib/core/lists/service.server.js';
import { userLists } from '#lib/server/queries/lists.js';
import { deleteListWithExports } from '#lib/sync/trakt-lists.server.js';
import { uuid, type ApiContext } from './context.server';

export async function handleLists(context: ApiContext): Promise<Response | undefined> {
 const { uid, path, method, body } = context;
 let result: unknown;
 if (path[0] === 'lists') {
      if (path.length === 1 && method === 'GET') result = { lists: await userLists(uid) };
      else if (path[1] === 'summaries' && path.length === 2 && method === 'GET')
        result = { lists: await lists.getLists(uid) };
      else if (path.length === 1 && method === 'POST')
        result = await lists.createList(uid, body as Parameters<typeof lists.createList>[1]);
      else if (path.length === 2 && method === 'PATCH')
        result = await lists.updateList(
          uid,
          uuid(path[1]),
          body as Parameters<typeof lists.updateList>[2]
        );
      else if (path.length === 2 && method === 'DELETE')
        result = await deleteListWithExports(uid, uuid(path[1]));
      else if (path[2] === 'playback' && method === 'POST') {
        const list = await lists.getListHeader(uid, uuid(path[1]));
        if (!list.playbackStartedAt || body.restart === true) await restartPlaylist(uid, list.id);
        result = { ok: true };
      } else if (path[2] === 'items' && method === 'POST')
        result = await lists.addListItem(
          uid,
          uuid(path[1]),
          uuid(body.mediaId),
          body.restorePosition as number | undefined
        );
      else if (path[2] === 'items' && method === 'DELETE')
        result = await lists.removeListItem(uid, uuid(path[1]), uuid(body.entryId));
      else if (path[2] === 'order' && method === 'POST')
        result = await lists.reorderList(
          uid,
          uuid(path[1]),
          v.parse(v.array(v.pipe(v.string(), v.uuid())), body.ids)
        );
      else if (path[2] === 'arrange' && method === 'POST')
        result = await lists.arrangeList(uid, uuid(path[1]), body as Parameters<typeof lists.arrangeList>[2]);
      else if (path[2] === 'move' && method === 'POST')
        result = await lists.moveListItem(uid, uuid(path[1]), body);
      else throw new AppError(404, 'Action not found.');

    } else return undefined;
 return Response.json(result ?? { ok: true });
}
