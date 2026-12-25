# Place three hot parts with a model that learns from a few simulations
no: 3
field: Thermal
area: physics
level: Advanced
minutes: 75
needs: Python 3, NumPy, SciPy and scikit-learn
intro: Three hot chips share one board. Write a small heat simulator, teach a model to imitate it, and let the model suggest where the chips should go. Then make it prove its answer.
ai: A Gaussian process learns the hottest temperature from the positions and proposes the next layout to simulate.
check: The simulator, not the model, signs off the final layout. The simulator itself must first agree with a case you can solve by hand.
## Write a small heat simulator
The board is a thin plate, 100 mm by 80 mm. Heat spreads sideways through its copper and leaves both faces to the air. On a 2 mm grid, each cell balances the heat it makes, passes on and loses. That gives one sparse system of linear equations.
```python
import numpy as np, scipy.sparse as sp
from scipy.sparse.linalg import factorized

W, H, STEP = 100, 80, 2                       # mm
nx, ny = W // STEP, H // STEP
SPREAD = 0.060                                # W/K, conductivity times thickness: about four solid 35 um copper planes
AIR = 2 * 10.0                                # W/(m2 K), both faces, still air
cell = (STEP / 1000) ** 2                     # m2

def chain(n):
    d = np.full(n, 2.0); d[[0, -1]] = 1       # no heat leaves through the edges
    return sp.diags([d, -np.ones(n - 1), -np.ones(n - 1)], [0, 1, -1])

A = SPREAD * (sp.kron(chain(ny), sp.identity(nx)) + sp.kron(sp.identity(ny), chain(nx))) + AIR * cell * sp.identity(nx * ny)
solve = factorized(A.tocsc())
rise = lambda heat: solve(heat.ravel()).reshape(ny, nx)     # degrees above the air
print("cells:", nx * ny)
```
```out
cells: 2000
```
## Check it against a sum you can do by hand
Spread 5 watts evenly over the whole board and no heat moves sideways. The rise must be power divided by surface and air coefficient. Also check that the heat going out equals the heat going in.
```python
even = rise(np.full((ny, nx), 5 / (nx * ny)))
print(f"simulator {even.max():.2f} K, by hand {5 / (AIR * W * H / 1e6):.2f} K")
spot = np.zeros((ny, nx)); spot[10, 10] = 5
print(f"heat in 5 W, heat out {(rise(spot) * AIR * cell).sum():.3f} W")
```
```out
simulator 31.25 K, by hand 31.25 K
heat in 5 W, heat out 5.000 W
```
Do this before any AI. A model trained on a wrong simulator learns the mistake perfectly.
## Describe a layout with six numbers
Each part has a power and a size. Parts must stay 4 mm from the edge and from one another. A layout that breaks the rule is never offered.
```python
PARTS = [(4.0, 14), (2.5, 10), (1.5, 10)]                    # watts, side in mm

def allowed(p):
    c = p.reshape(3, 2)
    for i, (_, s) in enumerate(PARTS):
        if not (s / 2 + 4 <= c[i, 0] <= W - s / 2 - 4 and s / 2 + 4 <= c[i, 1] <= H - s / 2 - 4): return False
        for j in range(i):
            if np.abs(c[i] - c[j]).max() < (s + PARTS[j][1]) / 2 + 4: return False
    return True

def hottest(p):
    heat = np.zeros((ny, nx)); x = (np.arange(nx) + .5) * STEP; y = (np.arange(ny) + .5) * STEP
    for (watts, s), (cx, cy) in zip(PARTS, p.reshape(3, 2)):
        inside = np.outer(np.clip((s / 2 + 1 - np.abs(y - cy)) / STEP, 0, 1), np.clip((s / 2 + 1 - np.abs(x - cx)) / STEP, 0, 1))
        heat += watts * inside / inside.sum()
    return rise(heat).max()

def draw(rng, n):
    out = []
    while len(out) < n:
        p = rng.uniform([0, 0] * 3, [W, H] * 3)
        if allowed(p): out.append(p)
    return np.array(out)

sample = draw(np.random.default_rng(0), 500); t = np.array([hottest(p) for p in sample])
print(f"500 random layouts: best {t.min():.1f} K, middle {np.median(t):.1f} K, worst {t.max():.1f} K")
```
```out
500 random layouts: best 64.0 K, middle 70.8 K, worst 95.5 K
```
## Teach a model to imitate the simulator
Train on some layouts and test on 200 it has not seen. Always print the error in the unit you care about.
```python
import warnings; warnings.filterwarnings("ignore")
from sklearn.gaussian_process import GaussianProcessRegressor
from sklearn.gaussian_process.kernels import RBF, WhiteKernel

scale = np.array([W, H] * 3)
def fit(P, y):
    k = RBF([0.5] * 6, (0.05, 20)) + WhiteKernel(1e-4, (1e-8, 1e-1))
    return GaussianProcessRegressor(k, normalize_y=True, random_state=0).fit(P / scale, y)

for n in (20, 80, 300):
    miss = np.abs(fit(sample[:n], t[:n]).predict(sample[300:] / scale) - t[300:])
    print(f"{n:3} simulations: average miss {miss.mean():.2f} K, largest miss {miss.max():.2f} K")
```
```out
 20 simulations: average miss 3.46 K, largest miss 11.93 K
 80 simulations: average miss 2.24 K, largest miss 10.66 K
300 simulations: average miss 1.23 K, largest miss 14.52 K
```
## Let it search, with a fair rival
The model proposes, the simulator answers, and the model learns from the answer. Its rival spends the same 60 simulations on small random moves from the best layout so far. That rival is simple, cheap and often good enough.
```python
from scipy.stats import norm

def model_search(seed, budget=60, start=15):
    rng = np.random.default_rng(seed); P = draw(rng, start); y = np.array([hottest(p) for p in P])
    while len(P) < budget:
        best = P[y.argmin()]; near = best + rng.normal(0, 6, (400, 6))
        pool = np.vstack([draw(rng, 600), [p for p in near if allowed(p)] or best[None]])
        m, s = fit(P, y).predict(pool / scale, return_std=True); z = (y.min() - m) / s
        p = pool[(s * (z * norm.cdf(z) + norm.pdf(z))).argmax()]
        P, y = np.vstack([P, p]), np.append(y, hottest(p))
    return y.min(), P[y.argmin()]

def climb(seed, budget=60, start=15):
    rng = np.random.default_rng(seed); P = draw(rng, start); y = [hottest(p) for p in P]; b, top = P[int(np.argmin(y))], min(y)
    for _ in range(budget - start):
        while True:
            q = b + rng.normal(0, 6, 6)
            if allowed(q): break
        v = hottest(q)
        if v < top: b, top = q, v
    return top, b

A1, B1 = [model_search(s) for s in range(8)], [climb(s) for s in range(8)]
print("model, 60 simulations:       ", " ".join(f"{v:.1f}" for v, _ in A1), "K")
print("random moves, 60 simulations:", " ".join(f"{v:.1f}" for v, _ in B1), "K")
print(f"averages: {np.mean([v for v, _ in A1]):.2f} K and {np.mean([v for v, _ in B1]):.2f} K")
```
```out
model, 60 simulations:        62.6 63.2 62.9 62.0 62.5 62.9 62.5 62.6 K
random moves, 60 simulations: 62.4 62.5 63.5 62.4 62.6 63.2 64.4 62.7 K
averages: 62.65 K and 62.96 K
```
On average, both do about as well as the best of 500 random layouts, with an eighth of the simulations. The model's average is about 0.3 K better, which hardly matters on a real board. Here each simulation takes milliseconds, so the simple rival is the better tool. The model earns its place when one simulation takes an hour.
## Look at the answer as an engineer
Print the winning layout and round it to whole millimetres. Then ask whether it makes sense, and what it ignores.
```python
v, p = min(A1, key=lambda r: r[0]); q = np.round(p)
for (watts, s), (x, y) in zip(PARTS, q.reshape(3, 2)): print(f"{watts} W part, {s} mm: centre at x {x:.0f}, y {y:.0f} mm")
print(f"after rounding: {hottest(q):.1f} K, allowed: {allowed(q)}")
```
```out
4.0 W part, 14 mm: centre at x 30, y 36 mm
2.5 W part, 10 mm: centre at x 82, y 55 mm
1.5 W part, 10 mm: centre at x 91, y 14 mm
after rounding: 61.9 K, allowed: True
```
The strongest part gets the widest open space, and the weaker two share the far side. That makes sense. The simulator leaves out the resistance between chip and board, the wake of warm air, the enclosure and every wire between the parts. A real layout must also satisfy the signals. Use this to choose between ideas, then measure a board.
next: Add a part that must stay within 15 mm of the 4 W chip, as a decoupling capacitor would, and search again. Then double the air coefficient, as a fan might, and see whether the best layout moves.
src: Gaussian processes in scikit-learn | https://scikit-learn.org/stable/modules/gaussian_process.html
src: Weak baselines in machine learning for fluid equations | https://arxiv.org/abs/2407.07218
