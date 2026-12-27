import { safeParse } from 'valibot';
import { passwordRequirements } from './registration';

const names = ['8 letters or more', 'A capital letter', 'A small letter', 'A sign, like ! or ?'];
/** What a password has to be, each met or not, in the words of the new interface. */
export const passwordRules = (word: string) => passwordRequirements.map(({ schema }, at) => ({ label: names[at]!, met: safeParse(schema, word).success }));
