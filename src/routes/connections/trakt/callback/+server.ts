import {error,redirect} from '@sveltejs/kit';
import {finishTraktAuthorization} from '#lib/providers/trakt/connection.server.js';
import {AppError} from '#lib/server/security/errors.js';
import type {RequestHandler} from './$types';
export const GET:RequestHandler=async({locals,url,setHeaders})=>{
 setHeaders({'cache-control':'no-store','referrer-policy':'no-referrer'});
 if(!locals.user)error(401,'Sign in to Coast before linking Trakt.');
 let result;
 try{result=await finishTraktAuthorization(locals.user.id,url,locals.home?.sessionId??'');}
 catch(cause){if(cause instanceof AppError)error(cause.status,cause.message);throw cause;}
 redirect(303,result.returnTo);
};
