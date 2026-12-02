# Results, 30 Nov 2026: six models retrained for the website

Each model was retrained with the exact project code (`mc_lib.py`, `fastenv.py`, gymnasium 1.4.0) and the same seed as
the original run, then put through the fair test (greedy, tracks 1000–1009, 1000-frame limit, unseen state → gas).
Every one reproduces its recorded score. The retrained presented agent is identical to the site's `q_table.json`
(same Q-values, same visit counts).

| Model | id | Seed | States (visited) | Fair test, this seed | 6-seed mean ± std | Pool 5000–5009: laps + almost | Pool mean at test limit |
|---|---|---|---|---|---|---|---|
| 2 rows | mc_2rows | 0 | 36 (36) | 628.5 | 440 ± 103 | 0 + 3 | 622.7 |
| 2 rows + speed (presented) | mc_2rows_speed | 5 | 108 (98) | 685.6 | 563 ± 73 | 5 + 2 | 670.8 |
| 2 rows + speed, first-visit | mc_2rows_speed_fv | 5 | 108 (108) | 602.5 | 487 ± 75 | 0 + 2 | 517.7 |
| 2 rows + speed, Q-learning | q_2rows_speed | 1 | 108 (106) | 383.7 | 314 ± 80 | 0 + 5 | 391.8 |
| 3 rows | mc_3rows | 5 | 216 (174) | 547.2 | 291 ± 209 | 0 + 4 | 664.8 |
| 3 rows + speed | mc_3rows_speed | 1 | 648 (385) | 743.2 | 574 ± 111 | 5 + 3 | 794.8 |

Settings: 2 rows and 3 rows use γ 0.99, no early stop (2 rows: 800 episodes; 3 rows: 400). The speed models use
γ 0.90, grass early stop 50 (400 episodes; first-visit 800). Q-learning uses α 0.1.

- **2 rows:** all 6 seeds were retrained to pick the best: 628.5, 308.2, 383.4, 454.5, 492.7, 375.4 (seeds 0–5),
  mean 440.4 ± 102.7, which matches the recorded 440 ± 103.
- **Best of 6.** Each model's seed was chosen by its test score, so the "this seed" column flatters it; the 6-seed
  mean is the fair comparison. On that measure the presented agent and 3 rows + speed tie.
- **Pool columns** cover only 10 tracks never used in training or testing, so they are noisy.
- **Visit counts n:** every-visit = returns averaged; first-visit = first-visit returns averaged; Q-learning = times
  the action was taken (counted for display only, not used in learning).

## Generator fix (stuck rule)
`generate_runs.py` used to stop a website run after 60 decisions with no new tile, even before the 1000-frame test
limit. The real test keeps driving and cars sometimes recover (3 rows on track 1004: 82 points if cut, 311 in the test).
Now the stuck stop only applies after the limit, so every run contains the full fair test. On the live site, 23 of
the presented agent's 100 pool runs were cut early by the old rule; they need regenerating.

Run checks: all 6 models × 10 test tracks reproduce the fair test exactly (60/60 OK). Run files: 1000–1009 and
5000–5009 for every model, lossless sprites. Sizes: 8.2–9.8 MB per model, 14 MB for Q-learning (its runs are long).
