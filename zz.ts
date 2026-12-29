import { knownMusic } from './src/lib/server/queries/search';
import { getSql } from './src/lib/server/db';
import { getFeatureConfig } from './src/lib/server/features';
import { searchContent } from './src/lib/server/queries/search-content';
const [{id}] = await getSql()`select id from users where username='owner'`;
console.log((await getFeatureConfig(id)).features,(await getFeatureConfig(id)).experimentalMusic);
const k=await knownMusic(id,'harbour');console.log(k.items.map(i=>[i.id,i.workId,i.kind,i.title]));
console.log((await searchContent(id,new URL('http://x/?q=harbour&scope=library&surface=listen'))).items.length);
process.exit();
