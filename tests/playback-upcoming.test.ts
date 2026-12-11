import {expect,test} from 'bun:test';
import {upcomingEpisodeLabel} from '../src/lib/playback/upcoming';
const now=Date.parse('2026-12-11T23:30:00Z');
test('upcoming episode labels use calendar days without inventing an airtime',()=>{
  expect(upcomingEpisodeLabel('2026-12-11',now)).toBe('Today');
  expect(upcomingEpisodeLabel('2026-12-12',now)).toBe('1 day');
  expect(upcomingEpisodeLabel('2026-12-14',now)).toBe('3 days');
  expect(upcomingEpisodeLabel('2027-01-01',now)).toBe('21 days');
});
test('past, absent and invalid air dates do not become upcoming labels',()=>{
  for(const value of [null,undefined,'','2026-12-10','2026-13-01','2026-02-31','not-a-date','2026-12-12T20:00:00Z'])
    expect(upcomingEpisodeLabel(value,now)).toBeUndefined();
});
test('calendar labels remain correct across leap days and UTC midnight',()=>{
  expect(upcomingEpisodeLabel('2028-03-01',Date.parse('2028-02-28T23:59:59Z'))).toBe('2 days');
  expect(upcomingEpisodeLabel('2026-12-12',Date.parse('2026-12-12T00:00:01Z'))).toBe('Today');
});
test('same-day releases count hours only with an explicit, zoned airtime',()=>{
  const current=Date.parse('2026-12-11T12:00:00Z');
  expect(upcomingEpisodeLabel('2026-12-11',current,'2026-12-11T15:00:00Z')).toBe('3 hours');
  expect(upcomingEpisodeLabel('2026-12-11',current,'2026-12-11T13:00:00+00:00')).toBe('1 hour');
  expect(upcomingEpisodeLabel('2026-12-11',current,'2026-12-11T12:30:00Z')).toBe('1 hour');
  expect(upcomingEpisodeLabel('2026-12-11',current,'2026-12-11T11:00:00Z')).toBeUndefined();
  for(const value of ['2026-12-11','2026-12-11T15:00:00','not-a-date'])
    expect(upcomingEpisodeLabel('2026-12-11',current,value)).toBe('Today');
});
