// Sensitivity test only. Run under both checkouts, changing only the
// director, creator and writer starting weights in the comparison copy.
import {fixtures,genres,screens,type Title} from '../2026-12-30-taste-viewers/fixtures';
const {trainPersonalTaste,scorePersonalTaste} = await import(process.cwd()+'/src/lib/social/taste-personal.ts');
const {viewer,targets,id} = fixtures('crew-test');
const history = viewer(21).ratings.map(({t}) => t);
const unit = (key:string) => parseInt(id(key).slice(0,8),16)/2**32;
function identity(t:Title, role:string, n:number) {
  return Math.floor(n*unit(role+'/'+t.key));
}
function role(t:Title,name:string,n:number,start:number) {
  const i = start+identity(t,name,n);
  return {id:'tmdb:'+i,name:'Performer '+i};
}
function features(t:Title) {
  const director = role(t,'director',18,100);
  return {genres:t.genres.map(i => ({id:String(i),name:genres[i]})),
    [t.medium === 'movie' ? 'directors' : 'creators']:[director],
    writers:[role(t,'writer',24,200)],
    cast:[{...role(t,'lead',22,300),order:0},{...role(t,'guest',34,400),order:101}]};
}
for (const [preference,acting,crew] of [['actor',1.2,0],['both',.6,.6],['crew',0,1.2]] as const) {
  for (const budget of [10,100]) {
    let pairs=0,wins=0,liked=0,low=0,fives=0,high=0;
    for (const medium of screens) for (let person=0;person<6;person++) {
      const opinion = (key:string) => 2*unit(person+'/'+medium+'/'+key)-1;
      function stars(t:Title) {
        const g = opinion('genre'+t.genres[0]);
        const lead = opinion('lead'+identity(t,'lead',22));
        const director = opinion('director'+identity(t,'director',18));
        const writer = opinion('writer'+identity(t,'writer',24));
        const raw = 3.5 + g + acting*lead + crew*(director+writer)/Math.sqrt(2) + .6*opinion(t.key);
        return Math.max(.5,Math.min(5,Math.round(raw*2)/2));
      }
      const rows = history.filter(t => t.medium === medium).slice(0,budget).map(t => ({
        features:features(t), work:{id:t.id,kind:medium,medium,rating:stars(t),implicit:0,explicit:0,
          consumed:true,chosen:true,repeated:false},
      }));
      const model=trainPersonalTaste(medium,rows);
      const predictions = targets.filter(t => t.medium === medium).map(t =>
        ({stars:stars(t),score:scorePersonalTaste(model,features(t),{details:false}).score ?? 50}));
      for (const a of predictions) {
        if (a.stars>=4) { liked++; if (a.score<50) low++; }
        if (a.stars===5) { fives++; if (a.score>=80) high++; }
        for (const b of predictions) if (a.stars>b.stars) {
          pairs++;
          wins+=(Math.sign(a.score-b.score)+1)/2;
        }
      }
    }
    console.log([preference,budget,(100*wins/pairs).toFixed(2),liked,low,fives,high].join(','));
  }
}
