/** A date by itself must never be interpreted as a midnight broadcast. */
export function episodeAirtime(value:unknown){
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value))return;
  const time=Date.parse(value);
  return Number.isFinite(time)?time:undefined;
}

/** Day precision is retained unless a verified broadcast timestamp is present. */
export function upcomingEpisodeLabel(releaseDate:string|null|undefined,now=Date.now(),firstAiredAt?:string|null){
  if(!releaseDate||!/^\d{4}-\d{2}-\d{2}$/.test(releaseDate))return;
  const release=Date.parse(`${releaseDate}T00:00:00Z`),current=new Date(now);
  if(!Number.isFinite(release)||new Date(release).toISOString().slice(0,10)!==releaseDate)return;
  const today=Date.UTC(current.getUTCFullYear(),current.getUTCMonth(),current.getUTCDate());
  const days=Math.round((release-today)/86400000);
  if(days===0){
    const airtime=episodeAirtime(firstAiredAt);
    if(airtime!==undefined){
      if(airtime<=now)return;
      const hours=Math.ceil((airtime-now)/3600000);
      return `${hours} ${hours===1?'hour':'hours'}`;
    }
    return 'Today';
  }
  if(days>0)return `${days} ${days===1?'day':'days'}`;
}
