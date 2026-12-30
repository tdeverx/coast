import {expect,test} from 'bun:test';
import {statedGenres,tasteOf,traitsOf,wordOf,type Rated,type Said,type Statement,type Trait} from '../src/lib/social/taste-said';
import {topics} from '../src/lib/topics';

const names=new Map<Trait,string>();
const about=(id:string,studio:string,genres:string[],tags:string[]=[],by?:string)=>({id,title:id,traits:traitsOf({genres,tags,studios:[studio],by:by?[by]:[]},names)});
const anime=(id:string,studio:string,by?:string)=>about(id,studio,['Animation','Fantasy'],['anime'],by);
const said=(...all:[Trait,Said,boolean?][]):Statement[]=>all.map(([trait,how,sure=false])=>({trait,name:trait,how,sure}));
const taste=(statements:Statement[],rated:Rated[])=>tasteOf(statements,rated,trait=>names.get(trait)??trait);
const ghibli=[['Spirited Away',5],['My Neighbor Totoro',5],['Princess Mononoke',4.5]].map(([id,stars])=>({...anime(id as string,'Studio Ghibli','Hayao Miyazaki'),stars:stars as number}));

test('equivalent science fiction labels work across subjects and genres without fuzzy matching', () => {
  const spellings = ['SciFi', 'sci fi', 'sci-fi', 'SCI‑FI', 'Science Fiction', 'science-fiction'];
  const seeds = statedGenres(said(['genre:science fiction', 2]));
  for (const word of spellings) {
    expect(traitsOf({genres:[word], tags:[word]})).toEqual(['genre:science fiction']);
    expect(seeds).toContain(word.toLowerCase());
  }
  expect(traitsOf({tags:['science', 'scientific', 'fiction', 'sci-fit']})).toEqual([]);
  const work = about('Moon', 'Cloud', ['Science Fiction']);
  const stated = taste(said(['genre:scifi', 1], ['genre:science fiction', -1]), []);
  expect(stated.matchOf(work, null).score).toBe(taste(said(['genre:science fiction', 1]), []).matchOf(work, null).score);
  expect(taste(said(['genre:sci-fi & fantasy', -2]), []).matchOf(work, null).hidden).toBe(false);
});

test('a compound keeps its name and provides both of its topics', () => {
  const apart = traitsOf({genres:['Romance'], tags:['Queer']});
  expect(traitsOf({tags:['Queer romance']})).toEqual(['genre:queer romance', ...apart]);
  expect(statedGenres(said(['genre:romance',1]))).toContain('queer romance');
  expect(new Set(traitsOf({genres:['Romance'], tags:['Gay romance','Queer']}))).toEqual(
    new Set([...apart, 'genre:gay romance', 'genre:queer romance']));
  expect(traitsOf({tags:['Queer']})).not.toContain('genre:romance');
});

test('likes and loves never lower a match, dislikes and hates never raise one', () => {
  const work = about('Sky', 'Cloud', ['Drama', 'History']);
  const likes = taste(said(['genre:drama', 1], ['genre:history', 1]), []);
  expect(likes.matchOf(work, 95).score).toBe(95);
  for (const how of [1, 2, -1, -2] as const) {
    const one = taste(said(['genre:drama', how]), []);
    for (let base = 0; base <= 100; base++) {
      const { score } = one.matchOf(work, base);
      expect(score).not.toBeNull();
      if (how > 0) expect(score!).toBeGreaterThanOrEqual(base);
      else expect(score!).toBeLessThanOrEqual(base);
    }
  }
  expect(likes.matchOf(work, 50).score).toBeGreaterThan(50);
});

test('a narrow exception can temper a statement without reversing its direction', () => {
  const work = about('Sky', 'Cloud', ['Drama']);
  const rated = ['Rain', 'Sun'].map(id => ({ ...about(id, 'Cloud', ['Drama']), stars: 1 }));
  expect(taste(said(['genre:drama', 1]), rated).matchOf(work, 95).score).toBe(95);
  const exception = taste(said(['genre:drama', -1]), rated.map(r => ({ ...r, stars: 5 })));
  expect(exception.matchOf(work, 5).score).toBe(5);
  const unprompted = taste([], rated.map(r => ({...r, stars:5}))).matchOf(work, null).score!;
  expect(unprompted).toBeGreaterThan(50);
  expect(exception.matchOf(work, null).score!).toBeLessThanOrEqual(unprompted);
  expect(taste(said(['genre:drama', 1]), rated).matchOf(work, null).score!).toBeGreaterThanOrEqual(50);
});

test('sequels count once and a title cannot supply its own pending prediction', () => {
  const rated = ['Rain', 'Sun'].map(id => ({...about(id, 'Cloud', ['Drama']), stars: 5}));
  const work = about('Sky', 'Cloud', ['Drama']);
  const same = rated.map(row => ({...row, family:'Seasons'}));
  expect(taste([], same).matchOf(work, null).score).toBeNull();
  expect(taste(said(['genre:drama', -1]), same).matchOf(work, null).exception).toBeUndefined();
  expect(taste([], rated).matchOf(rated[0], null).score).toBeNull();
  expect(taste([], rated).matchOf(work, null).score).toBeGreaterThan(50);
});

test('adding another preference moves only in its own direction, even with mixed exceptions', () => {
  const work = about('Sky', 'Cloud', ['Drama', 'History'], ['Anime'], 'Sky Writer');
  const options = [-2, -1, 0, 1, 2] as const;
  for (const stars of [1, 5]) {
    const rated = ['Rain', 'Sun', 'Wind'].map(id => ({...about(id, 'Cloud', ['Drama']), stars}));
    for (const broad of options) for (const narrow of options) {
      const initial = said(['genre:history', 1], ['tag:anime', -1]);
      if (broad) initial.push(...said(['genre:drama', broad]));
      if (narrow) initial.push(...said(['studio:cloud', narrow]));
      const before = taste(initial, rated);
      for (const how of [-2, -1, 1, 2] as const) {
        for (const trait of ['genre:drama', 'studio:cloud', 'by:sky writer'] as const) {
          if (initial.some(s => s.trait === trait)) continue;
          const after = taste([...initial, ...said([trait, how])], rated);
          for (const base of [null, 0, 5, 20, 50, 79, 95, 100]) {
            const change = after.matchOf(work, base).score! - before.matchOf(work, base).score!;
            expect(change * how).toBeGreaterThanOrEqual(0);
          }
        }
      }
    }
  }
});

test('disliking anime while rating Studio Ghibli high makes Ghibli an exception',()=>{
 const one=taste(said(['tag:anime',-1]),ghibli);
 const ponyo=one.matchOf(anime('Ponyo','Studio Ghibli','Hayao Miyazaki'),80),your=one.matchOf(anime('Your Name','CoMix Wave Films'),80);
 expect(ponyo.score).toBeGreaterThan(75);
 expect(one.suggests(ponyo)).toBe(true);
 expect(your.score).toBeLessThan(50);
 expect(one.suggests(your)).toBe(false);
 expect(one.exceptions()).toEqual([expect.objectContaining({from:'tag:anime',because:'studio:studio ghibli',many:3})]);
 expect(one.reasonsOf(anime('Ponyo','Studio Ghibli'),ponyo)[0]).toMatchObject({good:true,short:'You rate Studio Ghibli high',line:'3 rated 4.8, an exception to anime'});
});
test('one high rating is no exception, and a title is no reason for itself',()=>{
 expect(taste(said(['tag:anime',-1]),ghibli.slice(0,1)).exceptions()).toEqual([]);
 const two=taste(said(['tag:anime',-1]),ghibli.slice(0,2));
 expect(two.matchOf(ghibli[0]!,80).exception).toBeUndefined();
 expect(two.matchOf(anime('Ponyo','Studio Ghibli'),80).exception).toBeDefined();
});
test('an exception can be said outright, and hate lets nothing else through',()=>{
 const one=taste(said(['genre:horror',-2],['studio:a24',2]),[]);
 const witch=one.matchOf(about('The Witch','A24',['Horror']),null),saw=one.matchOf(about('Saw','Lionsgate',['Horror']),90);
 expect(one.suggests(witch)).toBe(true);
 expect(witch.score).toBeGreaterThan(75);
 expect(saw).toMatchObject({hidden:true,against:true});
 expect(saw.score).toBeLessThan(15);
});
test('an exception someone said outright is one reason, not two',()=>{
 const one=taste(said(['tag:anime',-1],['studio:studio ghibli',2]),ghibli),ponyo=anime('Ponyo','Studio Ghibli'),all=one.reasonsOf(ponyo,one.matchOf(ponyo,70));
 expect(all[0]).toMatchObject({trait:'studio:studio ghibli',short:'You love Studio Ghibli',line:'An exception to anime'});
 expect(new Set(all.map(({trait})=>trait)).size).toBe(all.length);
 const too=taste(said(['tag:anime',-1],['studio:studio ghibli',2],['genre:fantasy',2]),ghibli);
 expect(too.reasonsOf(ponyo,too.matchOf(ponyo,70)).map(({trait,line})=>[trait,line])).toEqual(expect.arrayContaining([['genre:fantasy','Counts for less here'],['tag:anime','Hardly counts here, because of the exception']]));
});

test('high ratings from three makers ask whether it is still true, and count for less until then',()=>{
 const rated=[anime('A','One'),anime('B','Two'),anime('C','Three')].map(one=>({...one,stars:5}));
 const asked=taste(said(['tag:anime',-1]),rated),sure=taste(said(['tag:anime',-1,true]),rated),other=anime('D','Four');
 expect(asked.doubts).toEqual([{trait:'tag:anime',how:-1,many:3,stars:5}]);
 expect(sure.doubts).toEqual([]);
 expect(sure.matchOf(other,80).score!).toBeLessThan(asked.matchOf(other,80).score!);
});
test('without anything said a match stays as it was, and still says what it shares',()=>{
 const one=taste([],[{...about('Arrival','Paramount',['Science Fiction']),stars:5}]),dune=about('Dune','Legendary',['Science Fiction']);
 expect(one.matchOf(dune,71)).toMatchObject({score:71,hidden:false});
 expect(one.matchOf(dune,null).score).toBeNull();
 expect(one.reasonsOf(dune,one.matchOf(dune,71))).toEqual([{trait:'genre:science fiction',name:'Science fiction',good:true,short:'Science fiction, like Arrival',line:'You gave it 5 stars',like:'Arrival'}]);
});
test('ten small likes are not one love, and what the page is about does not count',()=>{
 const drama=about('X','Y',['Drama','Romance','History']),likes=taste(said(['genre:drama',1],['genre:romance',1],['genre:history',1]),[]),love=taste(said(['genre:drama',2]),[]);
 expect(likes.matchOf(drama,50).score!).toBeLessThan(love.matchOf(drama,50).score!);
 expect(love.matchOf(drama,50,new Set<Trait>(['genre:drama'])).score).toBe(50);
});
test('every catalogue calls the same thing by its own word',()=>{
 expect(traitsOf({genres:['Sci-Fi & Fantasy']})).toEqual([]);
 expect(traitsOf({genres:['Shoegaze'],tags:['Marvel Cinematic Universe (MCU)','sequel']})).toEqual(['genre:shoegaze','tag:marvel cinematic universe (mcu)','tag:superheroes']);
 expect(wordOf('tag:world war ii','World War II')).toBe('World War II');
 expect(wordOf('genre:horror','Horror')).toBe('horror');
 expect(new Set(topics.map(({trait})=>trait)).size).toBe(topics.length);
 for(const {words} of topics)for(const word of words)expect(word).toBe(word.toLowerCase().trim());
});

test('a joined show uses its own evidence even with strong opposing answers', () => {
  const answers = taste(said(['genre:fantasy', -2], ['genre:scifi', 2]), []);
  function show(tags:string[], genres = ['Sci-Fi & Fantasy']) {
    const unsure:Trait[] = [];
    const traits = traitsOf({genres, tags}, names, unsure);
    return {id:'A', traits, unsure};
  }
  const space = show(['spaceship']), magic = show(['witchcraft']);
  const both = show(['spaceship','witchcraft']), unknown = show([]);
  expect(answers.matchOf(space, 50).score!).toBeGreaterThan(50);
  expect(answers.matchOf(space, 50).hidden).toBe(false);
  expect(answers.matchOf(magic, 50).hidden).toBe(true);
  expect(answers.matchOf(both, 50).hidden).toBe(true);
  expect(unknown.unsure).toEqual(['genre:science fiction','genre:fantasy']);
  for (const score of [null,25,50,85]) for (const trained of [false,true]) {
    expect(answers.matchOf(unknown, score, undefined, trained)).toMatchObject({score, hidden:false, against:false});
  }
  const corroborated = taste(said(['genre:drama', 1], ['genre:science fiction', 2]), []);
  const score = (genres:string[]) => corroborated.matchOf(show([], genres), 50).score!;
  expect(score(['Drama','Sci-Fi & Fantasy'])).toBeGreaterThan(score(['Drama']));
  expect(score(['Drama','Sci-Fi & Fantasy'])).toBeLessThan(score(['Drama','Sci-Fi']));
});
