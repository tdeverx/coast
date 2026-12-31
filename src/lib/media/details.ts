import type { CastMember, Metadata } from '#lib/providers/contracts.js';
export interface Review {
  id: string;
  author: string;
  text: string;
  date?: string;
  rating?: number;
  recommendation?:boolean;
  spoiler: boolean;
  url: string;
}
export interface MediaInsights {
  source: 'TMDB' | 'Trakt';
  incomplete?: boolean;
  url: string;
  rating?: number;
  votes?: number;
  ratingDistribution?: { value: number; count: number }[];
  metrics?: { label: string; value: number }[];
  facts: { label: string; value: string }[];
  /** What it cost and what it made in cinemas, in dollars. */
  money?: { cost: number; made: number };
  crew: CastMember[];
  reviews: Review[];
  page: number;
  pages: number;
}
/** Everyone of a title. `character` is what they did in it. */
export interface CreditedPeople {
  cast: CastMember[];
  crew: CastMember[];
}
export interface PersonDetails {
  aliases?: string[];
  imdbId?: string;
  links?: {label:string;href:string}[];
  id: number;
  name: string;
  biography: string;
  portrait?: string;
  department?: string;
  birthday?: string;
  deathday?: string;
  birthplace?: string;
  credits: {
    metadata: Metadata;
    role: string;
    department: 'acting' | 'crew';
    creditDepartment?: string;
    popularity: number;
  }[];
}
/** What of someone's is in the library, and who they are in it. */
export type PersonShelf = { titles: { id: string; kind: 'movie' | 'show' | 'game'; as?: string }[] };
