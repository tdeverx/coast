import { expect, test } from 'bun:test';
import { awardArtwork } from '../src/lib/providers/tmdb/award-artwork.server';
import { GET } from '../src/routes/(classic)/ui-preview/awards/artwork/+server';
import samples from '../src/routes/(classic)/ui-preview/awards/samples.json';

test('award artwork keeps ranked logo and backdrop choices and prefers origin country', async () => {
  const signal = new AbortController().signal;
  const data = await awardArtwork(async (path, init) => {
    expect(path).toBe('/3/tv/9?append_to_response=images');
    expect(init?.signal).toBe(signal);
    return {
      origin_country: ['JP'], production_countries: [{iso_3166_1:'US'}],
      images: {logos: [{file_path:'/logo.svg', iso_639_1:'en'}], posters: [], backdrops: [
        {file_path:'/first.jpg', vote_average:8, vote_count:2},
        {file_path:'/second.jpg', vote_average:8, vote_count:5},
        {file_path:'https://example.org/unrelated.jpg', vote_average:10}
      ]}
    };
  }, 'tv/9', signal);
  expect(data.country).toBe('JP');
  expect(data.logos).toEqual([{path:'/logo.png',lang:'en'}]);
  expect(data.backdrops.map(item=>item.path)).toEqual(['/second.jpg','/first.jpg']);
});

test('award artwork checks the administrator before contacting TMDB', async () => {
  for (const user of [null, {role:'user'}]) {
    const event = {locals:{user}, url:new URL('http://localhost/ui-preview/awards/artwork?shuffle=1')} as Parameters<typeof GET>[0];
    await expect(GET(event)).rejects.toMatchObject({status:403});
  }
});

test('the built-in award titles have distinct TMDB IDs and portable artwork paths', () => {
  expect(new Set(samples.map(item=>item.id)).size).toBe(samples.length);
  for (const item of samples) {
    expect(item.id).toMatch(/^(movie|tv)\/[1-9]\d*$/);
    for (const file of [item.logo,item.scene,item.poster]) expect(file).toMatch(/^[\w-]+\.(png|jpg)$/);
  }
});
