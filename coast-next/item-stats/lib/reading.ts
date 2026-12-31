import { range, sum } from './draw';
/** Where you are in the book, how long it is, and where each chapter begins. The chapters are made up. */
export const page = 168, pages = 402;
const long = [14, 18, 12, 21, 16, 19, 11, 23, 17, 15, 20, 13, 18, 22, 14, 19, 16, 21, 12, 24, 17, 20, 20];
export const chapters = long.map((own, i) => ({ no: i + 1, from: sum(long.slice(0, i)), long: own }));
export const chapterOf = (at: number) => chapters.findLast(({ from }) => from <= at)!.no - 1;
/** How many pages on each evening, the last one today. Together 168. */
export const evenings = [12, 21, 6, 0, 34, 18, 9, 0, 0, 27, 15, 26];
export const nights = range(evenings.length).map((i) => ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'][i % 7]!);
