import type { MediaView } from '#lib/ui/types.js';
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import type { DynamicKind, DynamicMedium } from './model';

/** Something in your history that other titles can be like. `liked`: you said so, with a heart or a rating. */
export type RowSeed<Item extends ShelfItem = MediaView> = { item: Item; liked: boolean };
/** A medium that is switched on. `much`: how many of its titles you have shown an interest in, which says how often it gets its turn. */
export type RowMedium = { medium: DynamicMedium; much: number; /** Of what is not watched. Movies and shows have theirs in the plan itself. */ seeds: RowSeed<ShelfItem>[] };

/** Which rows can be filled for someone, and with what. Nothing in it is a card yet. */
export type RowPlan = {
  /** Everything that is switched on, movies and shows among them. What you do most comes first. */
  media: RowMedium[];
  /** The kinds Coast knows enough about someone in to pick for them out of everything there is. Movies and shows always are, as they are matched title by title. */
  picks: DynamicKind[];
  /** Friends can be asked what they are into. */
  social: boolean;
  /** The strongest first. */
  seeds: RowSeed[];
  /** What you watch most, by the catalogue's own names. */
  genres: string[];
  /** A catalogue is connected that says what is popular. */
  popular: boolean;
  /** The ratings you gave at least three titles. The highest first. */
  stars: number[];
  /** Enough of the library to go through the years. */
  years: boolean;
  /** Albums you played in the last 30 days. */
  albums: boolean;
  collections: boolean;
  /** Something you follow has a date in the next 90 days. */
  releases: boolean;
  /** How many of what you wait for come out soon, with something to watch before them. */
  before: number;
  /** The networks with most shows you can play, and the studios with most movies. */
  networks: string[];
  studios: string[];
  /** Parties you were at with someone else. */
  nights: boolean;
  /** Worlds with something of them you can play. */
  worlds: boolean;
  /** Friends love something you have not seen. */
  loved: boolean;
};

export type Decade = { from: number; items: MediaView[] };
export type DecadesAnswer = { decades: Decade[] };
/** `watched`: when, for each that has a date. */
export type RatedAnswer = { items: MediaView[]; watched: Record<string, string> };
/** `plays`: how often you played something from it in the last 30 days. */
export type AlbumsAnswer = { items: ShelfItem[]; plays: Record<string, number> };
/** `available` and `canOpen`: whether it is there, so its picture can say so too. */
export type Cover = Pick<MediaView, 'id' | 'poster' | 'backdrop' | 'artwork' | 'artworkSources' | 'available' | 'canOpen'>;
/** `covers`: the first three of each, `counts`: how many it holds. */
export type CollectionsAnswer = { items: MediaView[]; covers: Record<string, Cover[]>; counts: Record<string, number> };
/** `at`: which of them comes next, counted from 0. */

/**
 * What there is to watch before `next`, in its order: the movies that came before a movie, or the episodes of a show you have not seen.
 * `on`: the day it comes. `minutes`: how long all of it takes that you have not seen. `watched`: when, for each you have seen, or nothing where nobody knows when.
 */
export type Before = { next: MediaView; on: string; minutes: number; items: MediaView[]; watched: Record<string, string | null> };
/** What comes first stands first. */
export type BeforeAnswer = { all: Before[] };
/** `logo`: when TMDB has one. `covers`: up to six posters. */
export type Maker = { name: string; many: number; logo?: string; covers: Cover[] };
/** Networks or studios, the one with most first. */
export type MakersAnswer = { makers: Maker[] };
/** `have`: how many of its titles you can play. `covers`: a few of those, in its own order. */
export type World = { id: string; name: string; have: number; /** From its collection or a title of that name, or its studio. */ logo?: string; picture?: string; covers: Cover[] };
export type WorldsAnswer = { worlds: World[] };
export type ItemsAnswer = { items: MediaView[] };
/** `at`: when it starts. */
export type Airing = { network: string; at: string; item: MediaView };
/** What comes out, whoever follows it. `on`: its day. `many`: how many episodes of the show come that day. */
export type ComingUpAnswer = { coming: { item: MediaView; on: string; many: number }[] };
export type TonightAnswer = { airing: Airing[] };
/** Something you follow. `at`: when it starts. Where nobody knows the hour, only `on`, its day. `network`: of an episode or a show, where it has one. */
export type Coming = { at?: string; on?: string; network?: string; item: ShelfItem };
/** `next`: when the first of what comes after it is out, or nothing when that is all there is. */
export type ComingAnswer = { coming: Coming[]; next: string | null };
/** An evening with friends that is over. `with`: who else was there. */
export type Night = { id: string; at: string; item: MediaView; with: { username: string; avatar: string | null }[] };
export type NightsAnswer = { nights: Night[] };
/** `by`: the friends who love it, as far as they let you see. */
export type LovedAnswer = { loved: { item: MediaView; by: { username: string; avatar: string | null }[] }[] };
