/** Maximum number of work IDs in one personal taste lookup. */
export const maxTasteBatchSize = 72;
export type CardTasteResponse = { scores: Record<string, number>; /** The strongest reason for each score, in a few words. */ whys?: Record<string, string>; pending?: string[] };
