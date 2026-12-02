"""Builds the project page's data from the app's dataset.
Usage (repo root, after `cd data && python build.py --pack`): python3 site/tools/build_data.py
Writes site/data/birds.json and small WebP tiles in site/assets/thumbs/.
Big photos and calls are not copied: the page loads them from Wikimedia
Commons and xeno-canto, with the credit shown next to each.
"""
import json, os, re, sqlite3, subprocess
root = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..'))
out = os.path.join(root, 'data/out')
site = os.path.join(root, 'site')
db = sqlite3.connect(os.path.join(out, 'aviary.db')); db.row_factory = sqlite3.Row

def first_sentences(t, n=2, cap=420):
    if not t: return None
    parts = re.split(r'(?<=[.!?])\s+(?=[A-Z])', t.strip())
    s = ' '.join(parts[:n])
    return s if len(s) <= cap else s[:cap].rsplit(' ', 1)[0] + '…'

fams = [dict(id=r['id'], n=r['name'], c=r['common_name'], o=r['order_name'])
        for r in db.execute('select * from family order by sort')]
birds = []
os.makedirs(f'{site}/assets/thumbs', exist_ok=True)
for r in db.execute('select * from species order by sort'):
    m = db.execute("select * from media where species_id=? order by kind, rank", (r['id'],)).fetchall()
    photo = next((x for x in m if x['kind'] == 'photo'), None)
    calls = [x for x in m if x['kind'] == 'audio' and x['source'] == 'xeno-canto'][:2]
    b = dict(i=r['id'], n=r['sort'] + 1, f=r['family_id'], e=r['name_en'], b=r['name_bn'], s=r['name_sci'],
             se=r['season'], r=r['iucn'], st=r['bd_status'], w=r['wiki_en'], wb=r['wiki_bn'], eb=r['ebird_code'])
    facts = json.loads(r['facts']) if r['facts'] else []
    if facts: b['x'] = facts
    sm = first_sentences(r['summary_en'])
    if sm: b['sm'] = sm
    if photo:
        b['p'] = dict(u=photo['thumb_url'], a=photo['author'], l=photo['license'], g=photo['page_url'])
        src = os.path.join(out, photo['local_path']) if photo['local_path'] else None
        dst = f"{site}/assets/thumbs/{r['id']}.webp"
        if src and os.path.exists(src):
            if not os.path.exists(dst):
                subprocess.run(['magick', src, '-resize', '240x180^', '-gravity', 'center', '-extent', '240x180',
                                '-strip', '-quality', '62', dst], check=True)
            b['t'] = 1
    if calls:
        b['c'] = []
        for c in calls:
            ex = json.loads(c['extra'] or '{}')
            b['c'].append(dict(u=c['url'], g=c['thumb_url'], a=c['author'], l=c['license'], p=c['page_url'],
                               k=ex.get('call_type'), o=ex.get('country'), d=ex.get('length')))
    birds.append({k: v for k, v in b.items() if v is not None})
json.dump(dict(families=fams, birds=birds), open(f'{site}/data/birds.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(birds), 'birds', len(fams), 'families', os.path.getsize(f'{site}/data/birds.json') // 1024, 'KB')
