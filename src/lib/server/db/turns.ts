import type { SQL } from 'bun';

/** Native query objects start on first await, and take other queries as fragments before that. */
type NativeQuery = Promise<unknown> & {
  execute(): NativeQuery;
  run(): Promise<unknown>;
  cancel(): NativeQuery;
};
type Waiter = () => void;

/**
 * Bun gives a query to a busy connection as soon as more questions are open than the pool has
 * connections. It then waits for everything already on that connection, however slow, while other
 * connections fall idle. Hold extra work back here instead, in arrival order, so that each piece
 * goes to the first connection that is really free. Plain queries, transactions and reserved
 * connections share one line, so none of them can keep the others out.
 */
export function inTurns<T extends SQL>(client: T, connections: number): T {
  let open = 0;
  const line = new Set<Waiter>();
  const enter = (start: Waiter) => {
    if (open < connections && line.size === 0) { open++; start(); }
    else line.add(start);
  };
  const leave = () => {
    const [next] = line;
    if (next) { line.delete(next); next(); }
    else open--;
  };
  const turn = () => new Promise<void>(resolve => enter(resolve));

  const queued = (query: NativeQuery): NativeQuery => {
    const native = Object.getPrototypeOf(query) as NativeQuery;
    let waiting: Waiter | undefined;
    let ready: Promise<void> | undefined;
    // Awaiting the native query is what starts it.
    const start = () => ready ??= new Promise<void>(resolve => {
      waiting = () => {
        waiting = undefined;
        native.then.call(query, leave, leave);
        resolve();
      };
      enter(waiting);
    });
    const settled = () => start().then(() => native.then.call(query, value => value));
    return Object.defineProperties(query, {
      then: { value: (...args: Parameters<Promise<unknown>['then']>) => settled().then(...args) },
      catch: { value: (...args: Parameters<Promise<unknown>['catch']>) => settled().catch(...args) },
      finally: { value: (...args: Parameters<Promise<unknown>['finally']>) => settled().finally(...args) },
      execute: { value: () => { void start(); return query; } },
      run: { value: async () => { void start(); return query; } },
      cancel: { value: () => {
        native.cancel.call(query);
        // It never reached a connection, so its place in the line goes to the next one.
        if (waiting && line.delete(waiting)) { open++; waiting(); }
        return query;
      } },
    });
  };
  const wrap = (value: unknown) =>
    value instanceof Promise && 'cancel' in value ? queued(value as NativeQuery) : value;

  return new Proxy(client, {
    apply: (target, self, args) => wrap(Reflect.apply(target as never, self, args)),
    get(target, property) {
      const value = Reflect.get(target, property, target);
      if (typeof value !== 'function') return value;
      if (property === 'unsafe' || property === 'file')
        return (...args: unknown[]) => wrap(Reflect.apply(value, target, args));
      if (property === 'begin' || property === 'transaction')
        return async (...args: unknown[]) => {
          await turn();
          try { return await Reflect.apply(value, target, args); }
          finally { leave(); }
        };
      if (property === 'reserve')
        return async (...args: unknown[]) => {
          await turn();
          try {
            const reserved = await Reflect.apply(value, target, args) as { release(): unknown };
            const release = reserved.release.bind(reserved);
            let held = true;
            const done = () => {
              try { return release(); }
              finally { if (held) { held = false; leave(); } }
            };
            return Object.defineProperties(reserved, {
              release: { value: done, configurable: true },
              [Symbol.dispose]: { value: done, configurable: true },
            });
          } catch (error) { leave(); throw error; }
        };
      return value.bind(target);
    },
  });
}
