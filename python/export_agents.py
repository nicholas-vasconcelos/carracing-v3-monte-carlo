"""Turn training results into website agent files (same layout as q_table.json, plus metadata) and agents.json."""
import json, os, sys

SRC = "results"
OUT = "site_agents"
STATE_KEY = {
    (2, False): "near,far",
    (2, True): "near,far,speed",
    (3, False): "near,mid,far",
    (3, True): "near,mid,far,speed",
}
# id, result file, label pt, label en, short pt, short en, method, 6-seed mean, std, note
META = [
    ("mc_2rows", None, "2 linhas", "2 rows", "2L", "2R", "mc_every", 440, 103,
     "Monte Carlo every-visit, rows 60/40, gamma 0.99, 800 episodes, no early stop"),
    ("mc_2rows_speed", "r2spd_ev", "2 linhas + velocidade", "2 rows + speed", "2L+V", "2R+S", "mc_every", 563, 73,
     "The presented agent. Monte Carlo every-visit, rows 60/40 + speed, gamma 0.90, grass early stop 50, 400 episodes"),
    ("mc_2rows_speed_fv", "r2spd_fv", "2 linhas + velocidade (first-visit)", "2 rows + speed (first-visit)", "FV", "FV",
     "mc_first", 487, 75,
     "Monte Carlo first-visit, same settings as the presented agent, 800 episodes. n = number of first-visit returns averaged"),
    ("q_2rows_speed", "r2spd_q", "2 linhas + velocidade (Q-learning)", "2 rows + speed (Q-learning)", "QL", "QL",
     "q_learning", 314, 80,
     "Q-learning, alpha 0.1, same state and settings as the presented agent, 400 episodes. n = times the action was taken (= updates)"),
    ("mc_3rows", "r3", "3 linhas", "3 rows", "3L", "3R", "mc_every", 291, 209,
     "Monte Carlo every-visit, rows 60/40/20, gamma 0.99, 400 episodes, no early stop"),
    ("mc_3rows_speed", "r3spd", "3 linhas + velocidade", "3 rows + speed", "3L+V", "3R+S", "mc_every", 574, 111,
     "Monte Carlo every-visit, rows 60/40/20 + speed, gamma 0.90, grass early stop 50, 400 episodes"),
]
CFG_KEYS = ["rows", "speed", "gamma", "episodes", "eps_decay", "eps_min", "frame_skip", "grass_limit", "first_visit", "algo", "alpha"]


def best_r2():
    runs = [json.load(open(f"{SRC}/r2_s{s}.json")) for s in range(6) if os.path.exists(f"{SRC}/r2_s{s}.json")]
    return max(runs, key=lambda r: r["test_mean"]), runs


def main():
    os.makedirs(OUT, exist_ok=True)
    manifest = []
    for aid, src, lpt, len_, spt, sen, method, mean6, std6, note in META:
        if src is None:
            if not all(os.path.exists(f"{SRC}/r2_s{s}.json") for s in range(6)):
                print("skip", aid, "(2-row seeds not finished)"); continue
            r, all_runs = best_r2()
            per_seed = [x["test_mean"] for x in sorted(all_runs, key=lambda x: x["seed"])]
        else:
            r = json.load(open(f"{SRC}/{src}.json")); per_seed = None
        cfg = {k: r["cfg"][k] for k in CFG_KEYS}
        cfg["seed"] = r["seed"]
        n_rows = len(cfg["rows"])
        agent = dict(
            id=aid, description=note, label=dict(pt=lpt, en=len_), short=dict(pt=spt, en=sen), method=method,
            config=cfg, state_key=STATE_KEY[(n_rows, cfg["speed"])] +
            "  (row buckets: 0 far-left,1 left,2 center,3 right,4 far-right,5 no road; speed: 0 <15, 1 15-35, 2 >35)",
            n_states=6 ** n_rows * (3 if cfg["speed"] else 1), visited=len(r["states"]),
            actions=["nothing", "right", "left", "gas", "brake"],
            unseen_state_rule="if a state is not in the table, take action 3 (gas)",
            fair_test=r["test"], fair_test_mean=r["test_mean"],
            six_seed_mean=mean6, six_seed_std=std6, best_of_six=True,
            states=r["states"])
        if per_seed:
            agent["six_seed_test_means"] = per_seed
        json.dump(agent, open(f"{OUT}/{aid}.json", "w"), indent=1)
        manifest.append({k: agent[k] for k in ("id", "label", "short", "method", "n_states", "visited", "fair_test_mean",
                                                "six_seed_mean", "six_seed_std")} |
                        dict(rows=cfg["rows"], speed=cfg["speed"], seed=cfg["seed"], episodes=cfg["episodes"],
                             gamma=cfg["gamma"], default=aid == "mc_2rows_speed"))
        print(f"{aid}: seed {cfg['seed']} fair test {r['test_mean']} visited {len(r['states'])}/{agent['n_states']}")
    json.dump(dict(agents=manifest), open(f"{OUT}/agents.json", "w"), indent=1, ensure_ascii=False)


if __name__ == "__main__":
    main()
