import {classifyCredits} from '../src/lib/playback/credits';
import {expect,test} from 'bun:test';
import {actualPlayedDelta,acceptedPlayedTime,listenReached,videoPlaybackMinimum,videoCompletionReached,videoAutoplayReached} from '../src/lib/playback/listening';
test('video qualification uses the shorter of two minutes and a quarter runtime',()=>{
 expect(videoPlaybackMinimum(60)).toBe(15);expect(videoPlaybackMinimum(300)).toBe(75);
 expect(videoPlaybackMinimum(480)).toBe(120);expect(videoPlaybackMinimum(7200)).toBe(120);
 for(const duration of [0,-1,NaN,Infinity,null,undefined])expect(videoPlaybackMinimum(duration)).toBe(120);
 expect(acceptedPlayedTime(0,60,1,true)).toBeLessThan(videoPlaybackMinimum(60));
});
test('seeking, pauses, buffering and reverse progress earn no listen time',()=>{expect(actualPlayedDelta(0,100,1,true)).toBe(0);expect(actualPlayedDelta(0,1,1,false)).toBe(0);expect(actualPlayedDelta(5,2,1,true)).toBe(0);expect(actualPlayedDelta(0,1,1,true,true)).toBe(0);expect(actualPlayedDelta(0,1,1,true)).toBe(1);});
test('threshold uses actual played time and the session preference',()=>{expect(listenReached(49,100,50)).toBe(false);expect(listenReached(50,100,50)).toBe(true);expect(listenReached(50,100,100)).toBe(false);expect(listenReached(0,0,50)).toBe(false);expect(acceptedPlayedTime(10,100,2,true)).toBe(12.25);expect(acceptedPlayedTime(10,12,2,false)).toBe(10);});
test('full native traversal reports tolerate clock sampling without accepting arbitrary elapsed playback',()=>{expect(listenReached(acceptedPlayedTime(0,12,11.9,true),12,100)).toBe(true);expect(listenReached(acceptedPlayedTime(0,12,1,true),12,100)).toBe(false);});

test('early outro cannot hand off until both the completion threshold and real-viewing minimum qualify',()=>{
 expect(videoCompletionReached(135,180,135)).toBe(false);
 expect(videoCompletionReached(162,180,44)).toBe(false);
 expect(videoCompletionReached(162,180,45)).toBe(true);
 expect(videoCompletionReached(135,180,180)).toBe(false);
 for(const duration of [0,-1,NaN,Infinity])expect(videoCompletionReached(180,duration,180)).toBe(false);
});

test('authoritative early terminal credits qualify watched and autoplay with unchanged actual-play minimum',()=>{
 const credits=classifyCredits(180,[{type:'Outro',start:120,end:180}],[]);
 expect(credits).toMatchObject({completionAt:120,autoplayAt:120,reason:'terminal'});
 expect(videoCompletionReached(120,180,44,credits)).toBe(false);
 expect(videoCompletionReached(120,180,45,credits)).toBe(true);
 expect(videoAutoplayReached(120,180,45,credits)).toBe(true);
});
test('overlapping duplicate credits use their later common start, never the earlier conflicting start',()=>{
 const credits=classifyCredits(180,[{type:'Outro',start:100,end:180},{type:'Outro',start:130,end:180}],[]);
 expect(credits).toMatchObject({completionAt:130,autoplayAt:130,outros:[{start:130,end:180}]});
 expect(videoCompletionReached(129,180,120,credits)).toBe(false);
 expect(videoCompletionReached(130,180,120,credits)).toBe(true);
});
test('watched is independent of later Preview, split credits, tails and chapter boundaries',()=>{
 for(const segments of [
  [{type:'Outro',start:120,end:140},{type:'Outro',start:140,end:160},{type:'Preview',start:160,end:180}],
  [{type:'Outro',start:120,end:140},{type:'Outro',start:145,end:160},{type:'Preview',start:160,end:180}],
  [{type:'Outro',start:120,end:138}],
 ]){
  const credits=classifyCredits(180,segments,[]);
  expect(credits.completionAt).toBe(120);expect(credits.autoplayAt).toBe(180);
  expect(videoCompletionReached(120,180,45,credits)).toBe(true);
  expect(videoAutoplayReached(162,180,120,credits)).toBe(false);
 }
 const chapter=classifyCredits(180,[{type:'Outro',start:120,end:180}],[{start:120},{start:145}]);
 expect(chapter).toMatchObject({completionAt:120,autoplayAt:180,reason:'later-content'});
});
test('separate and merely adjacent phases stay separate and only the last safe phase starts credits UI',()=>{
 for(const later of [140,145]){
  const credits=classifyCredits(180,[{type:'Outro',start:120,end:140},{type:'Outro',start:later,end:180}],[]);
  expect(credits.outros).toHaveLength(2);expect(credits.completionAt).toBe(120);expect(credits.autoplayAt).toBe(later);
  expect(videoAutoplayReached(later-1,180,120,credits)).toBe(false);
  expect(videoAutoplayReached(later,180,120,credits)).toBe(true);
 }
});
test('long terminal credits open at the common marker while later content still blocks automatic handoff',()=>{
 const duration=5535.808,segments=[5106.18,5106.184].map(start=>({type:'Outro',start,end:duration}));
 const credits=classifyCredits(duration,segments,[{start:5106.18}]);
 expect(credits).toMatchObject({completionAt:5106.184,autoplayAt:5106.184,reason:'terminal'});
 expect(videoAutoplayReached(5106.18,duration,120,credits)).toBe(false);
 expect(videoAutoplayReached(5106.184,duration,119,credits)).toBe(false);
 expect(videoAutoplayReached(5106.184,duration,120,credits)).toBe(true);
 expect(classifyCredits(duration,segments,[{start:5310}])).toMatchObject({reason:'later-content',autoplayAt:duration});
 expect(classifyCredits(8890,[{type:'Outro',start:8235,end:8890}],[]).autoplayAt).toBe(8235);
});
test('unverified or contradictory ranges do not trigger the credits transition',()=>{
 const unverified=classifyCredits(180,[{type:'Outro',start:120,end:180}]);
 const conflicting=classifyCredits(180,[{type:'Outro',start:120,end:180},{type:'Outro',start:120,end:169}],[]);
 expect(unverified.reason).toBe('ambiguous');expect(conflicting.reason).toBe('later-content');
 for(const credits of [unverified,conflicting]){
  expect(credits.autoplayAt).toBe(180);
  expect(videoCompletionReached(credits.completionAt,180,120,credits)).toBe(true);
 }
 const unusable=classifyCredits(180,[{type:'Outro',start:170,end:160}],[]);
 expect(unusable.completionAt).toBe(162);expect(videoCompletionReached(161,180,120,unusable)).toBe(false);
 expect(classifyCredits(180,[],[]).completionAt).toBe(162);
 expect(classifyCredits(180,Array.from({length:257},()=>({type:'Outro',start:120,end:180})),[]).completionAt).toBe(162);
});
