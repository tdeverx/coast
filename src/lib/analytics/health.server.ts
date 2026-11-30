// Operational counters only. No identities, payloads, search text or titles are retained here.
const zero=()=>({accepted:0,duplicates:0,discarded:0,rejectedBatches:0,limitedBatches:0});
let counters=zero();
export function countAnalyticsIngress(accepted:number,duplicates:number,discarded:number) {
  counters.accepted+=accepted; counters.duplicates+=duplicates; counters.discarded+=discarded;
}
export function countRejectedBatch(limited:boolean) {
  if (limited) counters.limitedBatches++; else counters.rejectedBatches++;
}
export function ingressSnapshot() { return {...counters}; }
export function acknowledgeIngress(snapshot:ReturnType<typeof zero>) {
  for (const key of Object.keys(snapshot) as (keyof typeof snapshot)[]) counters[key]-=snapshot[key];
}
