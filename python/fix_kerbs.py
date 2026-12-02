"""Fix track drawing data in site/runs/*/*.json (v3 generator bug): road_poly interleaves kerbs with road tiles,
but tiles = road_poly[:n] / kerbs = road_poly[n:] was used. Rebuild the original order, then split by shape:
a road tile is 2*TRACK_WIDTH (13.3) wide, a kerb is BORDER (1.33) wide. Kerb colour = white after even tile i,
red after odd i (gymnasium car_racing.py). Only track.tiles and track.kerbs change; the simulation is untouched.
usage: python fix_kerbs.py <site/runs folder>"""
import json, glob, math, os, sys
root = sys.argv[1]
n_fixed = 0
for f in sorted(glob.glob(os.path.join(root, '*', '*.json'))):
    if os.path.basename(f) in ('index.json', 'thumbs.json'):
        continue
    run = json.load(open(f))
    tr = run['track']
    if all(k['color'] in ([255, 255, 255], [255, 0, 0]) for k in tr['kerbs']) and all(math.dist(p[0], p[1]) > 6 for p in tr['tiles']):
        continue                                   # already fixed
    polys = tr['tiles'] + [k['poly'] for k in tr['kerbs']]
    tiles, kerbs = [], []
    for p in polys:
        w = math.dist(p[0], p[1])
        if w > 6:
            tiles.append(p)
        else:
            i = len(tiles) - 1  # in road_poly a kerb comes right after its tile
            kerbs.append({'poly': p, 'color': [255, 255, 255] if i % 2 == 0 else [255, 0, 0]})
    if len(tiles) != run['n_tiles']:
        sys.exit(f'{f}: {len(tiles)} tiles, expected {run["n_tiles"]} - not changed')
    if tiles == tr['tiles'] and kerbs == tr['kerbs']:
        continue
    tr['tiles'], tr['kerbs'] = tiles, kerbs
    json.dump(run, open(f, 'w'), separators=(',', ':'))
    n_fixed += 1
print('fixed', n_fixed, 'run files')
