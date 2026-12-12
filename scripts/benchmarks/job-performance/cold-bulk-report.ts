/** Read synthetic matrix output only. Reject changed play/link/value/identity facts,
 * or changes to projections beyond the explicit parent completion correction. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
const directory=process.env.COAST_JOB_BENCH_OUTPUT??'/private/tmp/coast-cold-benchmark';
const variants=['original','grouped250','grouped50'];
const files=process.argv.slice(2);
assert.equal(files.length,variants.length,'Pass baseline, grouped 250 and grouped 50 matrix labels');
const runs=files.map(label=>readFileSync(join(directory,'cold-'+label+'.jsonl'),'utf8').trim().split('\n').map(line=>JSON.parse(line)));
const median=(values:number[])=>values.sort((a,b)=>a-b)[Math.floor(values.length/2)];
const results=[];
for(const workload of ['movies','show','large-show','repeated','show-activity']){
  const samples=runs.map(rows=>rows.filter(row=>row.workload===workload));
  const reference=samples[0][0].measurements[0];
  const canonical=(row:any)=>row.stateRows.map((state:any)=>{
    if(state.kind!=='season'&&state.kind!=='show')return state;
    assert.equal(state.watched,true);
    assert.equal(state.completed_episodes,state.total_episodes);
    return {...state,play_count:1};
  });
  for (const [index,rows] of samples.entries()) {
    assert.deepEqual(rows.map(row=>row.repeat).sort(),[0,1,2]);
    for(const row of rows) {
      assert.equal(row.latencyMs,80);
      assert.equal(row.records,reference.counts.watches);
      for(const m of row.measurements) {
        for(const key of ['factFingerprint','identityFingerprint','linkFingerprint','valueFingerprint','counts'])
          assert.deepEqual(m[key],reference[key],workload+' '+variants[index]+' '+key);
        assert.deepEqual(canonical(m),canonical(reference));
        assert.equal(m.outcome.imported,m.phase==='cold'?(workload==='show-activity'?56:row.records):0);
        if(index) {
          assert.equal(m.bulkRows,m.phase==='cold'?(workload==='show-activity'?48:row.records):0);
          for(const state of m.stateRows.filter((s:any)=>['season','show'].includes(s.kind)))assert.equal(state.play_count,1);
        }
      }
    }
    const scope=rows.map(row=>row.measurements[0]);
    const measure=(key:string,phase=0)=>median(rows.map(row=>row.measurements[phase][key]));
    const first=scope.map(m=>m.firstUsableMs).filter(value=>value!==null);
    results.push({workload,variant:variants[index],coldMs:Math.round(measure('elapsedMs')),queries:measure('queryCount'),reads:measure('providerCalls'),
      firstWatchMs:first.length>=2?Math.round(median(first)):null,firstWatchSamples:first.length,
      warmMs:Math.round(measure('elapsedMs',1)),warmQueries:measure('queryCount',1),warmReads:measure('providerCalls',1),
      cpuMs:Math.round(measure('cpuMs')),peakInflight:measure('peakProviderInflight'),
      medianPeakRssMiB:Math.round(median(rows.map(row=>row.peakRssBytes))/1048576),
      probeP95Ms:Math.round(median(rows.map(row=>row.foregroundProbeP95Ms))*100)/100,
      individualColdMs:scope.map(m=>Math.round(m.elapsedMs))});
  }
}
console.log(JSON.stringify({source:'generated fixtures, dedicated migrated PostgreSQL, 80ms TMDB response latency, unpaced simulated Trakt, three samples per case',
  variants,watchProbe:'25ms sampling. Null if fewer than two samples observed a first commit before completion.',
  acceptance:'Same watches, source references, dated links, sync values, external aliases, counts and observed state except parent play_count. Grouped complete show and season expected once. Snapshot provenance not equivalent.',
  results},null,2));
