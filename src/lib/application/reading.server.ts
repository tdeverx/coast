import { getFeatureConfig } from '#lib/server/features.js';
import { requireEnabledCategory } from '#lib/server/experimental.js';
import * as v from 'valibot';
import { importReading } from '#lib/catalogue/reading.server.js';
import { ensureReadingSaved, setReadingShelf } from '#lib/core/reading/service.server.js';
import { readingReferenceSchema, openLibraryIdSchema } from '#lib/reading/model.js';
import { readingProviderDetails } from '#lib/providers/reading.server.js';

/** Explicit additions compose provider reads, shared identity and private state.
 * Network work completes before either domain acquires transaction locks. */
export async function addReading(userId: string, raw: unknown) {
  const input = v.parse(v.union([readingReferenceSchema,v.strictObject({
    kind:v.picklist(['book','comic']),externalId:openLibraryIdSchema,shelfKind:v.picklist(['book','comic']),
  })]),raw);
  const shelfKind='shelfKind' in input ? input.shelfKind : undefined;
  const config=await getFeatureConfig(userId);
  requireEnabledCategory(config,input.kind==='comic'?'comic':'reading');
  if(shelfKind)requireEnabledCategory(config,shelfKind);
  const metadata = await readingProviderDetails(input.kind, input.externalId);
  const item = await importReading(metadata, userId);
  if(shelfKind)await setReadingShelf(userId,item.id,{kind:shelfKind,externalId:input.externalId});
  else await ensureReadingSaved(userId, item.id);
  return item;
}
