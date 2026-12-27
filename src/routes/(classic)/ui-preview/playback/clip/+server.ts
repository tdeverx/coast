import {dev} from '$app/env';
import {error} from '@sveltejs/kit';
import {join} from 'node:path';
import {requireAdmin} from '#lib/server/auth/index.js';
import {dataDirectory} from '#lib/server/security/credentials.js';
export const GET=async({locals}:{locals:App.Locals})=>{
 if(!dev)error(404,'Not found');requireAdmin(locals.user);
 const clip=Bun.file(join(dataDirectory(),'playback-fixture.webm'));
 if(!await clip.exists())error(404,'No local playback fixture.');
 return new Response(clip,{headers:{'Content-Type':'video/webm','Cache-Control':'private, no-store'}});
};
