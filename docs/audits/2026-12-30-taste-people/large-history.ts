// One model with 1,000 ratings and long casts. Compare the output digest as well as peak memory.
const {trainPersonalTaste} = await import(process.cwd()+'/src/lib/social/taste-personal.ts');
const history = Array.from({length:1000},(_,i)=>({
  work:{id:'film'+i,kind:'movie',medium:'movie',rating:i%5+1,explicit:0,implicit:0,consumed:true,chosen:true,repeated:i%4===0},
  features:{genres:[{id:'g'+(i%20),name:'Genre '+i%20}],cast:Array.from({length:120},(_,j)=>{
    const id = j<8 || j===119 ? j*10+i%10+1 : 50000+i*120+j;
    return {id:'tmdb:'+id, name:'Actor '+id,order:j};
  })}
}));
Bun.gc(true);
const start=performance.now(), rss=process.resourceUsage().maxRSS;
const model=trainPersonalTaste('movie',history);
const ms=performance.now()-start, max=process.resourceUsage().maxRSS;
console.log({ms:Math.round(ms),initialPeakKiB:rss,peakKiB:max,traits:model.affinities.length,
  model:
  new Bun.CryptoHasher('sha256').update(JSON.stringify(model)).digest('hex').slice(0,12)});
