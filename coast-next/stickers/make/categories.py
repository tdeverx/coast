"""Asks Wikipedia which categories the article on a title has: when it is set, and what it is about. Many titles in one request, and no faster than it allows."""
import json,urllib.error,urllib.request,urllib.parse,time,collections
P=[x for x in json.load(open('/tmp/w/plan.json')) if x['medium'] in('Movies','Shows','Books','Games') and x['year']]
def api(**q):
    q.update(format='json',action='query');r=urllib.request.Request('https://en.wikipedia.org/w/api.php',data=urllib.parse.urlencode(q).encode(),headers={'User-Agent':'demo-script/1.0'})
    for i in range(12):
        try: return json.load(urllib.request.urlopen(r,timeout=60))
        except urllib.error.HTTPError as e: w=int(e.headers.get('retry-after') or 10)+2;print(e.code,w,flush=True);time.sleep(w)
        except Exception as e: print(e,flush=True);time.sleep(5)
    return {}
word={'Movies':['film'],'Shows':['TV series','American TV series'],'Books':['novel'],'Games':['video game']};want={}
for x in P:
    t=x['title'].replace('’',"'").replace(' & ',' & ');w=word[x['medium']];want[x['id']]=[f"{t} ({x['year']} {a})" for a in w]+[f"{t} ({a})" for a in w]+[t]
names=list(dict.fromkeys(n for v in want.values() for n in v));cats=collections.defaultdict(list);to={}
for i in range(0,len(names),50):
    more={}
    while True:
        r=api(titles='|'.join(names[i:i+50]),redirects=1,prop='categories',cllimit=500,clshow='!hidden',**more);q=r.get('query',{})
        for k in q.get('normalized',[])+q.get('redirects',[]): to[k['from']]=k['to']
        for p in q.get('pages',{}).values():
            if 'missing' not in p: cats[p['title']]+=[c['title'][9:] for c in p.get('categories',[])]
        more=r.get('continue')
        if not more: break
        time.sleep(1)
    print(i,len(cats),flush=True);time.sleep(1)
out={}
for k,v in want.items():
    out[k]=None
    for n in v:
        for _ in range(3): n=to.get(n,n)
        if cats.get(n): out[k]=dict(page=n,cats=cats[n]);break
json.dump(out,open('/tmp/w/era/wiki.json','w'));print('end',len(out),sum(v is not None for v in out.values()))
