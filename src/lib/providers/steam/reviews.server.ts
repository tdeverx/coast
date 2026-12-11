import * as v from 'valibot';
import {createProviderTransport} from '#lib/server/security/provider-fetch.js';
import {providerRowCache} from '#lib/recommendations/provider-read.server.js';
import type {Review} from '#lib/media/details.js';
import {AppError} from '#lib/server/security/errors.js';
export type SteamReviews={items:Review[];cursor?:string;summary?:{positive:number;negative:number;total:number;description?:string}};
const cache=providerRowCache<SteamReviews>(80,60*60000);
export function mapSteamReviews(raw:unknown,appId:string):SteamReviews{
 const num=v.pipe(v.number(),v.safeInteger(),v.minValue(0));
 const {response:data}=v.parse(v.object({response:v.object({cursor:v.optional(v.string()),query_summary:v.object({total_positive:v.optional(num),total_negative:v.optional(num),total_reviews:v.optional(num),review_score_desc:v.optional(v.string())}),reviews:v.pipe(v.array(v.object({recommendationid:v.pipe(v.string(),v.regex(/^[0-9]+$/)),review:v.pipe(v.string(),v.maxLength(100000)),timestamp_created:num,voted_up:v.boolean(),author:v.object({steamid:v.pipe(v.string(),v.regex(/^[0-9]+$/))})})),v.maxLength(100))})}),raw);
 return {items:data.reviews.map(entry=>({id:entry.recommendationid,author:'Steam user',text:entry.review,spoiler:false,date:new Date(entry.timestamp_created*1000).toISOString(),recommendation:entry.voted_up,url:`https://steamcommunity.com/profiles/${entry.author.steamid}/recommended/${appId}/`})),cursor:data.reviews.length&&data.cursor?data.cursor:undefined,summary:data.query_summary.total_reviews===undefined?undefined:{positive:data.query_summary.total_positive??0,negative:data.query_summary.total_negative??0,total:data.query_summary.total_reviews,description:data.query_summary.review_score_desc}};
}
export function steamReviews(appId:string,signal:AbortSignal,cursor='*'){
 if(!/^[1-9][0-9]{0,9}$/.test(appId)||Number(appId)>4294967295||cursor.length>2000)throw new AppError(400,'Invalid Steam review request.');
 return cache(`english:${appId}:${cursor}`,signal,upstream=>createProviderTransport({provider:'steam',baseUrl:'https://api.steampowered.com',approved:true,allowedPorts:[443],maxResponseBytes:4*1024*1024})('/IUserReviewsService/GetAppReviews/v1/?'+new URLSearchParams({input_json:JSON.stringify({appid:Number(appId),languages:['english'],purchase_type:1,filter:1,num_per_page:20,cursor})}),{signal:upstream}).then(raw=>mapSteamReviews(raw,appId)));
}
