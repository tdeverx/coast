import type { Cookies } from '@sveltejs/kit';
import type { SessionUser } from '#lib/server/auth/index.js';
import * as v from 'valibot';
export const uuid = (value: unknown) => v.parse(v.pipe(v.string(), v.uuid()), value);
export const text = (value: unknown) => v.parse(v.pipe(v.string(), v.maxLength(1000)), value);
export type ApiContext = { user: SessionUser; uid: string; subjectId: string; path: string[]; method: string; request: Request; url: URL; locals: App.Locals; cookies: Cookies; body: Record<string,unknown>; /** Whether it comes from the network Coast is in. */ home?: () => Promise<boolean> };
