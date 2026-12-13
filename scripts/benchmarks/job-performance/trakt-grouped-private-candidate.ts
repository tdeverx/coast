/** Isolated inbound research only. Preserve the real private apply closure while
 * allowing its existing reconciliation transaction to join a bounded root batch.
 */
import ts from 'typescript';
import { realpathSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, join, sep } from 'node:path';

type Edit = { start: number; end: number; text: string };
function edit(source: string, changes: Edit[]) {
  for (const change of changes.sort((a, b) => b.start - a.start)) source = source.slice(0, change.start) + change.text + source.slice(change.end);
  return source;
}
function sourceFile(path: string, text: string) { return ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS); }
function functionNamed(file: ts.SourceFile, name: string) {
  const value = file.statements.find((node): node is ts.FunctionDeclaration => ts.isFunctionDeclaration(node) && node.name?.text === name);
  if (!value?.body) throw new Error(`Research transform requires the original ${name} function.`);
  return value;
}
function callsNamed(node: ts.Node, name: string) {
  const calls: ts.CallExpression[] = [];
  const visit = (current: ts.Node) => {
    if (ts.isCallExpression(current) && ts.isIdentifier(current.expression) && current.expression.text === name) calls.push(current);
    ts.forEachChild(current, visit);
  };
  visit(node); return calls;
}
function transformValues(path: string, source: string) {
  const file = sourceFile(path, source), fn = functionNamed(file, 'reconcileProviderValue');
  const options = fn.parameters.find(parameter => ts.isIdentifier(parameter.name) && parameter.name.text === 'options');
  if (!options?.type || !ts.isTypeLiteralNode(options.type) || options.type.members.some(member => member.name?.getText(file) === 'transaction'))
    throw new Error('Research transaction option changed or has already been added.');
  const statements = fn.body!.statements;
  if (statements.length !== 1 || !ts.isReturnStatement(statements[0]) || !statements[0].expression || !ts.isCallExpression(statements[0].expression))
    throw new Error('Reconciliation is no longer one transaction callback; review the transform.');
  const outer = statements[0].expression;
  if (outer.expression.getText(file) !== 'getDb().transaction' || outer.arguments.length !== 1 || !ts.isArrowFunction(outer.arguments[0]) ||
    !ts.isBlock(outer.arguments[0].body) || outer.arguments[0].parameters.length !== 1)
    throw new Error('Reconciliation transaction shape changed; review the transform.');
  const callback = outer.arguments[0];
  if (callback.parameters[0].name.getText(file) !== 'tx') throw new Error('Reconciliation transaction binding changed.');
  return edit(source, [
    { start: options.type.getStart(file) + 1, end: options.type.getStart(file) + 1, text: '\n    transaction?: Transaction;' },
    { start: fn.body!.getStart(file), end: fn.body!.end, text: `{\n  const reconcileInTransaction = async (tx: Transaction): Promise<'agree' | 'local' | 'remote' | 'conflict'> => ${callback.body.getText(file)};\n  return options.transaction ? reconcileInTransaction(options.transaction) : getDb().transaction(reconcileInTransaction);\n}` },
  ]);
}
function transformImport(path: string, source: string) {
  const file = sourceFile(path, source), fn = functionNamed(file, 'importTraktFromAdapter');
  if (file.statements.some(node => ts.isFunctionDeclaration(node) && node.name?.text === 'createGroupedPrivateApplier'))
    throw new Error('Research private applier has already been appended.');
  let apply: ts.ArrowFunction | undefined;
  for (const statement of fn.body!.statements) if (ts.isVariableStatement(statement))
    for (const declaration of statement.declarationList.declarations)
      if (ts.isIdentifier(declaration.name) && declaration.name.text === 'apply' && declaration.initializer && ts.isArrowFunction(declaration.initializer)) apply = declaration.initializer;
  if (!apply || apply.parameters.length !== 3 || apply.parameters[2].name.getText(file) !== 'staged')
    throw new Error('The original private apply closure changed; review the transform.');
  const calls = callsNamed(apply, 'reconcileProviderValue');
  if (calls.length !== 2 || calls.some(call => call.arguments.length !== 6 || !ts.isObjectLiteralExpression(call.arguments[5])))
    throw new Error('Expected the original rating and generic private reconciliation calls.');
  const offset = apply.getStart(file), changes: Edit[] = [{ start: apply.parameters[2].end - offset, end: apply.parameters[2].end - offset,
    text: ',\n    transaction?: GroupedPrivateTransaction' }];
  for (const call of calls) {
    const options = call.arguments[5];
    changes.push({ start: options.getStart(file) + 1 - offset, end: options.getStart(file) + 1 - offset, text: ' transaction,' });
  }
  const closure = edit(apply.getText(file), changes);
  return source + `\n\n/** Research-only extraction. The caller owns a bounded transaction and supplies\n * staged callbacks that commit its exact records/counters on that same tx.\n * No UUID cache, child permission bypass or implicit transaction is introduced. */\ntype GroupedPrivateTransaction = Parameters<Parameters<ReturnType<typeof getDb>['transaction']>[0]>[0];\nexport function createGroupedPrivateApplier(\n  userId: string, connectionId: string, accountGeneration?: string,\n  matchOverride?: ReturnType<typeof createTraktImportMatcher>\n) {\n  let imported = 0, review = 0, unmatched = 0;\n  const seen = new Set<string>();\n  const match = matchOverride ?? createTraktImportMatcher(userId, connectionId);\n  const apply = ${closure};\n  return { apply, counters: () => ({ imported, review, unmatched }) };\n}\n`;
}

export function applyGroupedPrivateTransform(snapshotDir: string) {
  const directory = realpathSync(resolve(snapshotDir));
  if (!directory.startsWith('/private/tmp/')) throw new Error('Grouped private research may modify only an isolated /private/tmp snapshot.');
  const paths = ['src/lib/sync/values.server.ts', 'src/lib/sync/trakt-import.server.ts'].map(relative => {
    const path = realpathSync(join(directory, relative));
    if (!path.startsWith(directory + sep)) throw new Error('Research source files must belong to the isolated snapshot, not symlink elsewhere.');
    return path;
  });
  const [values, imports] = paths.map(path => readFileSync(path, 'utf8'));
  // Validate both source shapes before writing either file.
  const transformed = [transformValues(paths[0], values), transformImport(paths[1], imports)];
  paths.forEach((path, index) => writeFileSync(path, transformed[index]));
}
