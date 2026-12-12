import { readFile } from 'node:fs/promises';
import { availableParallelism } from 'node:os';

// The app and bundled PostgreSQL share a CPU allowance. Leave headroom for
// interactive reads and the queue's reserved connections in the ten-slot pool.
export function catalogueWorkers(available: number, quota?: string) {
  const [budget, period] = quota?.trim().split(/\s+/).map(Number) ?? [];
  const cpus = Math.max(1, Math.floor(budget > 0 && period > 0
    ? Math.min(available, budget / period) : available));
  return Math.min(cpus, Math.max(2, Math.floor(cpus / 2)), 4);
}

export async function localCatalogueWorkers() {
  const available = availableParallelism();
  if (process.platform !== 'linux') return catalogueWorkers(available);
  // CPU affinity alone can expose the entire host under a container quota.
  const read = (name: string) => readFile('/sys/fs/cgroup/' + name, 'utf8').catch(() => '');
  let quota = await read('cpu.max');
  if (!quota) {
    const [budget, period] = await Promise.all([read('cpu/cpu.cfs_quota_us'), read('cpu/cpu.cfs_period_us')]);
    quota = budget + ' ' + period;
  }
  return catalogueWorkers(available, quota);
}
