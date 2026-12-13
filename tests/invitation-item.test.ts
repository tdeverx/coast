import { expect, test } from 'bun:test';
import { invitationItem } from '../src/lib/sharing/invitation-item';

const card = {
  id:'share', kind:'movie' as const, title:'The Last Light', overview:'Synopsis', genres:['Nature'],
  year:2026, minutes:91, season:null, episode:null, logo:undefined, showTitle:undefined, poster:undefined, backdrop:undefined,
  expiresAt:'2030-01-01T00:00:00Z'
};

test('the screen projection supplies ordinary metadata without any catalogue or personal authority', () => {
  const input = { ...card, ownerId:'private', workId:'private', trailer:'private', showId:'private',
    rating:9, favourite:true, watched:true, progress:65, available:true, href:'/media/private' };
  const result = invitationItem(input);
  expect(result).toMatchObject({id:'invitation:share', kind:'movie', year:2026, runtimeMinutes:91,
    overview:'Synopsis', genres:['Nature'], available:false, rating:null, favourite:false, watched:false, progress:0});
  for (const key of ['ownerId','workId','trailer','showId','href','expiresAt']) expect(result).not.toHaveProperty(key);
});
test('episode numbers are retained without granting navigation to a parent title', () => {
  const result = invitationItem({...card,kind:'episode',season:1,episode:3,showTitle:'Show',logo:'https://image.tmdb.org/t/p/original/logo.png'});
  expect(result).toMatchObject({seasonNumber:1,episodeNumber:3,showTitle:'Show',logo:'https://image.tmdb.org/t/p/original/logo.png'});
  expect(result).not.toHaveProperty('seasonId');
  expect(result).not.toHaveProperty('showId');
});
