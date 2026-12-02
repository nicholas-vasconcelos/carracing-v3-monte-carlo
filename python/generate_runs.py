"""Pre-simulate runs of a trained agent for the website (option A: a pool of real Python runs).

Generalised from the single-agent version: the agent's settings (scan rows, speed bucket, frame skip) and its
fair-test scores are read from the agent's q_table JSON, so the same script works for every model.

For each track seed: reset CarRacing-v3 (same as the fair test: skip the 50 zoom-in frames), then drive greedily
with the agent's Q-table (unseen state -> gas), until the lap is finished, the car leaves the map, it is stuck
(no new tile for STUCK_DECISIONS decisions) or MAX_DECISIONS is reached.

Writes, per seed, into --out (one folder per agent, e.g. site/runs/mc_3rows):
  <seed>.json      track geometry, car poses, decisions (state, road centers, action, ...), outcome
  <seed>.webp      sprite sheet of the 96x96 images the agent saw, one per decision
and index.json     the list of runs plus pool statistics.

Check built in: score_fair = the score when the game's normal 1000-frame limit would have cut the run (950 driving
frames after the 50 zoom-in frames). For tracks 1000-1009 it must equal the agent's recorded fair test
(agent JSON "fair_test"), otherwise the script exits with an error: do not ship in that case.

usage:
  python generate_runs.py --agent ../agents/mc_3rows.json --seeds 1000-1009 5000-5029 --out ../site/runs/mc_3rows --jobs 4
  add --lossy 85 to save the sprites as lossy WebP (about 4x smaller)
"""
import argparse, json, os, time
import numpy as np
import gymnasium as gym
from PIL import Image
import mc_lib
from mc_lib import get_state, road_center
from fastenv import FastEnv

MAX_DECISIONS = 600          # 2400 frames = 48 s of game time; a full lap usually needs ~240-400 decisions
STUCK_DECISIONS = 60         # stop if no new tile is reached for this many decisions (only after FAIR_FRAMES)
FAIR_FRAMES = 950            # 1000-frame game limit minus the 50 skipped zoom-in frames
FRAME_EVERY = 2              # keep the car pose every 2 simulation frames (25 poses per second of game time)
SPRITE_COLS = 32
TEST_SEEDS = list(range(1000, 1010))


def load_agent(path):
    a = json.load(open(path))
    cfg = dict(mc_lib.DEFAULT, **{k: v for k, v in a["config"].items() if k in mc_lib.DEFAULT})
    Q = {k: np.array(v["q"]) for k, v in a["states"].items()}
    fair = {sd: v for sd, v in zip(TEST_SEEDS, a.get("fair_test", []))}
    return a.get("id", os.path.splitext(os.path.basename(path))[0]), cfg, Q, fair


class LongFastEnv(FastEnv):
    """FastEnv (verified pixel- and reward-identical to the plain env) with a longer time limit,
    plus a pose recorder called after every simulation frame."""
    def __init__(self, max_frames):
        super().__init__()
        self.env.close()
        self.env = gym.make("CarRacing-v3", continuous=False, max_episode_steps=max_frames)
        self.u = self.env.unwrapped
        self.u._render = self._render
        self.hook = None

    def step(self, a, k):
        total, done, info = 0.0, False, {}
        for i in range(k):
            self.draw = (i == k - 1)
            obs, r, term, trunc, info = self.env.step(a)
            total += r
            if self.hook:
                self.hook(r, a)
            if term or trunc:
                done = True
                self.last_info, self.last_term, self.last_trunc = info, term, trunc
                if not self.draw:
                    self.draw = True
                    obs = self._render("state_pixels")
                break
        return obs, total, done


def r2(v):
    return round(float(v), 2)


def run_track(seed, agent_id, CFG, Q, out_dir, lossy=None):
    env = LongFastEnv(max_frames=MAX_DECISIONS * CFG["frame_skip"] + 10)
    u = env.u
    obs = env.reset(seed=seed)
    n_tiles = len(u.track)

    # ---- track geometry (world units; y points up) ----
    # road_poly interleaves each road tile with its kerb (if any): split by colour, not by position.
    # Kerbs are red (255,0,0) or white (255,255,255); road tiles are grey (~102-107).
    is_kerb = lambda col: int(col[0]) > 200
    tiles = [[[r2(x), r2(y)] for x, y in poly] for poly, col in u.road_poly if not is_kerb(col)]
    kerbs = [dict(poly=[[r2(x), r2(y)] for x, y in poly], color=[int(c) for c in col])
             for poly, col in u.road_poly if is_kerb(col)]
    assert len(tiles) == n_tiles, (len(tiles), n_tiles)
    center = [[r2(t[2]), r2(t[3])] for t in u.track]

    frames, decisions, score = [], [], 0.0
    frame_i = [0]
    fair_score = [None]
    visit_order, seen_tiles = [], set()
    cur = {"d": 0}

    def hook(r, a):
        nonlocal score
        score += r
        frame_i[0] += 1
        if len(seen_tiles) < u.tile_visited_count:
            for tile in u.road:
                if tile.road_visited and tile.idx not in seen_tiles:
                    seen_tiles.add(tile.idx); visit_order.append([int(tile.idx), frame_i[0]])
        if frame_i[0] == FAIR_FRAMES:
            fair_score[0] = round(score, 1)
        if frame_i[0] % FRAME_EVERY == 0:
            h = u.car.hull
            frames.append([r2(h.position[0]), r2(h.position[1]), round(float(h.angle), 4),
                           round(float(u.car.wheels[0].joint.angle), 3), r2(env.speed()),
                           int(u.tile_visited_count), round(score, 1), cur["d"]])
    env.hook = hook

    obs_imgs, last_new_tile, best_tiles = [], 0, 0
    outcome = "time_limit"
    s = get_state(obs, env, CFG)
    for t in range(MAX_DECISIONS):
        key = ",".join(map(str, s))
        seen = key in Q
        a = int(np.argmax(Q[key])) if seen else 3
        ref, centers = 48, []                      # road centers found on each scan row (same chaining as get_state)
        for y in CFG["rows"]:
            c = road_center(obs, y, ref)
            centers.append(None if c is None else round(float(c), 2))
            if c is not None:
                ref = c
        cur["d"] = t
        decisions.append(dict(f=frame_i[0], s=list(s), c=centers, a=a, seen=seen,
                              v=r2(env.speed()), score=round(score, 1)))
        obs_imgs.append(Image.fromarray(obs))
        obs, r, done = env.step(a, CFG["frame_skip"])
        if u.tile_visited_count > best_tiles:
            best_tiles, last_new_tile = u.tile_visited_count, t
        if done:
            info = env.last_info
            if info.get("lap_finished"):
                outcome = "lap"
            elif env.last_term:
                outcome = "off_map"
            else:
                outcome = "time_limit"
            break
        # stuck stop only after the fair-test limit, so every run contains the full fair test
        # (before 30 Nov the stop could cut runs earlier, and some cars do recover after 60 decisions)
        if t - last_new_tile >= STUCK_DECISIONS and frame_i[0] >= FAIR_FRAMES:
            outcome = "stuck"
            break
        s = get_state(obs, env, CFG)
    lap_frac = u.tile_visited_count / n_tiles
    if outcome != "lap" and lap_frac >= 0.95:
        outcome = "almost_lap"
    env.close()
    score_fair = fair_score[0] if fair_score[0] is not None else round(score, 1)

    n = len(obs_imgs)
    rows = (n + SPRITE_COLS - 1) // SPRITE_COLS
    sheet = Image.new("RGB", (SPRITE_COLS * 96, rows * 96))
    for i, im in enumerate(obs_imgs):
        sheet.paste(im, ((i % SPRITE_COLS) * 96, (i // SPRITE_COLS) * 96))
    if lossy:
        sheet.save(os.path.join(out_dir, f"{seed}.webp"), quality=lossy, method=6)
    else:
        sheet.save(os.path.join(out_dir, f"{seed}.webp"), lossless=True, quality=100, method=6)

    run = dict(agent=agent_id, seed=seed, test_track=seed in TEST_SEEDS, n_tiles=n_tiles,
               outcome=outcome, score=round(score, 1), score_fair=score_fair,
               lap=round(lap_frac, 4), n_decisions=len(decisions), sim_frames=frame_i[0],
               frame_every=FRAME_EVERY, scan_rows=list(CFG["rows"]), speed_in_state=bool(CFG["speed"]),
               sprite=dict(file=f"{seed}.webp", cols=SPRITE_COLS, size=96),
               track=dict(tiles=tiles, kerbs=kerbs, center=center,
                          road_color=[int(v) for v in u.road_color], bg_color=[int(v) for v in u.bg_color],
                          grass_color=[int(v) for v in u.grass_color]),
               frame_fields=["x", "y", "angle", "steer", "speed", "tiles_visited", "score", "decision"],
               frames=frames, decisions=decisions, visit_order=visit_order)
    with open(os.path.join(out_dir, f"{seed}.json"), "w") as f:
        json.dump(run, f, separators=(",", ":"))
    return run


def _worker(job):
    sd, agent_path, out, lossy = job
    agent_id, cfg, Q, _ = load_agent(agent_path)
    t0 = time.time()
    run = run_track(sd, agent_id, cfg, Q, out, lossy)
    small = {k: v for k, v in run.items() if k not in ("frames", "decisions", "track")}
    return small, time.time() - t0


def parse_seeds(parts):
    out = []
    for p in parts:
        if "-" in p:
            a, b = map(int, p.split("-"))
            out += list(range(a, b + 1))
        else:
            out.append(int(p))
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--agent", required=True, help="agent q_table JSON (has config, fair_test, states)")
    ap.add_argument("--seeds", nargs="+", default=["1000-1009", "5000-5029"])
    ap.add_argument("--out", required=True)
    ap.add_argument("--jobs", type=int, default=1)
    ap.add_argument("--lossy", type=int, default=None, help="WebP quality for lossy sprites (e.g. 85); default lossless")
    args = ap.parse_args()
    os.makedirs(args.out, exist_ok=True)
    agent_id, _, _, FAIR = load_agent(args.agent)
    seeds = parse_seeds(args.seeds)
    jobs = [(sd, args.agent, args.out, args.lossy) for sd in seeds]
    if args.jobs > 1:
        from multiprocessing import Pool
        with Pool(args.jobs) as pool_:
            results = pool_.map(_worker, jobs)
    else:
        results = [_worker(j) for j in jobs]
    index, bad = [], []
    for sd, (run, secs) in zip(seeds, results):
        size = os.path.getsize(os.path.join(args.out, f"{sd}.json")) + os.path.getsize(os.path.join(args.out, f"{sd}.webp"))
        check = ""
        if sd in FAIR:
            ok = abs(run["score_fair"] - FAIR[sd]) < 0.15
            check = f"  fair-test {FAIR[sd]} -> {'OK' if ok else 'MISMATCH'}"
            if not ok:
                bad.append(sd)
        print(f"[{agent_id}] {sd}: {run['outcome']:10s} score {run['score']:7.1f} fair {run['score_fair']:7.1f} "
              f"lap {run['lap']:.0%} dec {run['n_decisions']} {size / 1024:.0f} KB {secs:.1f}s{check}", flush=True)
        index.append({k: run[k] for k in ("seed", "test_track", "outcome", "score", "score_fair", "lap", "n_decisions", "n_tiles")})
    pool = [r for r in index if not r["test_track"]]
    stats = dict(n=len(pool),
                 lap_rate=round(sum(r["outcome"] == "lap" for r in pool) / max(len(pool), 1), 3),
                 lap_or_almost_rate=round(sum(r["outcome"] in ("lap", "almost_lap") for r in pool) / max(len(pool), 1), 3),
                 mean_score=round(float(np.mean([r["score"] for r in pool])), 1) if pool else None,
                 mean_score_fair=round(float(np.mean([r["score_fair"] for r in pool])), 1) if pool else None)
    json.dump(dict(agent=agent_id, runs=index, stats=stats), open(os.path.join(args.out, "index.json"), "w"), indent=1)
    print(f"[{agent_id}] pool stats", stats)
    if bad:
        raise SystemExit(f"[{agent_id}] fair-test mismatch on {bad}: do not ship")


if __name__ == "__main__":
    main()
