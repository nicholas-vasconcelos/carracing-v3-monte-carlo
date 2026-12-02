// UI strings, pt-BR (default) and English. Function names (mc_update) stay in English in both.
export const STR = {
  pt: {
    // ---- models and race ----
    model: 'Modelo', focus_car: 'Carro em foco', race: 'Corrida',
    race_note: 'Cada carro é uma repetição da sua própria simulação; eles não se tocam.',
    choose_models: 'Escolha de 2 a 6 modelos', select_all: 'Selecionar todos', clear_sel: 'Limpar', change_cars_btn: 'Trocar carros',
    start_race: 'Começar a corrida', exit_race: 'Sair da corrida', change_cars: 'trocar carros', show_result: 'ver resultado final', result_close: 'Fechar',
    near_s: 'perto', mid: 'meio', far_s: 'longe',
    row_lbl: n => `linha ${n}`,
    not_in_state: 'não faz parte do estado',
    best_of_six: 'melhor de 6 sementes', six_mean: 'média de 6 sementes', this_seed: 'nesta semente',
    follow_state: 'seguir estado', standings: 'Classificação',
    at_limit_lead: 'na frente no limite do teste',
    track_missing: (a, m, b) => `A pista ${a} não existe para ${m} → pista ${b}`,
    race_track_missing: (a, b) => `A pista ${a} não existe para todos estes carros → pista ${b}`,
    n_every: 'n = retornos usados na média', n_first: 'n = retornos da primeira visita usados na média',
    n_q: 'n = vezes que a ação foi tomada (atualizações)',
    states_n: n => `${n} estados`,
    test_short: v => `teste: ${v}`, mean_short: v => `média 6 sementes: ${v}`,
    model_line: (v, m, sd) => `teste: <b>${v}</b> nesta semente · média de 6 sementes: <b>${m} ± ${sd}</b>`,
    method_name: { mc_every: 'Monte Carlo tabular', mc_first: 'Monte Carlo tabular (primeira visita)', q_learning: 'Q-learning tabular' },
    qhead: (n, v) => `Tabela Q · a melhor ação em cada um dos ${n} estados · ${v} visitados`,
    far20_title: b => `longe (linha 20): ${b}`, far20_short: b => `longe: ${b}`,
    axes: { r2: 'linhas = perto (60) · colunas = longe (40)', r2s: 'linhas = perto (60) · colunas = longe (40) · um quadro por velocidade',
            r3: 'linhas = perto (60) · colunas = meio (40) · cada quadro = longe (20)',
            r3s: 'linhas = perto (60) · colunas = meio (40) · cada quadro = longe (20) · abas = velocidade' },
    shade: 'cinza = n total (escala log)',
    pool_counts: (n, a, b) => `Em ${n} pistas nunca vistas no treino: volta completa em ${a}, pelo menos 95% dos trechos em ${b}.`,
    tests_model: m => `Modelo: ${m}.`,
    about_models: 'sobre os modelos',
    live: 'ao vivo', final: 'final', pos: n => `${n}º`,
    col_car: 'Carro', col_score: 'Pontos', col_fair: 'No limite do teste', col_lap: 'Volta', col_dec: 'Decisões', col_out: 'Resultado',
    race_sub: (n, s) => `Corrida · ${n} carros · pista ${s}`,
    models_h: 'Os seis modelos',
    models_intro: 'Todos usam as mesmas 5 ações e o mesmo jogo; mudam o estado (quantas linhas da imagem o carro lê, e se a velocidade entra) e o método de aprendizado. Cada um foi treinado com 6 sementes diferentes, e aqui aparece a <b>melhor de 6 sementes: escolhida pela nota no teste, por isso a média é o número justo</b>. Pela média de 6 sementes, o modelo apresentado (2 linhas + velocidade) e 3 linhas + velocidade empatam; Q-learning fica em último.',
    card_state: 'Estado', card_method: 'Método', card_train: 'Treino', card_scores: 'Notas',
    card_rows: (rows, sp) => `${rows} ${sp ? '+ velocidade' : '(sem velocidade)'}`,
    early_stop: g => g ? `episódio de treino parado após ${g} decisões seguidas sem pista perto` : 'sem parada antecipada',
    train_line: (g, e, es, sd) => `γ = ${g} · ${e} episódios · ${es} · semente ${sd}`,
    method_long: {
      mc_every: 'Monte Carlo de toda visita: no fim de cada episódio, cada visita a (s, a) entra na média: Q[s,a] += (G − Q[s,a]) / N[s,a].',
      mc_first: 'Monte Carlo de primeira visita: no fim de cada episódio, só a primeira visita a cada (s, a) entra na média.',
      q_learning: 'Q-learning: depois de cada passo, Q[s,a] += α (r + γ · max Q[s′, ·] − Q[s,a]), com α fixo (sem média por N).',
    },
    takeaway: {
      mc_2rows_speed: 'O modelo apresentado neste site.',
      mc_2rows: 'Sem velocidade no estado, não distingue “devagar, acelere” de “rápido, tire o pé”.',
      mc_3rows: 'Enxerga mais longe, mas ainda sem velocidade; nunca superou o modelo com velocidade.',
      mc_3rows_speed: 'Empata com 2L + Velocidade (Toda visita) na média, com 6× mais estados; esta semente é o melhor agente individual que treinamos.',
      mc_2rows_speed_fv: 'Cerca de um quinto das atualizações por episódio; pontuou menos que o de toda visita em 5 de 6 sementes.',
      q_2rows_speed: 'Usa as próprias estimativas para atualizar (bootstrap); com estados grosseiros os erros se espalham; último em todas as 6 sementes.',
    },
    locale: 'pt-BR',
    title: 'Ensinando um carro a dirigir com uma tabela',
    subtitle: 'Monte Carlo tabular · 108 estados · γ = 0,90',
    new_track: 'Nova pista',
    panel: 'O que o agente vê',
    near_lbl: 'perto · linha 60',
    far_lbl: 'longe · linha 40',
    state: 'Estado',
    near_w: 'perto', far_w: 'longe', speed_w: 'velocidade',
    road_pos: ['pista bem à esquerda', 'pista à esquerda', 'pista no centro', 'pista à direita', 'pista bem à direita', 'sem pista'],
    speeds: ['lenta', 'média', 'rápida'],
    speed_title: s => 'velocidade ' + s,
    buckets: ['E+', 'E', 'C', 'D', 'D+', 'ø'],
    qtable: 'Tabela Q · a melhor ação em cada um dos 108 estados',
    legend_simple: arrow => `<span>${arrow} melhor ação</span><span><i class="sw cur"></i>estado atual</span><span><i class="sw hatch"></i>nunca visitado</span><span>linhas = perto · colunas = longe</span>`,
    never: 'nunca visitado',
    actions: ['nada', 'direita', 'esquerda', 'acelerar', 'frear'],
    qbars: 'Q(estado atual, ação) · retorno médio aprendido',
    not_tried: 'não testada',
    unseen_bars: 'Este estado nunca apareceu no treino: não há valores Q.',
    action: 'Ação',
    greedy: 'a de maior Q',
    unseen: 'estado nunca visto → acelerar (regra)',
    points: 'Pontos', lap: 'Volta', decisions: 'Decisões', speed: 'Velocidade', track: 'Pista',
    at_limit: v => `no limite do teste: ${v}`,
    test_limit: 'limite do teste',
    test_tracks: 'Pistas do teste',
    test_track_lbl: 'pista do teste',
    unseen_track: 'pista nunca vista no treino',
    follow: 'Seguir o carro', follow_leader: 'Seguir o líder',
    about: 'Sobre',
    play: 'Reproduzir', pause: 'Pausar',
    loading: 'Carregando a pista…',
    load_error: 'Não foi possível carregar esta pista.',
    outcome: {
      lap: 'Volta completa',
      almost_lap: 'Quase a volta toda (≥ 95 % dos trechos)',
      off_map: 'Saiu do mapa (−100)',
      stuck: 'Ficou preso (60 decisões sem trecho novo)',
      time_limit: 'Tempo esgotado',
    },
    outcome_short: { lap: 'Volta completa', almost_lap: 'Quase a volta', off_map: 'Saiu do mapa', stuck: 'Ficou preso', time_limit: 'Tempo esgotado' },
    fair_pts: v => `${v} pontos no teste`,
    fair_unit: 'pontos no teste',
    tests_sub: 'As 10 pistas do teste justo, da maior para a menor pontuação. Pontos no limite normal do jogo (1000 quadros); escolha uma para assistir.',
    result_scores: (s, f) => `${s} pontos · no limite do teste (1000 quadros): ${f}`,
    result_scores_early: s => `${s} pontos · terminou antes do limite do teste (1000 quadros)`,
    result_meta: (lap, d) => `volta: ${lap} · ${d} decisões`,
    replay: 'Ver de novo',
    pool_line: (n, a, b) => `Em ${n} pistas nunca vistas no treino, o agente completa a volta em ${a} delas e passa por pelo menos 95% dos trechos em ${b}.`,
    close: 'Fechar',
    keys: 'Teclas: espaço pausa · N nova pista · M próximo modelo (na corrida: próximo carro em foco) · ← → decisão anterior/próxima · 1–4 velocidade · F seguir o carro (na corrida: o líder) · roda do mouse: zoom (duplo clique volta) · L idioma',
    about_html: `
<h2>Como este carro aprendeu a dirigir</h2>
<p class="muted">O texto abaixo descreve o modelo padrão, 2L + Velocidade (Toda visita). Os outros cinco modelos estão nos cartões no fim.</p>
<p><b>O que o agente vê.</b> A cada decisão o jogo (CarRacing-v3) entrega uma imagem de 96×96 pixels. O agente lê só duas linhas dela: a linha 60 (perto) e a linha 40 (longe). Em cada linha ele procura o asfalto cinza e anota onde está o centro da pista em relação ao carro, em 6 faixas: bem à esquerda, à esquerda, no centro, à direita, bem à direita ou sem pista. Junto com a velocidade (lenta, média ou rápida, lida do velocímetro do simulador), isso dá 6 × 6 × 3 = <b>108 estados</b>.</p>
<p><b>No painel.</b> A imagem é a real, de 96×96, que o agente recebeu em cada decisão. Amarelo: as duas linhas que ele lê, com marcas nos limites das faixas. Vermelho: o centro da pista que ele encontrou. Azul: a coluna do carro.</p>
<p><b>A tabela Q.</b> Para cada estado <i>s</i> e cada uma das 5 ações <i>a</i> (nada, direita, esquerda, acelerar, frear), Q(s, a) é o retorno médio G que o carro obteve depois de fazer <i>a</i> em <i>s</i>, com desconto γ = 0,90.</p>
<p><b>Como ela foi aprendida.</b> Monte Carlo de toda visita: 400 episódios de treino com política ε-gulosa (ε caiu de 1,0 para 0,05 ao longo de 70 % do treino). No fim de cada episódio, <code>mc_update</code> percorre o episódio de trás para frente: G = r + γG, N[s,a] += 1, Q[s,a] += (G − Q[s,a]) / N[s,a]. Nenhuma rede neural: o agente inteiro é essa tabela.</p>
<p><b>Aqui o carro é guloso:</b> sempre escolhe a ação de maior Q. Se cair num estado que nunca apareceu no treino (10 dos 108), acelera, por regra.</p>
<p><b>O que você está vendo.</b> As corridas foram simuladas antes, em Python, com o jogo real e esta mesma tabela, e são reproduzidas aqui. Nenhuma física roda no navegador. As pistas 1000–1009 são as do teste justo; as outras nunca foram usadas no treino nem no teste.</p>
<p><b>Números.</b> No teste justo (pistas 1000–1009, o limite normal de 1000 quadros do jogo, que inclui os 50 quadros iniciais de zoom), a média foi <b>685,6</b> pontos. Este é o modelo ajustado; a média em 6 sementes de treino foi 563 ± 73, e esta (semente 5) foi a melhor das 6 no teste, por isso a média é o número justo. Aqui as corridas podem continuar além desse limite (até 600 decisões) para dar para ver a volta inteira, por isso o resultado mostra os dois placares.</p>
<p><b>Limites, com honestidade.</b> A tabela é grosseira, então o carro ziguezagueia. Às vezes ele sai da pista, sai do mapa ou fica preso, e isso aparece como aconteceu. Um detalhe do jogo: na versão usada (gymnasium 1.4.0) a volta só conta quando o carro toca <i>todos</i> os trechos da pista; se pular um ou dois numa curva, ele dá a volta inteira mas o jogo não conta. Por isso mostramos também a taxa de “quase a volta toda”.</p>`,
  },
  en: {
    // ---- models and race ----
    model: 'Model', focus_car: 'Car in focus', race: 'Race',
    race_note: "Each car replays its own simulation; they don't touch.",
    choose_models: 'Pick 2 to 6 models', select_all: 'Select all', clear_sel: 'Clear', change_cars_btn: 'Change cars',
    start_race: 'Start the race', exit_race: 'Leave the race', change_cars: 'change cars', show_result: 'final result', result_close: 'Close',
    near_s: 'near', mid: 'middle', far_s: 'far',
    row_lbl: n => `row ${n}`,
    not_in_state: 'not part of the state',
    best_of_six: 'best of 6 seeds', six_mean: '6-seed mean', this_seed: 'this seed',
    follow_state: 'follow state', standings: 'Standings',
    at_limit_lead: "ahead at the test's limit",
    track_missing: (a, m, b) => `Track ${a} doesn't exist for ${m} → track ${b}`,
    race_track_missing: (a, b) => `Track ${a} doesn't exist for all these cars → track ${b}`,
    n_every: 'n = returns averaged', n_first: 'n = first-visit returns averaged',
    n_q: 'n = times the action was taken (updates)',
    states_n: n => `${n} states`,
    test_short: v => `test: ${v}`, mean_short: v => `6-seed mean: ${v}`,
    model_line: (v, m, sd) => `test: <b>${v}</b> this seed · 6-seed mean: <b>${m} ± ${sd}</b>`,
    method_name: { mc_every: 'Tabular Monte Carlo', mc_first: 'Tabular Monte Carlo (first-visit)', q_learning: 'Tabular Q-learning' },
    qhead: (n, v) => `Q-table · the best action in each of the ${n} states · ${v} visited`,
    far20_title: b => `far (row 20): ${b}`, far20_short: b => `far: ${b}`,
    axes: { r2: 'rows = near (60) · columns = far (40)', r2s: 'rows = near (60) · columns = far (40) · one grid per speed',
            r3: 'rows = near (60) · columns = middle (40) · each grid = far (20)',
            r3s: 'rows = near (60) · columns = middle (40) · each grid = far (20) · tabs = speed' },
    shade: 'grey = total n (log scale)',
    pool_counts: (n, a, b) => `On ${n} tracks never seen in training: lap complete on ${a}, at least 95% of the tiles on ${b}.`,
    tests_model: m => `Model: ${m}.`,
    about_models: 'about the models',
    live: 'live', final: 'final', pos: n => ['1st', '2nd', '3rd'][n - 1] || `${n}th`,
    col_car: 'Car', col_score: 'Points', col_fair: "At the test's limit", col_lap: 'Lap', col_dec: 'Decisions', col_out: 'Result',
    race_sub: (n, s) => `Race · ${n} cars · track ${s}`,
    models_h: 'The six models',
    models_intro: 'All use the same 5 actions and the same game; they differ in the state (how many image rows the car reads, and whether speed is included) and in the learning method. Each was trained with 6 different seeds, and the one shown is the <b>best of 6 seeds: picked by its test score, so the mean is the fair number</b>. By the 6-seed mean, the presented model (2 rows + speed) and 3 rows + speed are tied; Q-learning is last.',
    card_state: 'State', card_method: 'Method', card_train: 'Training', card_scores: 'Scores',
    card_rows: (rows, sp) => `${rows} ${sp ? '+ speed' : '(no speed)'}`,
    early_stop: g => g ? `training episode stopped after ${g} decisions in a row with no road near` : 'no early stop',
    train_line: (g, e, es, sd) => `γ = ${g} · ${e} episodes · ${es} · seed ${sd}`,
    method_long: {
      mc_every: 'Every-visit Monte Carlo: at the end of each episode, every visit to (s, a) goes into the average: Q[s,a] += (G − Q[s,a]) / N[s,a].',
      mc_first: 'First-visit Monte Carlo: at the end of each episode, only the first visit to each (s, a) goes into the average.',
      q_learning: 'Q-learning: after every step, Q[s,a] += α (r + γ · max Q[s′, ·] − Q[s,a]), with a fixed α (no 1/N average).',
    },
    takeaway: {
      mc_2rows_speed: 'The model presented on this site.',
      mc_2rows: 'No speed in the state, so it can’t tell “slow, accelerate” from “fast, lift off”.',
      mc_3rows: 'Sees further ahead but still no speed; never beat the speed agent.',
      mc_3rows_speed: 'Ties 2L + Speed (Every Visit) on average with 6× more states; this seed is the best single agent we trained.',
      mc_2rows_speed_fv: 'About a fifth of the updates per episode; scored lower than every-visit on 5 of 6 seeds.',
      q_2rows_speed: 'Bootstraps from its own estimates; with coarse states the errors spread; last on all 6 seeds.',
    },
    locale: 'en-US',
    title: 'Teaching a car to drive with a table',
    subtitle: 'Tabular Monte Carlo · 108 states · γ = 0.90',
    new_track: 'New track',
    panel: 'What the agent sees',
    near_lbl: 'near · row 60',
    far_lbl: 'far · row 40',
    state: 'State',
    near_w: 'near', far_w: 'far', speed_w: 'speed',
    road_pos: ['road far left', 'road on the left', 'road in the centre', 'road on the right', 'road far right', 'no road'],
    speeds: ['slow', 'medium', 'fast'],
    speed_title: s => s + ' speed',
    buckets: ['L+', 'L', 'C', 'R', 'R+', 'ø'],
    qtable: 'Q-table · the best action in each of the 108 states',
    legend_simple: arrow => `<span>${arrow} best action</span><span><i class="sw cur"></i>current state</span><span><i class="sw hatch"></i>never visited</span><span>rows = near · columns = far</span>`,
    never: 'never visited',
    actions: ['nothing', 'right', 'left', 'gas', 'brake'],
    qbars: 'Q(current state, action) · learned average return',
    not_tried: 'not tried',
    unseen_bars: 'This state never came up in training: there are no Q-values.',
    action: 'Action',
    greedy: 'highest Q',
    unseen: 'state never seen → gas (rule)',
    points: 'Points', lap: 'Lap', decisions: 'Decisions', speed: 'Speed', track: 'Track',
    at_limit: v => `at the test limit: ${v}`,
    test_limit: 'test limit',
    test_tracks: 'Test tracks',
    test_track_lbl: 'test track',
    unseen_track: 'track never seen in training',
    follow: 'Follow car', follow_leader: 'Follow leader',
    about: 'About',
    play: 'Play', pause: 'Pause',
    loading: 'Loading the track…',
    load_error: 'Could not load this track.',
    outcome: {
      lap: 'Lap complete',
      almost_lap: 'Almost the whole lap (≥ 95 % of tiles)',
      off_map: 'Left the map (−100)',
      stuck: 'Got stuck (60 decisions without a new tile)',
      time_limit: 'Time limit',
    },
    outcome_short: { lap: 'Lap complete', almost_lap: 'Almost the lap', off_map: 'Left the map', stuck: 'Got stuck', time_limit: 'Time limit' },
    fair_pts: v => `${v} points in the test`,
    fair_unit: 'points in the test',
    tests_sub: "The 10 fair-test tracks, from highest to lowest score. Points at the game's normal limit (1000 frames); pick one to watch.",
    result_scores: (s, f) => `${s} points · at the test's limit (1000 frames): ${f}`,
    result_scores_early: s => `${s} points · ended before the test's limit (1000 frames)`,
    result_meta: (lap, d) => `lap: ${lap} · ${d} decisions`,
    replay: 'Watch again',
    pool_line: (n, a, b) => `On ${n} tracks never seen in training, the agent completes the lap on ${a} of them and covers at least 95% of the tiles on ${b}.`,
    close: 'Close',
    keys: 'Keys: space pause · N new track · M next model (in a race: next car in focus) · ← → previous/next decision · 1–4 speed · F follow car (in a race: the leader) · mouse wheel: zoom (double-click resets) · L language',
    about_html: `
<h2>How this car learned to drive</h2>
<p class="muted">The text below describes the default model, 2L + Speed (Every Visit). The other five models are in the cards at the end.</p>
<p><b>What the agent sees.</b> At every decision the game (CarRacing-v3) hands over a 96×96 pixel image. The agent reads only two rows of it: row 60 (near) and row 40 (far). On each row it looks for the grey asphalt and notes where the road's centre is relative to the car, in 6 buckets: far left, left, centre, right, far right or no road. Together with the speed (slow, medium or fast, read from the simulator's speedometer) that gives 6 × 6 × 3 = <b>108 states</b>.</p>
<p><b>In the panel.</b> The image is the real 96×96 one the agent received at each decision. Yellow: the two rows it reads, with ticks at the bucket edges. Red: the road centre it found. Blue: the car's column.</p>
<p><b>The Q-table.</b> For each state <i>s</i> and each of the 5 actions <i>a</i> (nothing, right, left, gas, brake), Q(s, a) is the average return G the car got after taking <i>a</i> in <i>s</i>, with discount γ = 0.90.</p>
<p><b>How it was learned.</b> Every-visit Monte Carlo: 400 training episodes with an ε-greedy policy (ε went from 1.0 to 0.05 over 70 % of training). At the end of each episode, <code>mc_update</code> walks the episode backwards: G = r + γG, N[s,a] += 1, Q[s,a] += (G − Q[s,a]) / N[s,a]. No neural network: the whole agent is this table.</p>
<p><b>Here the car is greedy:</b> it always takes the action with the highest Q. If it lands in a state that never came up in training (10 of the 108), it presses gas, by rule.</p>
<p><b>What you are watching.</b> The runs were simulated beforehand in Python, with the real game and this same table, and are replayed here. No physics runs in the browser. Tracks 1000–1009 are the fair-test tracks; the others were never used in training or testing.</p>
<p><b>Numbers.</b> In the fair test (tracks 1000–1009, the game's normal 1000-frame limit, which includes the 50 zoom-in frames at the start) the mean was <b>685.6</b> points. This is the tuned model; the mean over 6 training seeds was 563 ± 73, and this one (seed 5) was the best of the 6 on the test, so the mean is the fair number. Here runs may continue past that limit (up to 600 decisions) so you can watch whole laps, which is why the result shows both scores.</p>
<p><b>Limits, honestly.</b> The table is coarse, so the car wobbles. Sometimes it leaves the road, leaves the map or gets stuck, and that is shown as it happened. One game detail: in the version used (gymnasium 1.4.0) a lap only counts when the car touches <i>every</i> tile; if it skips one or two in a corner it goes all the way round but the game does not count it. That is why we also show the “almost the whole lap” rate.</p>`,
  },
};

let lang = 'pt';
try { const s = localStorage.getItem('lang'); if (s === 'en' || s === 'pt') lang = s; } catch (e) { /* storage blocked */ }

export function getLang() { return lang; }
export function setLang(l) {
  lang = l;
  try { localStorage.setItem('lang', l); } catch (e) { /* ignore */ }
}
export function T(key) { return STR[lang][key]; }

const fmtCache = {};
export function num(v, digits = 1) {
  const k = lang + digits;
  if (!fmtCache[k]) fmtCache[k] = new Intl.NumberFormat(STR[lang].locale, { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return fmtCache[k].format(v);
}
export function pct(frac, digits = 0) {
  const k = lang + 'p' + digits;
  if (!fmtCache[k]) fmtCache[k] = new Intl.NumberFormat(STR[lang].locale, { style: 'percent', minimumFractionDigits: digits, maximumFractionDigits: digits });
  return fmtCache[k].format(frac);
}
