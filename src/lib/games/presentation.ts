import type { MediaCardPresentation, MediaHeroPresentation } from '../ui/types';
import {gameLogoUrl} from './artwork';
import {genreLabel} from '#lib/ui/labels.js';
export type GameMetadata = {
  available?: boolean;
  collected?: boolean;
  groupId?:string;
  versionCount?:number;
  playtestOnly?:boolean;
  catalogueFacts?:import('./model').GameCatalogueFacts;
  artwork?:import('#lib/artwork.js').ArtworkImages;
  title: string;
  overview?: string | null;
  releaseDate?: string | null;
  posterPath?: string | null;
  backdropPath?: string | null;
  platforms: string[];
  genres: string[];
  developers: string[];
  publishers: string[];
};
export function gameCard(
  item: GameMetadata & { id: string },
  href = `/games/${item.id}`,
  canonical = true
): MediaCardPresentation {
  const enrichment=item.catalogueFacts?.enrichment;
  const collections=[...new Map((enrichment?.collections??[]).map(entry=>[entry.id,entry])).values()];
  const franchises=[...new Map((enrichment?.franchises??[]).map(entry=>[entry.id,entry])).values()];
  const series=collections.length===1?collections[0]:!collections.length&&franchises.length===1?franchises[0]:undefined;
  return {
    id: item.groupId??item.id,
    workId: canonical ? item.groupId??item.id : undefined,
    kind: 'game',
    title: item.title,
    href:canonical&&item.groupId?`/games/${item.groupId}`:href,
    poster: item.posterPath,
    backdrop: item.backdropPath,
    artwork:{...item.catalogueFacts?.artwork,...item.artwork,...(item.artwork?.logo??item.catalogueFacts?.artwork?.logo)?{logo:gameLogoUrl(item.artwork?.logo??item.catalogueFacts?.artwork?.logo)!}:{}},
    logo:gameLogoUrl(item.artwork?.logo??item.catalogueFacts?.artwork?.logo),
    year: item.releaseDate ? Number(item.releaseDate.slice(0, 4)) : null,
    available: item.available ?? false,
    collected: item.collected ?? false,
    captionSubtitle:series?.name,
  };
}
export function gameFacts(item: GameMetadata) {
  return [
    ...(item.catalogueFacts?.gameType?[{label:'Game type',value:item.catalogueFacts.gameType}]:[]),
    ...(item.catalogueFacts?.status?[{label:'Release status',value:item.catalogueFacts.status}]:[]),
    ...(item.catalogueFacts?.editionTitle?[{label:'Edition',value:item.catalogueFacts.editionTitle}]:[]),
    ...(item.catalogueFacts?.certificates?.length?[{label:'Age rating',value:item.catalogueFacts.certificates.map(entry=>[entry.organization,entry.rating].filter(Boolean).join(' ')).join(' · ')}]:[]),
    ...(item.catalogueFacts?.timeToBeat?.normally?[{label:'Typical playtime',value:gameHours(item.catalogueFacts.timeToBeat.normally)!}]:[]),
    ...(item.releaseDate ? [{ label: 'Released', value: item.releaseDate }] : []),
    ...(['platforms', 'genres'] as const).flatMap((key) =>
      item[key].length
        ? [{ label: key[0].toUpperCase() + key.slice(1), value: (key==='genres'?item[key].map(genreLabel):item[key]).join(', ') }]
        : []
    ),
    ...(['Developer','Publisher','Porting','Support'] as const).flatMap(role=>{
      const companies=item.catalogueFacts?.enrichment?.companies.filter(company=>company.roles.includes(role))??[];
      return companies.length?companies.map(company=>({label:role,value:company.name,href:company.url,external:true}))
        :role==='Developer'&&item.developers.length?[{label:'Developers',value:item.developers.join(', ')}]
        :role==='Publisher'&&item.publishers.length?[{label:'Publishers',value:item.publishers.join(', ')}]:[];
    }),
  ];
}
export const gameMinutes = (minutes: number) => minutes<60?`${minutes}m`:`${Math.floor(minutes / 60)}h${minutes%60?` ${minutes%60}m`:''}`;
const gameHours = (seconds: number | undefined) => seconds&&Number.isFinite(seconds)&&seconds>0?`${Math.max(0.1,Math.round(seconds/360)/10)}h`:undefined;

export function gameHero(
  item: GameMetadata & { id: string },
  href = `/games/${item.id}`,
  canonical = true
): MediaHeroPresentation {
  const facts=item.catalogueFacts,time=facts?.timeToBeat;
  const seconds=time?.hastily&&time.hastily>0?time.hastily:time?.normally;
  const certificate=facts?.certificates?.find(item=>!!item.rating);
  const certification=certificate?[certificate.organization&&!certificate.rating.toLowerCase().startsWith(certificate.organization.toLowerCase())?certificate.organization:undefined,certificate.rating].filter(Boolean).join(' '):undefined;
  return {
    ...gameCard(item, href, canonical),
    id: `game:${item.id}`,
    overview: item.overview,
    genres: item.genres,
    captionSubtitle:undefined,
    certification,
    durationLabel:gameHours(seconds),
  };
}
