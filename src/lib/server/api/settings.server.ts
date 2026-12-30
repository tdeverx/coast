import * as v from 'valibot';
import { configSchema } from '#lib/server/config.js';

import { updatePassword, updateUserSettings, resetUserSettings, undoSettingsReset } from '#lib/server/auth/index.js';
import { updateConfig } from '#lib/application/configuration.server.js';
import { AppError } from '#lib/server/security/errors.js';
import {createApiToken,listApiTokens,revokeApiToken} from '#lib/server/public-api/tokens.server.js';
import { uuid,text, type ApiContext } from './context.server';

const installationPatch = v.omit(v.partial(configSchema), [
  'features', 'experimentalMusic', 'experimentalGaming', 'experimentalBooks', 'experimentalComics',
  'experimentalParties', 'experimentalPlanning', 'experimentalRichToasts', 'experimentalCardTasteScores',
  'allowPlaybackSharing', 'enableRequests', 'homeProfiles',
  // The owner's alone, through People.
  'adminAreas', 'adminFeatures', 'adminsMakeAdmins', 'automationsPaused',
]);

export async function handleSettings(context: ApiContext): Promise<Response | undefined> {
 const { user, path, method, body } = context;
 let result: unknown;
 if (path[0] === 'settings') {
      if(path[1]==='tokens') {
        if(path.length===2&&method==='GET')result=await listApiTokens(user);
        else if(path.length===2&&method==='POST')result=await createApiToken(user,body);
        else if(path.length===3&&method==='DELETE'){await revokeApiToken(user,uuid(path[2]));result={revoked:true};}
        else throw new AppError(404,'Action not found.');
      }
      else if (path.length === 1 && method === 'POST') result = await updateUserSettings(user, body);
      else if (path.length === 2 && path[1] === 'card-layout' && method === 'POST')
        result = await (await import('#lib/server/card-layouts.js')).saveCardLayout(user, body);
      else if (path[1] === 'reset' && method === 'POST') result = await resetUserSettings(user);
      else if (path.length === 2 && path[1] === 'undo-reset' && method === 'POST') result = await undoSettingsReset(user, body);
      else if (path[1] === 'password' && method === 'POST')
        result = await updatePassword(user, text(body.currentPassword), body.password);
      else if (path[1] === 'system' && method === 'POST') result = await updateConfig(user, v.parse(installationPatch, body));
      else if (path.length === 2 && path[1] === 'system' && method === 'GET')
        result = await (await import('#lib/settings/system.server.js')).systemSettings(user);
      else if (path.length === 2 && path[1] === 'integrations' && method === 'GET')
        result = await (await import('#lib/settings/system.server.js')).integrationSettings(user);
      else throw new AppError(404, 'Action not found.');
    } else return undefined;
 return Response.json(result ?? { ok: true });
}
