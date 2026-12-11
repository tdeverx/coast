import { expect, test } from 'bun:test';
import * as v from 'valibot';
import { gameInputSchema, gameSessionInputSchema, playthroughUpdateSchema } from '../src/lib/games/model';
import {gameCard,gameHero} from '../src/lib/games/presentation';

test('game metadata rejects invalid dates and duplicate identities', () => {
  expect(v.safeParse(gameInputSchema, { title: 'Game', releaseDate: '2026-02-30' }).success).toBe(false);
  expect(v.safeParse(gameInputSchema, { title: 'Game', identities: [
    { provider: 'igdb', externalId: '1' }, { provider: 'igdb', externalId: '1' },
  ] }).success).toBe(false);
});
test('game heroes use compact year, certificate and hours without platform/version card captions',()=>{
 const item={id:crypto.randomUUID(),title:'Game',releaseDate:'2015-05-19',platforms:['PC','Switch'],genres:['Adventure'],developers:[],publishers:[],versionCount:2,catalogueFacts:{certificates:[{organization:'PEGI',rating:'18'}],timeToBeat:{hastily:183600,normally:360000}}};
 const hero=gameHero(item);
 expect(hero.captionSubtitle).toBeUndefined();expect(hero.year).toBe(2015);expect(hero.certification).toBe('PEGI 18');expect(hero.durationLabel).toBe('51h');
 expect(gameCard(item).captionSubtitle).toBeUndefined();
 expect(gameCard({...item,collected:true,available:false})).toMatchObject({collected:true,available:false});
 expect(gameHero({...item,catalogueFacts:{timeToBeat:{normally:360000}}}).durationLabel).toBe('100h');
 expect(gameHero({...item,catalogueFacts:{}}).durationLabel).toBeUndefined();
 expect(gameHero({...item,catalogueFacts:{}}).certification).toBeUndefined();
});
test('game play time is bounded and never accepts future sessions or screen progress units', () => {
  const session = { id: crypto.randomUUID(), minutesPlayed: 60, playedAt: '2020-01-01T12:00:00.000Z' };
  expect(v.safeParse(gameSessionInputSchema, session).success).toBe(true);
  for (const minutesPlayed of [0, -1, 1.5, 1441, Infinity])
    expect(v.safeParse(gameSessionInputSchema, { ...session, minutesPlayed }).success).toBe(false);
  expect(v.safeParse(gameSessionInputSchema, { ...session, playedAt: '2999-01-01T00:00:00.000Z' }).success).toBe(false);
  expect(v.safeParse(playthroughUpdateSchema, { positionSeconds: 60 }).success).toBe(false);
  expect(v.safeParse(playthroughUpdateSchema, { progressPercent: 101 }).success).toBe(false);
  expect(v.safeParse(playthroughUpdateSchema, {}).success).toBe(false);
  expect(v.safeParse(playthroughUpdateSchema, { status: 'completed', completedAt: session.playedAt }).success).toBe(true);
  expect(v.safeParse(playthroughUpdateSchema, { status: 'completed', completedAt: '2999-01-01T00:00:00.000Z' }).success).toBe(false);
  expect(v.safeParse(playthroughUpdateSchema, { status: 'in-progress', completedAt: session.playedAt }).success).toBe(false);
});
