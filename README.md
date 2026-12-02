# Carro Monte Carlo · teaching a car to drive with a table

**[Português abaixo](#português)** · **Live site: [carro-monte-carlo.vercel.app](https://carro-monte-carlo.vercel.app)** · **[Slides (PDF)](slides/Teaching_a_Car_to_Drive_with_Monte_Carlo.pdf)** · **[Demo video](docs/demo.mp4)**

[![Demo: the agent learning and driving (click for the full-quality video)](docs/demo.gif)](docs/demo.mp4)

## English

Final project of the **Reinforcement Learning** class, semester **2026.2**, taught by **Professor Rodrigo Luna**.
Done by **Nicholas Vasconcelos** and **Daniel Teixeira**.

The goal was to make a car drive in [Gymnasium's `CarRacing-v3`](https://gymnasium.farama.org/environments/box2d/car_racing/)
using only **tabular** methods: no neural network. The agent reads a few rows of the 96×96 game image, turns them into
a small discrete state, and learns a Q-table with **Monte Carlo Control**. Q-learning was trained on the same state as
a comparison.

### What is in this repository

```
slides/                              the class presentation (PDF, in Portuguese)
notebooks/treinamento_carracing.ipynb  the training, step by step, as a Jupyter notebook
python/                              the same code as scripts (training, export, website data generation)
site/                                the website (static HTML/JS, no build step), with the 6 trained models and the runs
docs/RESULTS_models.md               fair-test results of the 6 models
docs/demo.mp4                        a 45-second video of the website
```

### The method

- **State.** The car sits around row 70 of the image. On rows 60 and 40 (and 20 for the 3-row models) we find the
  centre of the road (grey pixels) and put it in a bucket: far left, left, centre, right, far right, or no road.
  The "+ speed" models also add the speed in 3 buckets. That gives 36 to 648 states.
- **Actions.** The 5 discrete actions of the game: nothing, right, left, gas, brake. Each decision is held for 4 frames.
- **Learning.** ε-greedy exploration (ε from 1.0 down to 0.05), Monte Carlo Control with every-visit or first-visit
  averaging, and Q-learning (α 0.1) as the comparison. A faster renderer (`FastEnv`) draws the same pixels the agent
  reads, only faster.
- **Fair test.** Greedy policy on 10 fixed tracks (seeds 1000–1009) with the game's normal 1000-frame limit. A state
  never seen in training uses "gas".

### Results

| Model | Method | Fair test (chosen seed) | Mean of 6 seeds |
|---|---|---|---|
| 2 rows | MC every-visit | 628.5 | 440 ± 103 |
| **2 rows + speed (presented agent)** | MC every-visit | **685.6** | 563 ± 73 |
| 2 rows + speed | MC first-visit | 602.5 | 487 ± 75 |
| 2 rows + speed | Q-learning | 383.7 | 314 ± 80 |
| 3 rows | MC every-visit | 547.2 | 291 ± 209 |
| 3 rows + speed | MC every-visit | 743.2 | 574 ± 111 |

Each model is the best of 6 training seeds, so the 6-seed mean is the fair comparison. On 60 tracks never used in
training or testing, the presented agent finishes the full lap on 43% of them and covers at least 95% of the track on 67%.
Details in [docs/RESULTS_models.md](docs/RESULTS_models.md).

### The website

![The website: the agent driving, what it sees, and its Q-table](docs/images/single_model.png)

The site replays pre-simulated runs and shows, at every decision, what the agent sees: the 96×96 image, the rows it
scans, its state, the Q-values and the action it picks, plus the whole Q-table. You can switch between the six models
or race them against each other on the same track. It is available in Portuguese and English.

![Race mode](docs/images/race.png)

### Running it

**Notebook.** Open `notebooks/treinamento_carracing.ipynb` in Jupyter or Google Colab. It needs
`gymnasium[box2d]==1.4.0` (on Windows use WSL2 or Colab, since Box2D has no Windows wheels). Training the presented
agent takes a few minutes and reproduces its recorded fair test.

**Scripts.**
```bash
cd python
python train_agents.py            # retrain all models into results/
python export_agents.py           # write them in the website format
python generate_runs.py --agent ../site/agents/mc_2rows_speed.json --seeds 1000-1009 5000-5059 --out ../site/runs/mc_2rows_speed --jobs 4
```
`generate_runs.py` checks that every test track reproduces the recorded fair test before writing anything.

**Website locally.**
```bash
cd site && python -m http.server 8000     # then open http://localhost:8000
```

---

## Português

Projeto final da disciplina de **Aprendizado por Reforço**, semestre **2026.2**, com o **Professor Rodrigo Luna**.
Feito por **Nicholas Vasconcelos** e **Daniel Teixeira**.

**[Site](https://carro-monte-carlo.vercel.app)** · **[Slides (PDF)](slides/Teaching_a_Car_to_Drive_with_Monte_Carlo.pdf)** · **[Vídeo de demonstração](docs/demo.mp4)**

O objetivo era fazer um carro dirigir no [`CarRacing-v3` do Gymnasium](https://gymnasium.farama.org/environments/box2d/car_racing/)
usando apenas métodos **tabulares**, sem rede neural. O agente lê algumas linhas da imagem 96×96 do jogo, transforma
isso num estado discreto pequeno e aprende uma tabela Q com **Monte Carlo Control**. Para comparação, também treinamos
Q-learning com o mesmo estado.

### O que tem neste repositório

```
slides/                              a apresentação da disciplina (PDF, em português)
notebooks/treinamento_carracing.ipynb  o treinamento, passo a passo, em Jupyter notebook
python/                              o mesmo código em scripts (treino, exportação, geração dos dados do site)
site/                                o site (HTML/JS estático, sem build), com os 6 modelos treinados e as corridas
docs/RESULTS_models.md               resultados do teste justo dos 6 modelos
docs/demo.mp4                        um vídeo de 45 segundos do site
```

### O método

- **Estado.** O carro fica perto da linha 70 da imagem. Nas linhas 60 e 40 (e 20 nos modelos de 3 linhas) achamos o
  centro da pista (pixels cinza) e o colocamos num balde: muito à esquerda, esquerda, centro, direita, muito à
  direita ou sem pista. Os modelos "+ velocidade" acrescentam a velocidade em 3 baldes. São de 36 a 648 estados.
- **Ações.** As 5 ações discretas do jogo: nada, direita, esquerda, acelerar, frear. Cada decisão vale por 4 frames.
- **Aprendizado.** Exploração ε-gulosa (ε de 1,0 até 0,05), Monte Carlo Control com média de toda visita ou de
  primeira visita, e Q-learning (α 0,1) para comparação. Um renderizador mais rápido (`FastEnv`) desenha os mesmos
  pixels que o agente lê, só que mais rápido.
- **Teste justo.** Política gulosa em 10 pistas fixas (sementes 1000–1009) com o limite normal de 1000 frames do jogo.
  Um estado nunca visto no treino usa "acelerar".

### Resultados

| Modelo | Método | Teste justo (semente escolhida) | Média de 6 sementes |
|---|---|---|---|
| 2 linhas | MC toda visita | 628,5 | 440 ± 103 |
| **2 linhas + velocidade (agente apresentado)** | MC toda visita | **685,6** | 563 ± 73 |
| 2 linhas + velocidade | MC primeira visita | 602,5 | 487 ± 75 |
| 2 linhas + velocidade | Q-learning | 383,7 | 314 ± 80 |
| 3 linhas | MC toda visita | 547,2 | 291 ± 209 |
| 3 linhas + velocidade | MC toda visita | 743,2 | 574 ± 111 |

Cada modelo é a melhor de 6 sementes de treino, por isso a média das 6 sementes é a comparação justa. Em 60 pistas
nunca usadas no treino nem no teste, o agente apresentado completa a volta em 43% delas e passa por pelo menos 95% da
pista em 67%. Detalhes em [docs/RESULTS_models.md](docs/RESULTS_models.md).

### O site

O site reproduz corridas pré-simuladas e mostra, a cada decisão, o que o agente vê: a imagem 96×96, as linhas que ele
lê, o estado, os valores Q e a ação escolhida, além da tabela Q inteira. Dá para trocar entre os seis modelos ou
colocá-los para correr juntos na mesma pista. Está em português e em inglês.

### Como rodar

**Notebook.** Abra `notebooks/treinamento_carracing.ipynb` no Jupyter ou no Google Colab. Precisa de
`gymnasium[box2d]==1.4.0` (no Windows use WSL2 ou Colab, porque o Box2D não tem wheel para Windows). O treino do
agente apresentado leva alguns minutos e reproduz a nota registrada no teste justo.

**Scripts.**
```bash
cd python
python train_agents.py            # treina de novo todos os modelos em results/
python export_agents.py           # grava no formato do site
python generate_runs.py --agent ../site/agents/mc_2rows_speed.json --seeds 1000-1009 5000-5059 --out ../site/runs/mc_2rows_speed --jobs 4
```
O `generate_runs.py` confere que cada pista do teste reproduz a nota registrada antes de gravar qualquer coisa.

**Site localmente.**
```bash
cd site && python -m http.server 8000     # e abra http://localhost:8000
```
