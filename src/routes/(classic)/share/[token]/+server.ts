import { type RequestHandler } from '@sveltejs/kit';
import {openPublicShare} from '#lib/sharing/external.server.js';
import {nextSharePage} from '#lib/sharing/policy.js';
import {AppError} from '#lib/server/security/errors.js';
const handler:RequestHandler=async({params,request,getClientAddress})=>{
 try{return await openPublicShare(params.token!,request,getClientAddress());}
 catch(error){
  // Someone who came by a link that lost a part of itself gets a page that says so. A player still gets the plain answer.
  if(error instanceof AppError&&error.status===404&&request.method==='GET'&&request.headers.get('accept')?.includes('text/html'))return new Response(null,{status:302,headers:{location:`${nextSharePage}#invitation`,'cache-control':'private, no-store','referrer-policy':'no-referrer'}});
return Response.json({error:error instanceof AppError?error.message:'Shared playback is unavailable.'},{status:error instanceof AppError?error.status:503,headers:{'cache-control':'private, no-store','referrer-policy':'no-referrer'}});}
};
export const GET=handler;
export const HEAD=handler;
