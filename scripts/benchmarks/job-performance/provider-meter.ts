// Private benchmark observer. Attach to the existing app SQL hook before loading Coast.
// The counter takes only fixed SQL family names. Never pass SQL text, bind values or URLs.
type Context = { kind?: string; id: string };
type Bucket = { sql: number; families: Record<string,number> };
export function providerMeter() {
  let context: () => Context | undefined = () => undefined;
  let runs = new Map<string, Bucket>();
  let ids = new Map<string,number>();
  let start = process.cpuUsage();
  let peak = process.memoryUsage.rss();
  return {
    bind(read: () => Context | undefined) { context = read; },
    reset() {
      runs = new Map();
      ids = new Map();
      start = process.cpuUsage();
      peak = process.memoryUsage.rss();
    },
    count(family: string) {
      const job = context();
      if (job && !ids.has(job.id)) ids.set(job.id, ids.size + 1);
      const name = job?.kind ? job.kind + '#' + ids.get(job.id) : 'outside-job';
      let bucket = runs.get(name);
      if (!bucket) {
        bucket = {sql: 0, families: Object.create(null)};
        runs.set(name, bucket);
      }
      bucket.families[family] = (bucket.families[family] ?? 0) + 1;
      if (++bucket.sql % 64 === 0) peak = Math.max(peak, process.memoryUsage.rss());
    },
    finish(expected: number) {
      // A later preference reset or audit must not mutate an earlier interval.
      const jobs = structuredClone(Object.fromEntries(runs));
      if (Object.values(jobs).reduce((n,b) => n+b.sql,0) !== expected)
        throw Error('Job attribution does not reconcile with the app meter');
      return {jobs, cpuMicros: process.cpuUsage(start), sampledPeakRss: Math.max(peak,process.memoryUsage.rss())};
    }
  };
}
