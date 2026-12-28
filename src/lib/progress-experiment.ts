import * as v from 'valibot';
import type {ShelfItem} from './ui/shelves/types';

const trackingTabs = [
  {value:'continue',label:'Continue'}, {value:'next',label:'Next'}, {value:'paused',label:'Paused'},
];
const laterTab = {value:'watchlist',label:'Later'};
export const progressExperimentTabs = [...trackingTabs,laterTab,{value:'favourites',label:'Favourites'}];
export const profileProgressExperimentTabs = [...trackingTabs,laterTab,{value:'finished',label:'Finished'},{value:'dropped',label:'Dropped'}];
export const progressExperimentSchema = v.object({
  category:v.optional(v.picklist(['screen','game','reading'])),
  view:v.optional(v.picklist(['continue','next','paused','watchlist','favourites','finished','dropped']),'continue'),
  kind:v.optional(v.picklist(['all','movie','show','game','book','comic']),'all'),
  scope:v.optional(v.picklist(['all','available']),'all'),
  page:v.optional(v.pipe(v.number(),v.integer(),v.minValue(1),v.maxValue(1_000_000)),1),
  /** Without one the latest comes first. */
  order:v.optional(v.picklist(['left','title'])),
});
export type ProgressExperimentOptions = v.InferOutput<typeof progressExperimentSchema>;
export type ProgressOrder = NonNullable<ProgressExperimentOptions['order']>;
export type ProgressExperimentContent = ProgressExperimentOptions & {
  items:ShelfItem[];total:number;pages:number;availableViews?:ProgressExperimentOptions['view'][];
};
export function progressExperimentParameters(url:URL) {
  return {category:url.searchParams.get('category')??undefined,view:url.searchParams.get('view')??undefined,kind:url.searchParams.get('kind')??undefined,
    scope:url.searchParams.get('scope')??undefined,page:url.searchParams.has('page')?Number(url.searchParams.get('page')):undefined,order:url.searchParams.get('order')??undefined};
}
