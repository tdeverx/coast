import json,base64,os
F='/mnt/project-files/for-you-data/'; O='/tmp/w/art/'; os.makedirs(O,exist_ok=True)
T=json.load(open(F+'for-you.json'))['titles']; M=json.load(open('/mnt/project-files/media-types/private/media.json'))
med={'movie':'Movies','show':'Shows','game':'Games','comic':'Comics','comic-series':'Comics','album':'Music','artist':'Music'}
pool=[]
def who(t):
    c=t.get('credits') or t.get('artist') or t.get('by')
    if isinstance(c,list): c=c[0] if c else None
    if isinstance(c,dict): c=c.get('name')
    return c if isinstance(c,str) else None
def ok(a): return F+a['file'] if isinstance(a,dict) and 'file' in a else None
for t in T.values():
    if t['kind'] not in med: continue
    a=t.get('art') or {}
    pool.append(dict(id=t['id'],medium=med[t['kind']],kind=t['kind'],title=t.get('title') or t.get('name'),year=t.get('year'),runtime=t.get('runtimeMinutes'),cert=t.get('certification'),genres=t.get('genres') or [],by=who(t),keys=[k for k in t if k not in('overview','watched','progress','favourite','watchlist','status','inLibrary')],raw={k:v for k,v in t.items() if k in('seasons','episodes','seasonCount','episodeCount','number','issue','tracks','trackCount','subtitle','series','network')},poster=ok(a.get('poster')),wide=ok(a.get('backdrop')) or ok(a.get('thumb')),logo=ok(a.get('logo'))))
def save(i,k,u):
    if not u: return None
    p=O+i+'-'+k+'.webp'; open(p,'wb').write(base64.b64decode(u.split(',',1)[1])); return p
for b in M['books']: pool.append(dict(id='book-'+b['id'],medium='Books',kind='book',title=b['name'],year=b['year'],genres=[],by=b['by'],pages=b.get('pages'),series=b.get('series'),part=b.get('part'),raw={},poster=save('book-'+b['id'],'poster',b.get('art')),wide=None,logo=None))
G={g['id']:g for g in M['games']}
for p in pool:
    if p['id'] in G: # sharper copies
        g=G[p['id']]; p['poster']=save(p['id'],'poster',g.get('tall')) or p['poster']; p['wide']=save(p['id'],'wide',g.get('wide')) or p['wide']
have={(p['title'] or '').lower() for p in pool if p['medium']=='Music'}
for a in M['albums']:
    if a['name'].lower() not in have: pool.append(dict(id='album-'+a['id'],medium='Music',kind='album',title=a['name'],year=a['year'],genres=[],by=a['by'],raw={},poster=save('album-'+a['id'],'poster',a.get('art')),wide=None,logo=None))
json.dump(pool,open('/tmp/w/pool.json','w'),indent=0)
import collections
print(len(pool),collections.Counter(p['medium'] for p in pool),collections.Counter(p['medium'] for p in pool if not p['poster']))
for m in ['Movies','Shows','Games','Comics','Music','Books']:
    p=next(p for p in pool if p['medium']==m); print({k:v for k,v in p.items()})
    print([ (q['title'],q['raw']) for q in pool if q['medium']==m][:6])
