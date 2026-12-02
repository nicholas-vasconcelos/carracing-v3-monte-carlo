"""Tabular Monte Carlo Control for CarRacing-v3: state, policy, episode, update, training, fair test.
Also has tabular Q-learning (algo="q") as a comparison, with the same state, policy and fair test."""
import time
import numpy as np
from collections import defaultdict
from fastenv import FastEnv

N_ACTIONS  = 5                    # 0 nothing, 1 steer RIGHT, 2 steer LEFT, 3 gas, 4 brake (Gymnasium order)
MAX_STEPS  = 250                  # decisions per episode (the env itself stops at 1000 frames)
TEST_SEEDS = range(1000, 1010)    # the 10 fixed tracks of the fair test

DEFAULT = dict(
    rows=[60, 40],                # image rows we scan, nearest first (the car is around row 70)
    speed=False,                  # add the speed bucket to the state?
    episodes=400,
    gamma=0.99,                   # discount
    eps_decay=0.7,                # epsilon goes 1.0 -> eps_min over this fraction of training
    eps_min=0.05,
    frame_skip=4,                 # each decision is repeated for 4 frames
    grass_limit=None,             # early stop: end a TRAINING episode after this many decisions in a row with no road in front
    first_visit=False,            # False = every-visit MC (what all our results use); True = first-visit MC
    algo="mc",                    # "mc" = Monte Carlo (end of episode); "q" = Q-learning (every step)
    alpha=0.1,                    # Q-learning step size (MC uses 1/N, the average)
)

# ---------------- 1. State ----------------
def is_road(row):
    """Road pixels are gray: R, G and B are almost equal (grass is green)."""
    r, g, b = row[:, 0].astype(int), row[:, 1].astype(int), row[:, 2].astype(int)
    return (abs(r - g) < 20) & (abs(g - b) < 20) & (r > 80)

def road_center(obs, y, ref):
    """Center of the road piece on row y that is closest to x = ref (handles hairpins)."""
    cols = np.where(is_road(obs[y]))[0]
    if len(cols) == 0:
        return None
    pieces = np.split(cols, np.where(np.diff(cols) > 1)[0] + 1)
    centers = [p.mean() for p in pieces]
    return min(centers, key=lambda c: abs(c - ref))

def bucket(center):
    """0 far-left, 1 left, 2 center, 3 right, 4 far-right, 5 = no road on this row."""
    if center is None:
        return 5
    return int(np.digitize(center - 48, [-12, -4, 4, 12]))

def speed_bucket(env):
    """0 slow (<15), 1 medium (15-35), 2 fast (>35), read from the car's speedometer."""
    return int(np.digitize(env.speed(), [15, 35]))

def get_state(obs, env, cfg):
    ref, state = 48, []
    for y in cfg["rows"]:                          # each row looks for the road next to the previous row's road
        c = road_center(obs, y, ref)
        state.append(bucket(c))
        if c is not None:
            ref = c
    if cfg["speed"]:
        state.append(speed_bucket(env))
    return tuple(state)

def n_states(cfg):
    return 6 ** len(cfg["rows"]) * (3 if cfg["speed"] else 1)

# ---------------- 2. Policy ----------------
def choose_action(Q, state, eps):
    if np.random.rand() < eps:
        return np.random.randint(N_ACTIONS)        # explore
    return int(np.argmax(Q[state]))                # exploit

# ---------------- 3. One episode ----------------
def play_episode(env, Q, eps, cfg, seed=None, training=True, stats=None):
    """Returns the list of (state, action, reward). training=False is the greedy fair test:
    no early stop, and a state never seen in training uses action 3 (gas).
    With algo="q" and training=True, Q is updated after every step (q_update)."""
    learn_q = training and cfg.get("algo", "mc") == "q"
    obs = env.reset(seed=seed)
    episode, on_grass = [], 0
    s = get_state(obs, env, cfg)
    for _ in range(MAX_STEPS):
        if training:
            on_grass = on_grass + 1 if s[0] == 5 else 0          # no road on the nearest row
            if cfg["grass_limit"] is not None and on_grass > cfg["grass_limit"]:
                break                                            # early stop: too long in the grass
            a = choose_action(Q, s, eps)
        else:
            a = int(np.argmax(Q[s])) if s in Q else 3
        obs, r, done = env.step(a, cfg["frame_skip"])
        s2 = get_state(obs, env, cfg)
        episode.append((s, a, r))
        if learn_q:
            q_update(Q, s, a, r, s2, done, cfg["alpha"], cfg["gamma"])
            if stats is not None:
                stats["updates"] = stats.get("updates", 0) + 1
        s = s2
        if done:
            break
    return episode

# ---------------- 4a. Monte Carlo update ----------------
def mc_update(Q, N, episode, gamma, first_visit=False):
    """Walk the episode backwards: G = r + gamma*G, then move Q(s,a) to the average of the returns seen.
    every-visit (default): every occurrence of (s,a) adds its return.
    first-visit: only the first occurrence of (s,a) in the episode adds its return.
    Returns the number of Q updates made."""
    first = {}
    if first_visit:
        for t, (s, a, _) in enumerate(episode):        # forward pass: first time each (s,a) appears
            first.setdefault((s, a), t)
    G, updates = 0.0, 0
    for t in range(len(episode) - 1, -1, -1):
        s, a, r = episode[t]
        G = r + gamma * G
        if first_visit and first[(s, a)] != t:
            continue                                   # a later visit: its return is not used
        N[s][a] += 1
        Q[s][a] += (G - Q[s][a]) / N[s][a]
        updates += 1
    return updates

# ---------------- 4b. Q-learning update ----------------
def q_update(Q, s, a, r, s2, done, alpha, gamma):
    """One TD step: Q(s,a) <- Q(s,a) + alpha * (r + gamma * max_a' Q(s',a') - Q(s,a)).
    The target uses our own estimate of the next state (bootstrapping) instead of the real return G.
    At the end of the episode there is no next state, so the target is just r."""
    nxt = Q.get(s2)                                    # .get: do not mark s2 as visited just by looking at it
    best_next = 0.0 if (done or nxt is None) else float(np.max(nxt))
    target = r + gamma * best_next
    Q[s][a] += alpha * (target - Q[s][a])

# ---------------- 5. Training ----------------
def train(cfg, seed, log=None, stats=None, N_out=None):
    """N_out (optional dict): filled with the visit counts N[s][a]. For Q-learning, N is only counted
    for display (how often each action was taken in each state); it does not affect learning."""
    np.random.seed(seed)
    env = FastEnv()
    Q = defaultdict(lambda: np.zeros(N_ACTIONS))
    N = defaultdict(lambda: np.zeros(N_ACTIONS))
    E, scores, decisions = cfg["episodes"], [], 0
    for ep in range(E):
        eps = max(cfg["eps_min"], 1.0 - ep / (cfg["eps_decay"] * E))
        episode = play_episode(env, Q, eps, cfg, seed=seed if ep == 0 else None, stats=stats)
        if cfg.get("algo", "mc") == "mc":
            n_upd = mc_update(Q, N, episode, cfg["gamma"], cfg.get("first_visit", False))
            if stats is not None:
                stats["updates"] = stats.get("updates", 0) + n_upd
        else:
            for s, a, _ in episode:
                N[s][a] += 1
        scores.append(sum(r for _, _, r in episode))
        decisions += len(episode)
        if log and (ep + 1) % 100 == 0:
            print(f"{log} episode {ep+1}/{E} eps {eps:.2f} avg last 20: {np.mean(scores[-20:]):.0f}", flush=True)
    env.close()
    if N_out is not None:
        N_out.update(dict(N))
    return dict(Q), scores, decisions

# ---------------- 6. Fair test ----------------
def fair_test(Q, cfg):
    env = FastEnv()
    out = [sum(r for _, _, r in play_episode(env, Q, 0.0, cfg, seed=sd, training=False)) for sd in TEST_SEEDS]
    env.close()
    return out
