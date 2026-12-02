"""Write runs/thumbs.json: a small outline (track centre line, every 3rd point) of each test track,
used by the website's test-tracks menu. All models share the same tracks, so one model's runs are enough.

usage:  python make_thumbs.py --runs ../site/runs/mc_2rows_speed --out ../site/runs/thumbs.json
"""
import argparse, json, os

ap = argparse.ArgumentParser()
ap.add_argument("--runs", default="../site/runs/mc_2rows_speed")
ap.add_argument("--out", default="../site/runs/thumbs.json")
ap.add_argument("--step", type=int, default=3)
args = ap.parse_args()
index = json.load(open(os.path.join(args.runs, "index.json")))
thumbs = {}
for r in index["runs"]:
    if not r["test_track"]:
        continue                      # the menu only shows the 10 test tracks
    run = json.load(open(os.path.join(args.runs, f"{r['seed']}.json")))
    thumbs[str(r["seed"])] = [[round(x), round(y)] for x, y in run["track"]["center"][::args.step]]
json.dump(thumbs, open(args.out, "w"), separators=(",", ":"))
print(f"thumbs.json: {len(thumbs)} tracks, {os.path.getsize(args.out) // 1024} KB")
