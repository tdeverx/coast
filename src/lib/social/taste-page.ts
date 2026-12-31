import type {ShelfItem} from '#lib/ui/shelves/types.js';
import type {PersonTrait} from './taste-people';
import type {Ratings,Said,Trait} from './taste-said';

export type PersonPick = {trait:PersonTrait; title:string};
/** One thing to have a taste for, with a title that stands for it. `word`: how it is said in the middle of a sentence. */
export type TasteChoice={trait:Trait;name:string;word:string;face?:ShelfItem;picks?:PersonPick[]};
export type TasteGroup={name:string;all:TasteChoice[]};
export type TasteLine=TasteChoice&{how:Said;/** What it does not count for, because they said so or rate it otherwise. */except?:{word:string;many:number;stars?:number}};
export type TasteAnswer={said:TasteLine[];/** Their ratings say otherwise. */doubts:{trait:Trait;how:Said;many:number;stars:number;word:string}[];groups:TasteGroup[]};
export type TitleAnswer = Said | 'not';
/** What someone turned down: all of it by id, and cards for the latest. */
export type TasteRefused={ids:string[];items:ShelfItem[]};
export type TasteOffer={trait:Trait;name:string;word:string;/** How many other suggestions would go too. */gone:number};
/** What someone said about one thing, and what they gave everything that has it. */
export type TasteFor={how?:Said;ratings?:Ratings};
