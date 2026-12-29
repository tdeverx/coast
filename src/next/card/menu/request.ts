// How a request is put together: where it goes, in which quality, and which seasons. The same choices Coast's classic dialog makes,
// without any looks, so they can be tested.
import { canRequestSeason, requestCost, requestQualityStatus, requestSeasonStatus, type RequestDestination } from '#lib/media/requests.js';

type Quality = 'standard' | 'fourK';
const qualityOf = (sharp: boolean): Quality => (sharp ? 'fourK' : 'standard');

/** Where it can go at all. Asked for in 4K, only the servers that have that. */
export const serversFor = (all: readonly RequestDestination[], sharp: boolean) => (sharp ? all.filter((one) => one.variants.fourK) : [...all]);

/** The server and quality to begin with: one that can take every season meant, else some of them, else the first there is. Standard falls back to 4K when only that can be asked for. */
export function startOf(all: readonly RequestDestination[], seasons: readonly number[], sharp: boolean) {
  const servers = serversFor(all, sharp);
  const match = (key: Quality) => {
    const open = servers.filter((one) => one.variants[key]?.requestable);
    const takes = (one: RequestDestination, season: number) => !!one.variants[key]?.seasons.some((it) => it.number === season && canRequestSeason(one.variants[key], it));
    return open.find((one) => seasons.every((season) => takes(one, season))) ?? open.find((one) => seasons.some((season) => takes(one, season)));
  };
  const first = match(qualityOf(sharp)), other = !first && !sharp ? match('fourK') : undefined;
  const server = first ?? other ?? servers.find((one) => seasons.some((season) => one.variants[qualityOf(sharp)]?.seasons.some((it) => it.number === season))) ?? servers[0];
  return { server: server?.id ?? '', sharp: sharp || !!other };
}

/** After another server is picked: 4K when that was meant, or when it is all that server can still take. */
export const sharpOn = (server: RequestDestination | undefined, meant: boolean) => meant || (!server?.variants.standard?.requestable && !!server?.variants.fourK?.requestable);

/** The seasons of one server in one quality, each with why it cannot be asked for, if it cannot. */
export function seasonsOf(server: RequestDestination | undefined, sharp: boolean) {
  const variant = server?.variants[qualityOf(sharp)];
  return (variant?.seasons ?? []).filter(({ number }) => number > 0).map((season) => {
    const open = canRequestSeason(variant, season), status = requestSeasonStatus(season);
    return { number: season.number, open, ...(open && season.joins ? { joins: true } : {}), why: open ? undefined : status === 'Requested' ? (season.mine ? 'Requested by you' : 'Requested by someone else') : status === 'Available' ? 'In your library' : status ?? 'Unavailable' };
  });
}

/** Whether it can be sent, and what to say about how many are left. */
export function stateOf(server: RequestDestination | undefined, sharp: boolean, series: boolean, picked: readonly number[]) {
  const variant = server?.variants[qualityOf(sharp)], left = variant?.quotaRemaining, cost = requestCost(variant, picked, series);
  const open = new Set(seasonsOf(server, sharp).filter((one) => one.open).map(({ number }) => number));
  const waits = !!variant?.queues, short = left !== undefined && (left === 0 && cost > 0 || series && cost > left);
  const over = !waits && series && left !== undefined && left > 0 && cost > left, none = left === 0 && (cost > 0 || series && !picked.length);
  const ready = !!variant?.requestable && (!series || (picked.length > 0 && picked.every((season) => open.has(season)) && !over));
  const says = waits && short && variant?.requestable ? 'No requests left for now. This one waits its turn.'
    : none ? 'No requests left for now.'
    : over ? `Choose up to ${left} ${left === 1 ? 'season' : 'seasons'}. That is what you have left.`
    : !variant?.requestable ? `${requestQualityStatus(server ? [server] : [], qualityOf(sharp)) || 'Unavailable'}. Nothing is left to ask for in this quality here.`
    : left !== undefined ? `${left} ${left === 1 ? 'request' : 'requests'} left.` : undefined;
  return { ready, wrong: (none && !waits) || over || !variant?.requestable, says };
}
