"""Fixes to the writers’ data that tools/check-data.mjs found, applied to a data folder (python3 -I tools/fix-data.py data)."""
import json, sys, glob, os
D = sys.argv[1]
FIX = {
  # set at sea: no country to tap or fill
  'anon--shipwrecked-sailor': {'setting.country': None},
  'coleridge--ancient-mariner': {'setting.country': None},
  'kipling--captains-courageous': {'setting.country': None},
  'melville--billy-budd': {'setting.country': None},
  'jack-london--sea-wolf': {'setting.country': None},
  'garcia-marquez--story-of-a-shipwrecked-sailor': {'setting.country': None},
  # the point was on the battlefield of Blenheim; the novel is mostly in England
  'thackeray--henry-esmond': {'setting.at': [-0.1276, 51.5072]},
  'eileen-chang--love-in-a-fallen-city': {'setting.country': 'HKG'},
  # 1915 is Tagore's English selection; the songs are of the 15th century
  'kabir--songs-of-kabir': {'year': '1500', 'yearApprox': True},
}
done = set()
for f in sorted(glob.glob(os.path.join(D, 'works', '*.json'))):
    ws = json.load(open(f)); ch = False
    for w in ws:
        for k, v in FIX.get(w.get('id'), {}).items():
            o = w
            *head, last = k.split('.')
            for h in head: o = o.setdefault(h, {})
            o[last] = v; ch = True; done.add(w['id'])
    if ch: json.dump(ws, open(f, 'w'), ensure_ascii=False, indent=1)
miss = set(FIX) - done
print(f'fixed {len(done)} works' + (f'; not found: {sorted(miss)}' if miss else ''))
