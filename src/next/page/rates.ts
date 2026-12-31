// Whether someone's own stars stand with what is always true of a book, a comic, a game or a record. No looks in here.
import { screen } from 'coastal';
import type { Shown } from '../titles';
import type { Hands, Is } from './sheet';

/** `up`: they already stand at the top, which on a narrow screen has no room for them. */
export const ratesOf = ({ can }: Pick<Hands, 'can'>, title: Shown, up = false): Is<'about'>['rates'] =>
  (can.all && can.rate && title.thing?.workId && !title.facts.comes && (!up || screen.narrow) ? { title, facts: title.facts } : undefined);
