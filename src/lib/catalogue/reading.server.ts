import { and, eq, or, sql } from 'drizzle-orm';
import * as v from 'valibot';
import { getDb } from '#lib/server/db/index.js';
import { readingWorks, readingGroups, readingGroupMembers, workIdentifiers, works, workFeatures } from '#lib/server/db/schema.js';
import {namedFeatures} from '#lib/social/taste-profile.js';
import { DomainError } from '#lib/core/errors.js';
import { openLibraryEditionIdSchema, readingReferenceSchema, readingIdentitySchema, readingGroupSchema, readingProviderForId, type ReadingMetadata, type ReadingCatalogueFacts } from '#lib/reading/model.js';
import { lockFeaturePolicyInTransaction, requireFeatureInTransaction } from '#lib/server/features.js';
import { AppError } from '#lib/server/security/errors.js';

const label = v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(500));
const optionalText = v.optional(v.pipe(v.string(), v.maxLength(20000)));
export const readingMetadataSchema = v.pipe(v.strictObject({
  provider: v.picklist(['openlibrary', 'comic-vine']),
  externalId: v.pipe(v.string(), v.minLength(1), v.maxLength(100)),
  kind: v.picklist(['book', 'comic']),
  title: label,
  overview: optionalText,
  coverUrl: v.optional(v.pipe(v.string(), v.url(), v.maxLength(2000))),
  sourceUrl: v.pipe(v.string(), v.url(), v.maxLength(2000)),
  credits:v.optional(v.pipe(v.array(v.strictObject({name:label,role:label})),v.maxLength(100))),
  facts:v.optional(v.strictObject({
    openLibrary:v.optional(v.strictObject({
      languages:v.optional(v.pipe(v.array(label),v.maxLength(24))),
      publishers:v.optional(v.pipe(v.array(label),v.maxLength(24))),
      editionCount:v.optional(v.pipe(v.number(),v.safeInteger(),v.minValue(0))),
      firstPublished:v.optional(v.pipe(v.string(),v.maxLength(100))),
      editionSample:v.optional(v.pipe(v.array(v.strictObject({
        id:openLibraryEditionIdSchema, title:label,
        languages:v.optional(v.pipe(v.array(label),v.maxLength(12))),
        publishers:v.optional(v.pipe(v.array(label),v.maxLength(8))),
      })),v.maxLength(3))),
    })),
    comicVine:v.optional(v.strictObject({coverDate:v.optional(v.pipe(v.string(),v.isoDate())),
      concepts:v.optional(v.pipe(v.array(label),v.maxLength(50))),
      subjects:v.optional(v.pipe(v.array(label),v.maxLength(100))),publisher:v.optional(label)})),
  })),
  authors: v.pipe(v.array(label), v.maxLength(50)),
  subjects: v.pipe(v.array(label), v.maxLength(100)),
  publishedYear: v.optional(v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(9999))),
  releaseDate: v.optional(v.pipe(v.string(),v.isoDate())),
  pageCount: v.optional(v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(1000000))),
  seriesTitle: v.optional(label),
  issueNumber: v.optional(v.pipe(v.string(), v.maxLength(100))),
  identities: v.optional(v.pipe(v.array(readingIdentitySchema), v.maxLength(10))),
  editionIds: v.optional(v.pipe(v.array(openLibraryEditionIdSchema), v.maxLength(100))),
  group:v.optional(readingGroupSchema),
}), v.check((item) => item.provider === readingProviderForId(item.externalId)
  && v.safeParse(readingReferenceSchema, { kind: item.kind, externalId: item.externalId }).success
  && (!item.facts?.openLibrary || item.provider === 'openlibrary')
  && (!item.facts?.comicVine || item.provider === 'comic-vine')
  && (item.kind === 'comic' || !(item.identities ?? []).some(identity => identity.provider === 'comic-vine')),  'Choose a valid provider work identity.'));

/** Provider details arrive before this transaction; verified IDs never merge through a title match. */
export async function importReading(metadata: ReadingMetadata, userId: string | null = null) {
  const input = v.parse(readingMetadataSchema, metadata);
  const { identities: aliases = [], group, credits, facts, ...metadataValues } = input;
  const identities = [...new Map([{ provider: input.provider, externalId: input.externalId }, ...aliases]
    .map(identity => [`${identity.provider}:${identity.externalId}`, identity])).values()]
    .sort((a, b) => `${a.provider}:${a.externalId}`.localeCompare(`${b.provider}:${b.externalId}`));
  const catalogueFacts: ReadingCatalogueFacts | undefined = input.provider === 'comic-vine' && credits !== undefined
    ? { comicVine: {...facts?.comicVine, credits:[...new Map(credits.map(person=>[JSON.stringify([person.name,person.role]),person])).values()]} }
    : facts;
  const values = {
    ...metadataValues,
    editionIds: input.editionIds ?? [],
    catalogueFacts: catalogueFacts ?? {},
    releaseDate: input.releaseDate ?? null,
    overview: input.overview ?? null,
    coverUrl: input.coverUrl ?? null,
    publishedYear: input.publishedYear ?? null,
    pageCount: input.pageCount ?? null,
    seriesTitle: input.seriesTitle ?? null,
    issueNumber: input.issueNumber ?? null,
  };
  return getDb().transaction(async (tx) => {
    // Policy locks precede identity locks; the saved medium is resolved before its admission check.
    if (userId) await lockFeaturePolicyInTransaction(tx, userId);
    // Every identity is locked in the same order, including aliases, before writing.
    for (const identity of identities) {
      const key = `reading:${identity.provider}:${identity.externalId}`;
      await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${key},0))`);
    }
    const identityCondition = or(...identities.map(identity => and(
      eq(workIdentifiers.provider, identity.provider), eq(workIdentifiers.externalId, identity.externalId),
      sql`${workIdentifiers.kind} in ('book','comic')`)));
    const registered = await tx.select().from(workIdentifiers).where(identityCondition);
    const existingIds = [...new Set(registered.map(identity => identity.workId))];
    const [existing] = existingIds.length === 1 ? await tx.select().from(readingWorks).where(eq(readingWorks.id, existingIds[0])) : [];
    const kind = existing?.kind ?? input.kind;
    if (userId) await requireFeatureInTransaction(tx, userId, kind);
    else {
      const [admission] = await tx.execute<{ enabled: boolean }>(sql`select coast_shared_feature_enabled(${kind}) as enabled`);
      if (!admission.enabled) throw new AppError(404, 'This medium is disabled.', 'experimental_disabled');
    }
    if (existingIds.length > 1)
      throw new DomainError('These identities already belong to separate saved works. Resolve the conflict before combining them.', 409, 'identity_conflict');
    async function saveFeatures(workId: string) {
      const features = { tags: namedFeatures([...input.subjects,...facts?.comicVine?.subjects??[]]),
        themes:namedFeatures(facts?.comicVine?.concepts??[]),writers:namedFeatures(input.authors),
        publishers:namedFeatures([...facts?.openLibrary?.publishers??[],...facts?.comicVine?.publisher?[facts.comicVine.publisher]:[]]),
        ...(input.seriesTitle ? { franchises: namedFeatures([input.seriesTitle]) } : {}) };
      await tx.insert(workFeatures).values({ workId, provider: input.provider, features, updatedAt: new Date() })
        .onConflictDoUpdate({ target: [workFeatures.workId, workFeatures.provider], set: { features: sql`excluded.features`, updatedAt: new Date() }, setWhere: sql`${workFeatures.features} is distinct from excluded.features` });
    }
    let item;
    if (existingIds.length) {
      const sameOpenLibraryIdentity = input.provider === 'openlibrary' && registered.some(identity => identity.provider === input.provider && identity.externalId === input.externalId);
      if (!existing || existing.kind !== input.kind && !sameOpenLibraryIdentity || kind === 'book' && identities.some(identity => identity.provider === 'comic-vine'))
        throw new DomainError('This provider identity refers to a different work.', 409, 'identity_conflict');
      // Alternate-source enrichment never changes UUIDs or overwrites primary metadata.
      const update = existing.provider === input.provider && existing.externalId === input.externalId ? {...values, kind: existing.kind} : {
        overview: existing.overview ?? values.overview,
        coverUrl: existing.coverUrl ?? values.coverUrl,
        pageCount: existing.pageCount ?? values.pageCount,
        authors: existing.authors.length ? existing.authors : values.authors,
        subjects: [...new Set([...existing.subjects, ...values.subjects])].slice(0, 100),
      };
      const mergedFacts = {
        ...existing.catalogueFacts,
        ...(catalogueFacts?.openLibrary ? {openLibrary:{...existing.catalogueFacts.openLibrary,...catalogueFacts.openLibrary}} : {}),
        ...(catalogueFacts?.comicVine ? {comicVine:{...existing.catalogueFacts.comicVine,...catalogueFacts.comicVine}} : {}),
      };
      Object.assign(update,{catalogueFacts:mergedFacts});
      const changed = Object.entries(update).some(([field, value]) => JSON.stringify(existing[field as keyof typeof existing]) !== JSON.stringify(value));
      item = changed ? (await tx.update(readingWorks).set({ ...update, updatedAt: new Date() }).where(eq(readingWorks.id, existing.id)).returning())[0] : existing;
    } else {
      const [work] = await tx.insert(works).values({ category: input.kind, kind: input.kind }).returning({ id: works.id });
      [item] = await tx.insert(readingWorks).values({ id: work.id, ...values }).returning();
    }
    await tx.insert(workIdentifiers).values(identities.map(identity => ({ workId: item.id, ...identity, kind: item.kind }))).onConflictDoNothing();
    const saved = await tx.select().from(workIdentifiers).where(identityCondition);
    if (saved.length !== identities.length || saved.some(identity => identity.workId !== item.id))
      throw new DomainError('This provider identity changed. Retry the import.', 409, 'identity_conflict');
    await saveFeatures(item.id);
    if(group&&item.kind==='comic'&&input.provider===group.provider){
      const [changedGroup]=await tx.insert(readingGroups).values({...group,kind:input.kind}).onConflictDoUpdate({target:[readingGroups.provider,readingGroups.externalId],set:{title:group.title},setWhere:sql`${readingGroups.title} is distinct from ${group.title}`}).returning();
      const container=changedGroup??(await tx.select().from(readingGroups).where(and(eq(readingGroups.provider,group.provider),eq(readingGroups.externalId,group.externalId))))[0];
      await tx.delete(readingGroupMembers).where(and(eq(readingGroupMembers.workId,item.id),
        sql`${readingGroupMembers.groupId}<>${container.id}::uuid and ${readingGroupMembers.groupId} in (select id from reading_groups where provider=${group.provider})`));
      await tx.insert(readingGroupMembers).values({groupId:container.id,workId:item.id,position:input.issueNumber??''})
        .onConflictDoUpdate({target:[readingGroupMembers.groupId,readingGroupMembers.workId],set:{position:input.issueNumber??''},setWhere:sql`${readingGroupMembers.position} is distinct from ${input.issueNumber??''}`});
    }
    return item;
  });
}
