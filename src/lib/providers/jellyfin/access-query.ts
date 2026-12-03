import { sql, type SQL } from 'drizzle-orm';

/** Cached inventory proves positive access only with this account's fresh grant
 * and the exact completed library census; it never proves negative user state. */
export function inheritedScreenAccess(source:SQL, scanId:SQL, settings:SQL, generation:SQL, inventory:SQL) {
  return sql`(${source}->>'coastAccessKind'='library-cache'
    and ${source}->>'coastAccessGeneration'=${generation}::text
    and ${settings}->'screenAccessInherited'->>'accountGeneration'=${generation}::text
    and ${scanId}::text=${settings}->'screenAccessInherited'->>'scanId'
    and ${source}->>'coastLibraryScanId'=${settings}->'screenAccessInherited'->'libraries'->>(${source}->>'coastLibraryId')
    and ${source}->>'coastLibraryScanId'=${inventory}->'screenLibraryCensus'->(${source}->>'coastLibraryId')->>'scanId'
    and (${inventory}->'screenLibraryCensus'->(${source}->>'coastLibraryId')->>'expiresAt')::timestamptz>now())`;
}
