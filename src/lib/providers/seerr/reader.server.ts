// Seerr with the server's own key, to look, and to pass on what someone without rights of their own there said about a problem. Whose requests are looked at is settled before, by the rows Coast has of them.
import * as v from 'valibot';
import { getInstance, instanceTransport } from '#lib/providers/instances.server.js';
import { decryptCredential } from '#lib/server/security/credentials.js';
import { AppError } from '#lib/server/security/errors.js';
import { SeerrAdapter } from './adapter.server';

export async function readerOf(instanceId: string) {
  const instance = await getInstance(instanceId, 'seerr');
  if (!instance.credentials) throw new AppError(409, 'Seerr is not configured.');
  const { apiKey } = v.parse(v.object({ apiKey: v.string() }), JSON.parse(await decryptCredential(instance.credentials)));
  return new SeerrAdapter(instanceTransport(instance), apiKey);
}
