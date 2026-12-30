// One model with 1,000 films and 120 credits per film. The first N have stars and the rest have only private answers.
const {fitWithTitleAnswers, withoutTitleAnswer,scoreTasteV2} = await import(process.cwd()+'/src/lib/social/taste-v2.ts');
const history = Array.from({length:1000},(_,i)=>({
  work:{id:'film'+i,kind:'movie',medium:'movie',rating:i%5+1,explicit:0,implicit:0,consumed:true,chosen:true,repeated:i%4===0},
  features:{genres:[{id:'g'+(i%20),name:'Genre '+i%20}],cast:Array.from({length:120},(_,j)=>{
    const id = j<8 || j===119 ? j*10+i%10+1 : 50000+i*120+j;
    return {id:'tmdb:'+id, name:'Actor '+id,order:j};
  })}
}));
const votes=history.map((t,i)=>({...t,answer:[-2,-1,1,2][i%4],work:{...t.work,rating:null,consumed:false,chosen:false,repeated:false}}));
const keep=Number(process.argv[2] ?? 0);
const before=performance.now();
const {model}=fitWithTitleAnswers('movie',history.slice(0,keep),votes.slice(keep),{},true);
const elapsed=performance.now()-before;
const peak=process.resourceUsage().maxRSS;
console.log({keep,elapsed,peak,traits:model.affinities.length,rawBytes:JSON.stringify(model).length, check:new Bun.CryptoHasher('sha256').update(JSON.stringify(model)).digest('hex').slice(0,16)});
const start=performance.now();
for (const {work,features} of votes.slice(keep)) scoreTasteV2(withoutTitleAnswer(model,work.id),features);
console.log('score time',performance.now()-start);
