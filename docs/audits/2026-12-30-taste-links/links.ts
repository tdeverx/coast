import {createHash} from 'node:crypto';
import {strict as assert} from 'node:assert';
import {writeFileSync} from 'node:fs';
import {trainPersonalTaste, scorePersonalTaste, type PersonalTasteObservation} from '../../../src/lib/social/taste-personal';
import {ratingUtility} from '../../../src/lib/social/taste-selected-audience';
import {validatedFriendContextV2, compareFriendItemV2} from '../../../src/lib/social/friend-taste-v2';

// A counterfactual study. Some fields deliberately represent data Coast
// does not have. These examples must never be used as product coefficients.
const set = process.argv[2];
assert(['smoke', 'development', 'validation'].includes(set));
const clamp = (x:number, low=0, high=100) => Math.min(high, Math.max(low, x));
const rating = (n:number) => clamp(Math.round(2*n)/2, .5, 5);
const date = (i:number, hour:number) => new Date(Date.UTC(2021,0,1+i,hour)).toISOString();
const names = (kind:string, id:number) => [{id:kind+'-'+id, name:kind+' '+id}];
const credit = (id:number) => [{id:'tmdb:'+id, name:'Credit '+id}];
const mean = (x:number[]) => x.reduce((a,b)=>a+b,0)/x.length;
const runs = [];

for(let viewer=0; viewer<(set==='smoke'?2:24); viewer++) {
  const key = ['links-v1',set,viewer].join('/');
  const u = (s:string) => createHash('sha256').update(key+'/'+s).digest().readUInt32LE(0)/2**32;
  const taste = (s:string) => 2*u('opinion/'+s)-1;
  const partnership = Math.floor(u('preferred-pair')*6);
  const exception = Math.floor(u('preferred-subject')*6);
  const actor = Math.floor(u('preferred-actor')*10);
  // A preference may generalise strongly, weakly or in the opposite direction.
  const across = 1.3*u('shared')-.3;
  const specialist = viewer%4;
  function invent(n:number) {
    const draw = (s:string) => u(n+'/'+s);
    const pick = (s:string,count:number) => Math.floor(draw(s)*count);
    const noise = (s:string) => draw(s+'/a')+draw(s+'/b')+draw(s+'/c')-1.5;
    const genre=pick('genre',6), tone=draw('mix')<.35 ? genre : pick('tone',6);
    const writer=pick('writer',6), director=draw('team')<.42 ? writer : pick('director',6);
    const cast=pick('cast',10), lead=draw('lead')<.58;
    const love=cast===actor, like=cast===(actor+1)%10;
    const short=draw('duration')<.5, longForm=draw('limited')<.57;
    const paired=writer===director && writer===partnership;
    const narrow=genre===exception && genre===tone;
    const topic=genre===exception ? (narrow?1.15:-.85) : .71*taste('g'+genre);
    const creative=.33*taste('w'+writer)+.29*taste('d'+director)+(paired?1.05:0);
    const theme=topic+.42*taste('tone'+tone)+.38*taste('combination'+genre+'/'+tone);
    const performer=.35*taste('actor'+cast)+(love ? .45 : like ? .2 : 0);
    const source=.65*noise('source')+.4*theme;
    const sourceSeen=draw('adaptation')<.55;
    const sharedSource=sourceSeen ? rating(3.3+source+noise('first-reading')) : null;
    const style=.35*taste('format'+Number(longForm));
    const core=theme+creative+performer*(lead?1:.14)+style+across*source;
    const series=draw('series')<.66;
    const story=series ? 1.05*noise('family') : 0;
    const newWriter=draw('writer-left')<.23, newLead=draw('lead-left')<.17;
    const newStudio=draw('studio-left')<.17, newDirector=draw('director-left')<.16;
    const change=Number(newWriter||newLead||newStudio||newDirector);
    const back=series && !!change && draw('comes-back')<.48;
    const disruption=.45*Number(newWriter)+.5*Number(newLead)+.36*Number(newStudio)+.35*Number(newDirector);
    const quality=series ? noise('earlier-quality')-disruption : 0;
    // Both the vote trend and the change happened before the candidate.
    // The candidate's own stars, viewing behaviour and reviews stay hidden.
    const trend=quality+.5*noise('earlier-audience');
    const turnout=pick('turnout',600);
    const previousAudience=series ? trend*turnout/(turnout+50) : 0;
    const prior=theme+story+.25*creative+quality;
    const early=series ? rating(3.35+theme+story+noise('opening')) : null;
    const last=series ? rating(3.35+prior+noise('last')) : null;
    const busy=draw('busy')<.33;
    const effort=Number(busy)*(short ? .1 : .6)+Number(longForm)*.16;
    const inclination=prior+noise('stop')-effort;
    const dropped=series && inclination<-.8;
    const paused=series && !dropped && inclination<-.28;
    const behind=series && !dropped && !paused && inclination<.12;
    const replay=series && prior+noise('return')>1.04;
    const completed=series && !dropped && !paused && !behind;
    const restored=back ? disruption : 0;
    const interest=.73*core+.46*story+(lead ? .55 : love ? .71 : .05)*Number(like||love)
      -effort+.25*Number(replay)+.32*restored+1.4*noise('will-start');
    const enjoyment=core+.62*story+.31*(quality+restored)+.22*noise('unseen-style');
    const stars=rating(3.4+.28*taste('generosity')+enjoyment+1.42*noise('rating'));
    const consent=draw('visible')>.18;
    const agreement=specialist===0 ? 1 : specialist===1 ? (genre%2?-1:1) : specialist===2 ? 0 : -1;
    const friendStars=consent ? rating(3.45+agreement*enjoyment+1.45*noise('peer')) : null;
    return {n, genre, tone, writer, director, cast, lead, love, like, short, longForm, sharedSource,
      series, newWriter, newLead, newStudio, newDirector, back, previousAudience, early, last,
      dropped, paused, behind, completed, replay, busy, stars, friendStars, started:Number(interest>0),
      placebo:draw('unrelated'), features:{genres:names('Subject',genre),tags:names('Mood',tone),
        writers:credit(100+writer), directors:credit(200+director), cast:credit(300+cast)}};
  }
  type Example = ReturnType<typeof invent>;
  const items=Array.from({length:560},(_,n)=>invent(n));
  const history=items.slice(0,240), past=items.slice(240,400), future=items.slice(400);
  const observations=(data:Example[]):PersonalTasteObservation[]=>data.map(t=>({features:t.features,work:{
    id:'work'+t.n, kind:'show', medium:'show', rating:t.stars, explicit:0, implicit:3,
    chosen:true, consumed:true, repeated:false}}));
  const model=trainPersonalTaste('show',observations(history),{asOf:Date.UTC(2020,0,1)});
  const refit=trainPersonalTaste('show',observations([...history,...past]),{asOf:Date.UTC(2020,0,1)});
  const base=(t:Example)=>scorePersonalTaste(model,t.features,{details:false}).score??50;
  const ledger=past.map(t=>({id:'work'+t.n, genres:[String(t.genre)], personal:base(t),
    friendStars:t.friendStars,viewerStars:t.stars,friendObservedAt:date(t.n,5),
    predictedAt:date(t.n,12), viewerRatedAt:date(t.n,17)}));
  const gates=new Map(Array.from({length:6},(_,n)=>[n,validatedFriendContextV2(ledger,'unseen','rating',[String(n)]).gate]));
  function peer(t:Example,score:number) {
    return compareFriendItemV2(score,t.friendStars,gates.get(t.genre)!).assistedScore??score;
  }
  const typical=mean(history.map(t=>t.stars));
  function estimate(test:(s:Example)=>boolean){
    const rows=history.filter(test);
    return rows.reduce((sum,x)=>sum+x.stars-typical,0)/(rows.length+3);
  }
  function context(t:Example) {
    const pair=estimate(s=>s.director===t.director && s.writer===t.writer);
    const separate=estimate(s=>s.writer===t.writer)+estimate(s=>s.director===t.director);
    const moods=estimate(s=>s.tone===t.tone && s.genre===t.genre);
    const subjects=estimate(s=>s.genre===t.genre)+estimate(s=>s.tone===t.tone);
    const former=t.early===null?0:t.early-3;
    const recent=t.last===null?0:t.last-3;
    const changes=[+t.newWriter,+t.newDirector,+t.newLead,+t.newStudio].map(n=>n*Number(t.series));
    const change=Number(changes.some(Boolean));
    const dip=Math.max(0,-t.previousAudience);
    const exits=[Number(t.dropped),Number(t.paused),Number(t.behind)];
    const actor=estimate(s=>s.cast===t.cast);
    const absence=Number(t.dropped)+Number(t.paused)/2+Number(t.behind)/4;
    const contextWeight=1/(1+change+dip);
    const busy=Number(t.busy);
    return {
      subjects:[moods,moods-subjects],
      teams:[pair,pair-separate],
      roles:[actor*Number(t.lead),+t.like,+t.love,+t.like*Number(!t.lead),+t.love*Number(!t.lead)],
      adaptations:[Number(t.sharedSource!==null),t.sharedSource===null?0:t.sharedSource-3],
      collections:[+t.series,former,recent,Math.max(former,recent)],
      stops:exits,
      changes:[...changes,t.previousAudience,+t.back,change*(recent-former),
        ...exits.flatMap(stop=>[...changes.map(c=>stop*c),stop*dip,stop*change*dip,
          stop*Number(t.back),stop*change*(former-recent)])],
      returns:[+t.completed,+t.replay,Number(t.replay && recent<0),busy,+t.short,+t.longForm,busy*+t.short,busy*+t.longForm],
      discounted:[absence*contextWeight],
      control:[t.placebo]
    };
  }
  const cases=[...past,...future].map(t=>({t,x:context(t),base:base(t)}));
  type Input=keyof ReturnType<typeof context>;
  const channels=Object.keys(cases[0].x) as Input[];
  const useful=channels.filter(k=>k!=='control' && k!=='discounted');
  const startRate=mean(past.map(t=>t.started));
  const predictions=future.map((t,i)=>({stars:t.stars,started:t.started,
    scores:{v1:cases[past.length+i].base, refit:scorePersonalTaste(refit,t.features,{details:false}).score??50} as Record<string,number>,
    attention:{v1:startRate} as Record<string,number>}));
  function trial(name:string, fields:Input[], friends:boolean) {
    const x=cases.map(row=>fields.flatMap(k=>row.x[k]));
    const earlier=x.slice(0,past.length);
    // Estimate residuals from earlier forecasts. Shrink coefficients on
    // small samples and keep the unseen titles entirely outside fitting.
    const center=x[0].map((_,j)=>mean(earlier.map(row=>row[j])));
    const design=x.map(row=>row.map((v,j)=>v-center[j]));
    function fit(residuals:number[]) {
      const y=[...residuals], beta=center.map(()=>0);
      for(let step=0;step<32;step++) for(let j=0;j<center.length;j++) {
        let sum=0,mass=0;
        for(let i=0;i<y.length;i++){
          const v=design[i][j];
          sum+=v*y[i];
          mass+=v*v;
        }
        const delta=(sum-16*beta[j])/(16+mass);
        for(let i=0;i<y.length;i++)y[i]-=design[i][j]*delta;
        beta[j]+=delta;
      }
      return (i:number)=>design[i].reduce((s,n,j)=>s+n*beta[j],0);
    }
    const interest=fit(past.map(t=>t.started-startRate));
    const rating=fit(past.map((t,i)=>ratingUtility(t.stars)-cases[i].base));
    for(let i=0;i<future.length;i++) {
      const j=past.length+i, {t,base}=cases[j];
      const score=Math.round(clamp(base+rating(j)));
      predictions[i].scores[name]=friends?peer(t,score):score;
      predictions[i].attention[name]=clamp(startRate+interest(j),0,1);
    }
  }
  for(const field of channels)trial(field,[field],false);
  trial('friends',[],true);
  trial('stops-and-changes',['stops','changes'],false);
  trial('discounted-instead',[...useful.filter(k=>k!=='stops' && k!=='changes'),'discounted'],true);
  trial('without-exits',useful.filter(k=>k!=='stops' && k!=='changes'),true);
  trial('all-plus-control',[...useful,'control'],true);
  trial('all',useful,true);
  trial('without-friends',useful,false);
  for(const field of useful)trial('without-'+field,useful.filter(k=>k!==field),true);
  runs.push({viewer:'reader-'+(viewer+1),rows:predictions});
}
writeFileSync(process.argv[3],JSON.stringify({set,runs}),{flag:'wx'});
