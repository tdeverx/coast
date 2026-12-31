"""The one pack every title has: chosen once by rule and then kept, so it is the same for everybody, also after its artwork changes. A title that is in the file already is never looked at again."""
import json,os,collections
W='/tmp/w/';F=W+'packs.json';kept=json.load(open(F)) if os.path.exists(F) else {}
made=json.load(open(W+'made.json'));plan=json.load(open(W+'plan.json'))
chance=lambda s:sum(ord(c)*(i+7) for i,c in enumerate(s))
def pack(p):
    has=made[p['id']]['names'];figure='cutout' in has;out=['logo' if 'logo' in has else 'name']
    # The ready-made cutout and the pop out are the best, so they go first. The plain cutout, the facts and the colours are the weakest and are in no pack. A screen print and pixels are no stickers of their own but a layer on any of these.
    if figure or 'art' in has: out+=['art','popout','echo']
    if p.get('art'): out+=['shape','stamp']
    return [k for k in out+['thing','number'] if k in has][:8]
new=0
for p in plan:
    if p['id'] not in kept: kept[p['id']]=pack(p);new+=1
json.dump(kept,open(F,'w'),separators=(',',':'))
by=collections.defaultdict(collections.Counter)
for p in plan: by[p['medium']][len(kept[p['id']])]+=1
print('new',new,'kept',len(kept)-new);[print(m,dict(sorted(c.items(),reverse=True))) for m,c in by.items()]
