import { or, sql, type SQL } from 'drizzle-orm';
import { normalizeSearch, searchWords } from '#lib/search.js';

/** Expression matches the GIN indexes in 0049; no catalogue-wide JS scoring. */
export function searchDocument(title: SQL, extra = sql`null`, labels = sql`'{}'::text[]`) {
  return sql`coast_search_document(${title},${extra},${labels})`;
}

export function searchSql(query: string, documents: SQL[], titles: SQL[]) {
  const terms = searchWords(query);
  const exact = terms.map(term => `${term}:*`).join(' & ');
  // A second, bounded candidate read is used only when the full query found nothing.
  const fallback = [...new Set(terms.filter(term => term.length >= 4).map(term => `${term.slice(0, 3)}:*`))].join(' | ');
  const matches = (text: string) => text ? or(...documents.map(document => sql`${document} @@ to_tsquery('simple',${text})`))! : sql`false`;
  const normalized = normalizeSearch(query);
  const some = (compare: SQL) => or(...titles.map(title => sql`coast_search_text(${title}) ${compare}`))!;
  const documentRanks = documents.map(document => exact ? sql`ts_rank(${document},to_tsquery('simple',${exact}),2)` : sql`0`);
  return {
    matches: matches(exact), fallback: matches(fallback),
    // How well the words fit is below 1, so it is only worked out where no title begins with them: that is most of the
    // time a short query takes, and a short query finds thousands.
    rank: sql`case when ${some(sql`like ${normalized.replace(/[\\%_]/g, '\\$&') + '%'}`)}
      then case when ${some(sql`=${normalized}`)} then 3 else 2 end
      else greatest(0,${sql.join(documentRanks, sql`,`)}) end`,
  };
}
