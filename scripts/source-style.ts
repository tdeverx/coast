import ts from 'typescript';

// Adopt modules as they are edited; legacy code is deliberately not reformatted in bulk.
export const styleFiles = [
  'scripts/source-style.ts',
  'scripts/performance-followup.ts',
  'scripts/performance-finalization.ts',
  'src/lib/server/db/read-cancellation.ts',
  'src/lib/playback/stop.ts',
  'src/lib/playback/synced/line.ts',
  'src/lib/playback/synced/lines.server.ts',
  'src/lib/playback/synced/messages.server.ts',
  'tests/party-line-db.test.ts',
  'tests/party-line.test.ts',
  'src/lib/sync/jellyfin-finalization.server.ts',
  'tests/performance-copy-guards.test.ts',
  'tests/performance-audit-register.test.ts',
  'tests/jellyfin-finalization-db.test.ts',
  'scripts/build-reading-extractor.ts',
  'scripts/reading-delivery-verification.ts',
  'scripts/reading-delivery-integration.ts',
  'scripts/jellyfin-lan-verification.ts',
  'scripts/reading-staged-entry-verification.ts',
  'src/lib/reading/cache.server.ts',
  'src/lib/reading/delivery.server.ts',
  'src/lib/reading/delivery.ts',
  'src/lib/reading/reader/remote-comic.ts',
  'tests/reading-delivery-cache.test.ts',
  'tests/reading-delivery-client.test.ts',
  'src/lib/core/lists/sequence.server.ts',
  'src/lib/core/tracking/service.server.ts',
  'src/lib/reading/reader/load.ts',
  'src/lib/reading/reader/comic-source.ts',
  'src/lib/reading/reader/comic-archive.ts',
  'src/lib/reading/reader/archive.ts',
  'tests/reading-comic-source.test.ts',
  'src/lib/reading/reader/engine.ts',
  'src/lib/reading/reader/physical-reader.ts',
  'src/lib/reading/reader/physical-pages.ts',
  'src/lib/reading/reader/physical-image.ts',
  'src/lib/reading/streams.server.ts',
  'src/lib/reading/reader/physical-pdf.ts',
  'src/lib/reading/reader/physical/book-model.ts',
  'src/lib/reading/reader/physical/geometry.ts',
  'src/lib/reading/reader/physical/texture-budget.ts',
  'src/lib/reading/reader/physical/lighting.ts',
  'src/lib/reading/reader/physical/materials.ts',
  'src/lib/reading/reader/physical/model.ts',
  'src/lib/reading/reader/physical/orientation.ts',
  'src/lib/reading/reader/physical/page-geometry.ts',
  'src/lib/reading/reader/physical/page-layout.ts',
  'src/lib/reading/reader/physical/page-stack.ts',
  'src/lib/reading/reader/physical/renderer.ts',
  'src/lib/reading/reader/physical/turn-cascade.ts',
  'src/lib/reading/reader/physical/turn-gesture.ts',
  'src/lib/reading/reader/physical/view-motion.ts',
  'src/lib/reading/reader/physical/view.ts',
  'tests/reading-physical.test.ts',
  'tests/reading-rendering.test.ts',
  'src/lib/ui/shelves/discovery.svelte.ts',
  'src/lib/ui/controls/menu-resource.svelte.ts',
  'src/lib/ui/controls/work.svelte.ts',
  'src/lib/catalogue/overrides/presentation.server.ts',
  'src/lib/music/history.server.ts',
  'src/lib/core/profile/service.server.ts',
  'src/lib/profile/appearance.server.ts',
  'src/lib/profile/top.server.ts',
  'src/lib/profile/rows.server.ts',
  'src/lib/profile/top.ts',
  'src/lib/server/api/profile.server.ts',
  'src/lib/server/queries/profile.ts',
  'tests/profile-top-db.test.ts',
  'src/lib/social/highlights.server.ts',
  'src/lib/social/highlights.ts',
  'tests/friends-highlights-db.test.ts',
  'src/next/together/conversation.svelte.ts',
  'src/next/together/feed.ts',
  'src/next/together/model.ts',
  'src/next/together/sheet.svelte.ts',
  'src/next/together/title.svelte.ts',
  'src/next/together/words.ts',
  'tests/next-together.test.ts',
  'src/next/profile/rows.ts',
  'src/next/profile/edit.svelte.ts',
  'src/next/profile/sheet.svelte.ts',
  'tests/next-profile.test.ts',
  'src/lib/social/word-place.server.ts',
  'src/lib/social/word-access.server.ts',
  'src/lib/social/words.server.ts',
  'src/lib/social/words.ts',
  'src/lib/social/write.server.ts',
  'src/lib/social/taste-root.server.ts',
  'src/lib/social/taste-cache.server.ts',
  'src/lib/social/taste-feedback.ts',
  'src/lib/social/taste-reasons.ts',
  'src/lib/social/title-taste.server.ts',
  'src/lib/social/taste-people.ts',
  'src/lib/social/taste-people.server.ts',
  'src/lib/catalogue/screen-credits.server.ts',
  'tests/taste-actors.test.ts',
  'tests/taste-actors-db.test.ts',
  'src/lib/social/taste-patterns.ts',
  'src/lib/social/taste-transfer.ts',
  'src/lib/social/taste-personal-match.server.ts',
  'src/lib/social/taste-personal-publish.server.ts',
  'src/lib/social/taste-shortlist.server.ts',
  'src/lib/recommendations/query.server.ts',
  'src/lib/server/api/words.server.ts',
  'tests/word-places-db.test.ts',
  'tests/social-words-db.test.ts',
  'src/lib/reports/model.ts',
  'src/next/reports/telling.ts',
  'tests/source-style.test.ts',
  'tests/sequence-transaction-db.test.ts',
];

/** Report adjacent statements collapsed onto one line, ignoring literals and for headers. */
export function compoundStatementLines(text: string, filename = 'source.ts'): number[] {
  const source = ts.createSourceFile(filename, text, ts.ScriptTarget.Latest, true);
  const lines = new Set<number>();
  function visit(node: ts.Node) {
    if (ts.isSourceFile(node) || ts.isBlock(node) || ts.isCaseClause(node) || ts.isDefaultClause(node)) {
      let previousEnd = -1;
      for (const statement of node.statements) {
        const start = source.getLineAndCharacterOfPosition(statement.getStart(source)).line;
        if (start === previousEnd) lines.add(start + 1);
        previousEnd = source.getLineAndCharacterOfPosition(statement.getEnd()).line;
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  return [...lines].sort((a, b) => a - b);
}

if (import.meta.main) {
  const files = process.argv.slice(2);
  let failures = 0;
  for (const file of files.length ? files : styleFiles) {
    for (const line of compoundStatementLines(await Bun.file(file).text(), file)) {
      console.error(`${file}:${line}: put separate statements on separate lines`);
      failures++;
    }
  }
  if (failures) process.exitCode = 1;
  else console.log(`Source style: ${files.length || styleFiles.length} adopted modules checked.`);
}
