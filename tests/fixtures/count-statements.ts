import type { SQL } from 'bun';
import { getSql } from '../../src/lib/server/db';

const poolKey = Symbol.for('coast.database.pool');
type Counted = { statements: string[] };

function counted<T extends object>(client: T, log: Counted): T {
  return new Proxy(client, {
    apply(target, self, args) {
      const [first] = args;
      if (Array.isArray(first) && 'raw' in first) log.statements.push(first.join('?').replace(/\s+/g, ' ').trim());
      return Reflect.apply(target as never, self, args);
    },
    get(target, key) {
      const value = Reflect.get(target, key);
      if (typeof value !== 'function') return value;
      if (key === 'begin') return (work: (sql: object) => unknown) =>
        value.call(target, (sql: object) => work(counted(sql, log)));
      if (key === 'unsafe') return (...args: unknown[]) => {
        log.statements.push(String(args[0]).replace(/\s+/g, ' ').trim());
        return value.apply(target, args);
      };
      return value.bind(target);
    },
  });
}

/** Every statement one piece of work sends, without the BEGIN and COMMIT around it. */
export async function countStatements(work: () => Promise<unknown>): Promise<string[]> {
  const pools = globalThis as typeof globalThis & { [poolKey]?: SQL };
  const real = getSql(), log: Counted = { statements: [] };
  pools[poolKey] = counted(real, log);
  try { await work(); } finally { pools[poolKey] = real; }
  return log.statements;
}
