// Before and after for every made-up person: bun coast-next/taste/try.ts
import { readFileSync } from 'node:fs';
import { moviesFrom } from './titles';
import { people } from './people';
import { nameOf, tasteOf } from './weigh';

const movies = moviesFrom(readFileSync(new URL('./titles.txt', import.meta.url), 'utf8'));
for (const { name, asks, look, ...person } of people) {
  const taste = tasteOf(person, movies);
  console.log(`\n${name}. ${asks}`);
  for (const id of look) {
    const { score, today, exception, hidden } = taste.matchOf(movies.find((movie) => movie.id === id)!);
    console.log(`  ${id.padEnd(36)} today ${String(today ?? 'none').padStart(4)}   then ${String(score ?? 'none').padStart(4)}${hidden ? '  never suggested' : ''}${exception ? `  exception: ${nameOf(exception.because)} (${exception.strength.toFixed(2)})` : ''}`);
  }
  for (const { trait, many, stars } of taste.doubts) console.log(`  asks again about ${nameOf(trait)}: ${many} movies, ${stars.toFixed(1)} stars`);
}
