// What signing in and Security both do with passkeys, and with what Coast said about them.
import { ApiError } from '#lib/ui/client.js';

/** What Coast hands the browser to ask for a passkey, and the name it knows the question by. */
export type Options<K extends (...args: never[]) => unknown> = { token: string; options: Parameters<K>[0] extends { optionsJSON: infer T } ? T : never };
/** What Coast said about it, for the one who can do something with it. */
export const codeOf = (cause: unknown) => (cause instanceof ApiError ? (cause.details as { code?: string } | undefined)?.code : undefined);
/** Someone closed the browser's own question. Nothing went wrong then. */
export const shut = (cause: unknown) => cause instanceof Error && ['NotAllowedError', 'AbortError'].includes(cause.name);
