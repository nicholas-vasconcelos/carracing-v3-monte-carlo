"""Retrain the website agents with the exact project settings and check them against the recorded fair-test means."""
import json, os, sys, time
import numpy as np
from multiprocessing import Pool
import mc_lib

TUNED = dict(speed=True, gamma=0.90, grass_limit=50)
R3 = [60, 40, 20]
# name: (config overrides, seed, expected fair-test mean or None)
AGENTS = {
    "r2spd_ev": (dict(TUNED, episodes=400), 5, 686),
    "r2spd_fv": (dict(TUNED, episodes=800, first_visit=True), 5, 602),
    "r2spd_q":  (dict(TUNED, episodes=400, algo="q", alpha=0.1), 1, 384),
    "r3":       (dict(rows=R3, gamma=0.99, episodes=400), 5, 547),
    "r3spd":    (dict(TUNED, rows=R3, episodes=400), 1, 743),
}
for s in range(6):                       # 2 rows, gamma 0.99, 800 episodes: all 6 seeds, keep the best
    AGENTS[f"r2_s{s}"] = (dict(gamma=0.99, episodes=800), s, None)

OUT = "results"

def run(name):
    over, seed, expect = AGENTS[name]
    path = f"{OUT}/{name}.json"
    if os.path.exists(path):
        return
    cfg = {**mc_lib.DEFAULT, **over}
    t0 = time.time()
    N = {}
    Q, scores, decisions = mc_lib.train(cfg, seed, N_out=N)
    sec = time.time() - t0
    test = mc_lib.fair_test(Q, cfg)
    states = {",".join(map(str, s)): dict(q=[float(v) for v in Q[s]],
                                         n=[int(v) for v in N.get(s, np.zeros(5))]) for s in sorted(Q)}
    json.dump(dict(name=name, seed=seed, cfg=cfg, test=[round(t, 1) for t in test], test_mean=round(float(np.mean(test)), 1),
                   expected=expect, train_sec=round(sec), train_scores=[round(x, 1) for x in scores], states=states),
              open(path, "w"))
    print(f"DONE {name} seed {seed}: fair test {np.mean(test):.1f} (expected {expect}) visited {len(Q)} "
          f"train {sec/60:.1f} min", flush=True)

if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    names = sys.argv[1:] or list(AGENTS)
    with Pool(2) as p:
        list(p.imap_unordered(run, names, chunksize=1))
    print("ALLDONE", flush=True)
