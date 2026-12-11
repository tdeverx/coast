import {expect,test} from 'bun:test';
import {actualPlayedDelta,acceptedPlayedTime,listenReached,videoPlaybackMinimum} from '../src/lib/playback/listening';
test('video qualification uses the shorter of two minutes and a quarter runtime',()=>{
 expect(videoPlaybackMinimum(60)).toBe(15);expect(videoPlaybackMinimum(300)).toBe(75);
 expect(videoPlaybackMinimum(480)).toBe(120);expect(videoPlaybackMinimum(7200)).toBe(120);
 for(const duration of [0,-1,NaN,Infinity,null,undefined])expect(videoPlaybackMinimum(duration)).toBe(120);
 expect(acceptedPlayedTime(0,60,1,true)).toBeLessThan(videoPlaybackMinimum(60));
});
test('seeking, pauses, buffering and reverse progress earn no listen time',()=>{expect(actualPlayedDelta(0,100,1,true)).toBe(0);expect(actualPlayedDelta(0,1,1,false)).toBe(0);expect(actualPlayedDelta(5,2,1,true)).toBe(0);expect(actualPlayedDelta(0,1,1,true,true)).toBe(0);expect(actualPlayedDelta(0,1,1,true)).toBe(1);});
test('threshold uses actual played time and the session preference',()=>{expect(listenReached(49,100,50)).toBe(false);expect(listenReached(50,100,50)).toBe(true);expect(listenReached(50,100,100)).toBe(false);expect(listenReached(0,0,50)).toBe(false);expect(acceptedPlayedTime(10,100,2,true)).toBe(12.25);expect(acceptedPlayedTime(10,12,2,false)).toBe(10);});
test('full native traversal reports tolerate clock sampling without accepting arbitrary elapsed playback',()=>{expect(listenReached(acceptedPlayedTime(0,12,11.9,true),12,100)).toBe(true);expect(listenReached(acceptedPlayedTime(0,12,1,true),12,100)).toBe(false);});
