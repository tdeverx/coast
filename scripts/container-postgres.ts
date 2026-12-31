import {readFileSync, writeSync} from 'node:fs';
import {totalmem} from 'node:os';
import {RuntimeAudit} from './runtime-audit';
import {drainStderr} from './container-stderr';

/** Project only known server lifecycle/error categories, never statement text. */
export function databaseEvent(line: string) {
  // Statements/continuation lines must not masquerade as server log levels.
  if (!/^\d{4}-\d{2}-\d{2}[ T].*?\[\d+\]\s+(?:LOG|FATAL|PANIC):/.test(line)) return;
  if (/PANIC:.*Structure needs cleaning/.test(line)) return {kind: 'database.failed' as const, code: 'storage-corrupt'};
  if (/PANIC:/.test(line)) return {kind: 'database.failed' as const, code: 'panic'};
  if (/FATAL:.*sorry, too many clients already/.test(line)) return {kind: 'database.failed' as const, code: 'connection-limit'};
  if (/LOG:.*database system is ready to accept connections/.test(line)) return {kind: 'database.ready' as const};
  if (/LOG:.*received (?:smart|fast|immediate) shutdown request/.test(line)) return {kind: 'database.shutdown' as const, code: 'shutdown-start'};
  if (/LOG:.*database system is shut down/.test(line)) return {kind: 'database.shutdown' as const, code: 'shutdown-complete'};
}

const MB = 1024 * 1024;
/** What this container may use: its own limit, or the machine's memory without one. */
export function containerMemory(limit = () => readFileSync('/sys/fs/cgroup/memory.max', 'utf8')) {
  let own = Infinity;
  try { own = Number(limit().trim()) || Infinity; } catch { /* No limit to read. */ }
  return Math.min(own, totalmem());
}
/** PostgreSQL starts with 128 MB for shared data on any machine, and Coast's pages read far more than that.
 * It gets a fifth of the memory instead, so a small server keeps most of it for Coast itself. The rest is
 * for an SSD, and writes the log of changes less often and smaller. */
export function databaseSettings(memory: number) {
  const shared = Math.round(Math.min(2048, Math.max(128, memory / MB / 5)));
  return {
    shared_buffers: `${shared}MB`,
    effective_cache_size: `${Math.round(Math.max(256, memory / MB / 2))}MB`,
    random_page_cost: '1.1',
    wal_compression: 'lz4',
    checkpoint_timeout: '15min',
    max_wal_size: '2GB',
  };
}

export async function runPostgres(directory: string, command: string[]) {
  if (!directory || !command.length) throw Error('Pass data directory and PostgreSQL command.');
  const audit = new RuntimeAudit(directory, undefined, 'database-events');
  const metadata = {bunVersion: Bun.version,
    postgresVersion: process.env.COAST_POSTGRES_VERSION?.match(/^postgres \(PostgreSQL\) (\d+\.\d+(?:\.\d+)?)/)?.[1] || 'unknown'};
  const child = Bun.spawn(command, {stdin: 'ignore', stdout: 'inherit', stderr: 'pipe'});
  let stopping: 'running' | 'fast' | 'immediate' = 'running';
  const fastShutdown = () => { if (stopping === 'running') { stopping = 'fast'; child.kill('SIGINT'); } };
  const immediateShutdown = () => { if (stopping !== 'immediate') { stopping = 'immediate'; child.kill('SIGQUIT'); } };
  const terminate = fastShutdown, interrupt = fastShutdown;
  process.on('SIGTERM', terminate); process.on('SIGINT', interrupt);
  process.on('SIGQUIT', immediateShutdown);
  void audit.write('database.start', {...metadata, pid: child.pid});
  const decoder = new TextDecoder();
  let buffer = '', oversized = false, failures = 0, window = performance.now();
  const record = (line: string) => {
    const event = databaseEvent(line);
    if (!event) return;
    const now = performance.now();
    if (now - window >= 60_000) {window = now; failures = 0;}
    // Failure storms cannot rotate start/exit/migration evidence immediately.
    if (event.kind === 'database.failed' && failures++ >= 2) return;
    void audit.write(event.kind, {...metadata, pid: child.pid, code: event.code});
  };
  try {
    const status = await drainStderr(child.stderr, child.exited, bytes => {
      // Console behavior is retained; only the independent audit is redacted.
      try {writeSync(2, bytes);} catch { /* Disconnected console. */ }
      const text = decoder.decode(bytes, {stream: true});
      let offset = 0;
      while (offset < text.length) {
        const next = text.indexOf('\n', offset), end = next === -1 ? text.length : next;
        if (!oversized) {
          if (buffer.length + end - offset > 4096) {buffer = ''; oversized = true;}
          else buffer += text.slice(offset, end);
        }
        if (next !== -1) {if (!oversized) record(buffer); buffer = ''; oversized = false;}
        offset = end + 1;
      }
    });
    if (buffer && !oversized) record(buffer);
    await audit.write('database.exit', {...metadata, pid: child.pid, exitCode: status});
    return status;
  } finally {process.off('SIGTERM', terminate); process.off('SIGINT', interrupt); process.off('SIGQUIT', immediateShutdown);}
}

if (import.meta.main) {
  const [directory, ...command] = process.argv.slice(2);
  const settings = Object.entries(databaseSettings(containerMemory())).flatMap(([name, value]) => ['-c', `${name}=${value}`]);
  process.exitCode = await runPostgres(directory, [...command, ...settings]);
}
