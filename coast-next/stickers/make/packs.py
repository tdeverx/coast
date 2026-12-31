"""The one pack every title has: chosen once by rule and then kept, so it is the same for everybody, also after its artwork changes. A title that is in the file already is never looked at again."""
import json,os,collections
W='/tmp/w/';F=W+'packs.json';kept=json.load(open(F)) if os.path.exists(F) else {}
made=json.load(open(W+'made.json'));plan=json.load(open(W+'plan.json'))
chance=lambda s:sum(ord(c)*(i+7) for i,c in enumerate(s))
def facts(p): return sum(bool(p.get(k)) for k in('runtime','pages','by','year','cert'))+bool(p.get('genres'))
def pack(p):
    has=made[p['id']]['names'];figure='cutout' in has;out=['logo' if 'logo' in has else 'name']
    # Whoever is on it: at most three times, each time made another way. The ready-made one and the pop out are the best, so they go first; the plain cutout is in no pack, since every title that has one has something better.
    if figure or 'art' in has:
        out+=(['art'] if 'art' in has else [])+(['popout'] if figure else ['stand'])+['pixel' if figure and (p['medium']=='Games' or chance(p['id'])%3==0) else 'print']
        if 'art' not in has: out.append('echo')
    # The cover: once next to a figure, and not in the shape that figure stands on, twice without one, and only where there is a cover.
    if p.get('art'): out+=['stamp'] if 'stand' in out else ['shape'] if len(out)>1 else ['shape','stamp']
    out.append('thing')
    if 'number' in has: out.append('number')
    if facts(p)>=3: out.append('label')
    if len(out)<6 and p.get('art'): out.append('colours')
    return [k for k in out if k in has][:8]
new=0
for p in plan:
    if p['id'] not in kept: kept[p['id']]=pack(p);new+=1
json.dump(kept,open(F,'w'),separators=(',',':'))
by=collections.defaultdict(collections.Counter)
for p in plan: by[p['medium']][len(kept[p['id']])]+=1
print('new',new,'kept',len(kept)-new);[print(m,dict(sorted(c.items(),reverse=True))) for m,c in by.items()]
