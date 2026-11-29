import { openDetailLink } from '#lib/server/detail-links.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ url }) => openDetailLink(url);
