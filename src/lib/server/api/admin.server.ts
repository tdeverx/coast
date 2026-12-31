
import { requireAdmin, createUser, deleteUser, updateUser, updateMemberFeatures } from '#lib/server/auth/index.js';
import { getSql } from '#lib/server/db/index.js';
import { AppError } from '#lib/server/security/errors.js';
import { systemHealth } from '#lib/server/notifications/index.js';
import { uuid, type ApiContext } from './context.server';
import { itemTasteResponse } from './profile.server';
import { listBenchmarks, startBenchmark } from '#lib/benchmarks/service.server.js';

export async function handleAdmin(context: ApiContext): Promise<Response | undefined> {
 const { user, path, method, body, url } = context;
 let result: unknown;
 if (path[0] === 'access' && path[1] === 'asks' && path.length === 2) {
      const people = await import('#lib/server/auth/people.server.js');
      result = method === 'POST' ? await people.askAccess(user, body) : method === 'GET' ? await people.ownAsks(user) : undefined;
      if (result === undefined) throw new AppError(404, 'Action not found.');
 } else if (path[0] === 'access' && path[1] === 'bitrate' && path.length === 2 && method === 'GET') {
      // Nothing to say is an answer too.
      return Response.json(await (await import('#lib/server/auth/people.server.js')).ownBitrate(user));
 } else if (path[0] === 'automations' && path.length <= 3) {
      const view = await import('#lib/server/automations/view.server.js'), [, at, id] = path;
      if (at === 'standing' && path.length === 2 && method === 'GET') result = await view.ownStanding(user);
      else if (at === 'quota' && path.length === 2 && method === 'GET') result = await view.ownQuota(user);
      else if (at === 'asks' && path.length === 3 && method === 'POST') result = await view.answerAsk(user, id, body);
      else throw new AppError(404, 'Action not found.');
 } else if (path[0] === 'admin' && path[1] === 'automations') {
      requireAdmin(user);
      const view = await import('#lib/server/automations/view.server.js'), store = await import('#lib/server/automations/store.server.js'), [, , id, more] = path;
      if (path.length === 2 && method === 'GET') result = await view.automationsView(user);
      else if (path.length === 2 && method === 'POST') result = await store.makeAutomation(user, body);
      else if (path.length === 3 && id === 'running' && method === 'GET') result = await (await import('#lib/server/automations/running.server.js')).runningView(user);
      else if (path.length === 3 && id === 'pause' && method === 'POST') result = await store.pauseAutomations(user, body);
      else if (path.length === 4 && id === 'held' && method === 'POST') result = await view.settleHeld(user, more, body);
      else if (path.length === 4 && id === 'standing' && method === 'POST') result = await view.setStanding(user, more, body);
      else if (path.length === 4 && id === 'quota' && method === 'GET') result = await view.personQuota(user, more);
      else if (path.length === 4 && id === 'quota' && method === 'POST') result = await view.setPersonQuota(user, more, body);
      else if (path.length === 3 && method === 'POST') result = await store.saveAutomation(user, id, body);
      else if (path.length === 3 && method === 'DELETE') result = await store.dropAutomation(user, id);
      else if (path.length === 4 && more === 'runs' && method === 'GET') result = await view.automationRuns(user, id);
      else if (path.length === 4 && more === 'reset' && method === 'POST') result = await store.resetAutomation(user, id);
      else if (path.length === 4 && more === 'run' && method === 'POST') result = await view.runNow(user, id);
      else throw new AppError(404, 'Action not found.');
 } else if (path[0] === 'admin' && ['people', 'groups', 'areas', 'everyone', 'owner', 'asks'].includes(path[1])) {
      requireAdmin(user);
      const people = await import('#lib/server/auth/people.server.js'), [, at, id, more, last] = path;
      if (at === 'people' && path.length === 2 && method === 'GET') result = await people.people(user);
      else if (at === 'people' && path.length === 3 && method === 'GET') result = await people.person(user, id);
      else if (at === 'people' && path.length === 4 && more === 'group' && method === 'POST') result = await people.moveToGroup(user, id, body);
      else if (at === 'people' && path.length === 4 && more === 'exceptions' && method === 'POST') result = await people.setException(user, id, body);
      else if (at === 'people' && path.length === 5 && more === 'exceptions' && method === 'DELETE') result = await people.dropException(user, id, last);
      else if (at === 'groups' && path.length === 2 && method === 'POST') result = await people.saveGroup(user, body);
      else if (at === 'groups' && path.length === 3 && method === 'DELETE') result = await people.deleteGroup(user, id);
      else if (at === 'areas' && path.length === 2 && method === 'POST') result = await people.saveAdminAreas(user, body);
      else if (at === 'everyone' && path.length === 2 && method === 'POST') result = await people.saveEveryone(user, body);
      else if (at === 'owner' && path.length === 2 && method === 'POST') result = await people.handOver(user, body, context.locals.home?.sessionId);
      else if (at === 'asks' && path.length === 3 && method === 'POST') result = await people.settleAsk(user, id, body);
      else throw new AppError(404, 'Action not found.');
 } else if (path[0] === 'admin') {
      requireAdmin(user);
      if (path[1] === 'taste-score' && path.length === 2 && method === 'GET')
        return itemTasteResponse(context, 'recalculate');
      if(path[1]==='featured-hero'&&path.length===2&&method==='POST')
        result=await (await import('#lib/application/featured-hero.server.js')).updateFeaturedHero(user,body);
      else if (path[1] === 'users' && path.length === 2 && method === 'POST')
        result = await createUser(user, body);
      else if (path[1] === 'users' && path.length === 4 && path[3] === 'features' && method === 'GET') {
        requireAdmin(user, 'people', 'view');
        const [member] = await getSql()<Pick<import('#lib/server/db/schema.js').UserSettings,'featurePermissions'|'features'>[]>`select
          settings->'featurePermissions' as "featurePermissions", settings->'features' as features from users where id=${uuid(path[2])}`;
        if (!member) throw new AppError(404, 'Account not found.');
        result = { permissions: member.featurePermissions ?? {}, preferences: member.features ?? {} };
      }
      else if (path[1] === 'users' && path.length === 4 && path[3] === 'features' && method === 'PATCH')
        result = await updateMemberFeatures(user, uuid(path[2]), body);
      else if (path[1] === 'users' && path.length === 4 && path[3] === 'second-step' && method === 'DELETE')
        result = await (await import('#lib/server/auth/security.server.js')).clearSecondStep(user, uuid(path[2]));
      else if (path[1] === 'mail' && path.length === 2 && ['GET', 'POST', 'DELETE'].includes(method)) {
        const mail = await import('#lib/server/mail/index.server.js');
        result = method === 'GET' ? await mail.mailSettings(user) : method === 'POST' ? await mail.saveMailSettings(user, body) : await mail.removeMailSettings(user);
      }
      else if (path[1] === 'webhooks' && path.length <= 4) {
        const hooks = await import('#lib/server/webhooks/index.server.js'), id = path[2];
        if (!id && method === 'GET') result = { webhooks: await hooks.webhooks(user) };
        else if (!id && method === 'POST') result = await hooks.addWebhook(user, body);
        else if (id && path.length === 3 && method === 'PATCH') result = await hooks.changeWebhook(user, uuid(id), body);
        else if (id && path.length === 3 && method === 'DELETE') result = await hooks.removeWebhook(user, uuid(id));
        else if (id && path[3] === 'test' && method === 'POST') result = await hooks.tryWebhook(user, uuid(id));
        else throw new AppError(404, 'Action not found.');
      }
      else if (path[1] === 'worlds' && ((path.length === 2 && method === 'GET') || (path.length === 3 && method === 'PATCH'))) {
        const shown = await import('#lib/worlds/shown.server.js');
        result = method === 'GET' ? { worlds: await shown.everyWorld(user) } : await shown.showWorld(user, path[2]!, body);
      }
      else if (path[1] === 'users' && path.length === 3 && method === 'DELETE')
        result = await deleteUser(user, uuid(path[2]));
      else if (path[1] === 'users' && path.length === 3 && method === 'PATCH')
        result = await updateUser(user, uuid(path[2]), body);
      else if(path[1]==='taste-refresh'&&path.length===2&&method==='POST')result=await (await import('#lib/social/taste-cache.server.js')).runTasteRefresh();
      else if(path[1]==='taste-schedule'&&path.length===2&&method==='POST')result=await (await import('#lib/social/taste-cache.server.js')).updateTasteSchedule(body);
      else if (path[1] === 'backups' && path.length === 2 && method === 'GET')
        result = await (await import('#lib/backups/service.server.js')).backupStatus(user);
      else if (path[1] === 'backups' && path.length === 2 && method === 'PATCH')
        result = await (await import('#lib/backups/service.server.js')).configureBackups(user, body);
      else if (path[1] === 'backups' && path.length === 2 && method === 'POST')
        result = await (await import('#lib/backups/service.server.js')).queueBackup(user);
      else if (path[1] === 'party-messages' && path.length === 3 && method === 'DELETE')
        result = await (await import('#lib/playback/synced/messages.server.js')).deleteMessage(user, path[2]);
      else if (path[1] === 'health' && method === 'GET') result = await systemHealth(user);
      else if (path[1] === 'unmatched' && path.length === 2 && method === 'GET') result = await (await import('#lib/server/unmatched.server.js')).unmatched(user, url);
      else if (path[1] === 'split-shows') {
        const split = await import('#lib/server/split-shows.server.js');
        if (path.length === 2 && method === 'GET') result = await split.splitShows(user);
        else if (path.length === 2 && method === 'POST') result = await split.makeSplit(user, body);
        else if (path.length === 3 && path[2] === 'search' && method === 'GET') result = await split.splitSearch(user, url);
        else if (path.length === 3 && path[2] === 'seasons' && method === 'GET') result = await split.splitSeasons(user, url);
        else if (path.length === 3 && method === 'PATCH') result = await split.changeSplit(user, uuid(path[2]), body);
        else if (path.length === 3 && method === 'DELETE') result = await split.removeSplit(user, uuid(path[2]));
        else throw new AppError(404, 'Action not found.');
      }
      else if (path[1] === 'benchmarks' && path.length === 2 && method === 'GET') result = await listBenchmarks(user,Number(url.searchParams.get('page'))||1);
      else if (path[1] === 'benchmarks' && path.length === 2 && method === 'POST') result = await startBenchmark(user);
      else throw new AppError(404, 'Action not found.');
    } else return undefined;
 return Response.json(result ?? { ok: true });
}
