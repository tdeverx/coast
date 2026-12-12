import { getDb } from '../../src/lib/server/db';

/** Count Drizzle statements, including those inside transactions, for a serial fixture. */
export async function importCost(label: string, run: () => Promise<unknown>) {
  const session = (getDb() as unknown as { session: { logger: unknown; options: { logger: unknown } } }).session;
  const original = session.logger,
    options = session.options.logger;
  let calls = 0;
  const logger = {
    logQuery() {
      calls++;
    }
  };
  try {
    session.logger = session.options.logger = logger;
    await run();
    console.info('IMPORT_COST', label, calls);
    return calls;
  } finally {
    session.logger = original;
    session.options.logger = options;
  }
}
