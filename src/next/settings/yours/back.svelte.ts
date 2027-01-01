// What an account elsewhere said when it sent someone back without connecting. It stands where they connect, until they try again.
import { notLinked } from '#lib/providers/discord/callback.js';

export const back = $state<{ said: string }>({ said: '' });
export const cameBack = (code: string | null) => { back.said = code && Object.hasOwn(notLinked, code) ? notLinked[code as keyof typeof notLinked] : ''; };
