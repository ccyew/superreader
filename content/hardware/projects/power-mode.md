# Find a power mode for an edge camera with few measurements
no: 11
field: Edge design
area: edge
level: Intermediate
minutes: 55
needs: Python 3, NumPy and scikit-learn
intro: An edge computer offers thousands of combinations of clock speeds and cores. Find one that keeps 30 pictures a second within the heat that a sealed box can lose, and measure only a few of them.
ai: A Gaussian process predicts time and power for modes that you have not measured, and says how unsure it is.
check: You set the limits, and you measure the winner again for long enough to reach its final temperature.
## Make a device to measure
Our module is invented, so we know the best answer. Its picture time has a part for the processor, a part for the graphics unit and a part for memory. The two in the middle overlap, so the slower one counts. Power grows faster than the clock, because higher clocks need more voltage. Each measurement has 2% of error.
```python
import numpy as np
CPU, GPU, MEM, CORES = np.linspace(0.5, 2.2, 12), np.linspace(0.3, 1.3, 11), np.array([0.7, 2.1, 3.2]), np.array([2, 4, 6, 8])
modes = np.array([(c, g, m, n) for c in CPU for g in GPU for m in MEM for n in CORES])
def device(x):
    c, g, m, n = x.T
    time = 9 / (c * n ** 0.5) + np.maximum(16 / g, 34 / m)                                     # ms for a picture
    power = 3.5 + 0.25 * n * c ** 2.4 + 9.0 * g ** 2.2 * np.minimum(1, (16 / g) / (34 / m)) + 1.1 * m          # watts
    return time, power
time, power = device(modes)
print(f"{len(modes)} modes, {time.min():.1f} to {time.max():.1f} ms, {power.min():.1f} to {power.max():.1f} W")
```
```out
1584 modes, 13.8 to 66.1 ms, 5.0 to 36.3 W
```
## Set the limits
Thirty pictures a second leave 33.3 ms for each. Keep 10% of that as a reserve, so 30 ms. The sealed box can lose 15 W, and we want the lowest energy for a picture.
```python
energy = time * power / 1000                                          # joules for a picture
fits = (time <= 30) & (power <= 15); best = energy[fits].min()
print(f"{fits.sum()} modes fit ({fits.mean():.0%}). Best {best:.3f} J")
top = np.argmin(time); print(f"fastest mode: {time[top]:.1f} ms, {power[top]:.1f} W, {energy[top]:.3f} J, too hot for the box")
```
```out
187 modes fit (12%). Best 0.295 J
fastest mode: 13.8 ms, 36.3 W, 0.500 J, too hot for the box
```
## Learn from 20 measurements
Measure 10 random modes. Then choose 10 more: among those that the model expects to fit, take the one with the lowest hopeful energy. The rival measures 20 random modes and keeps the best that fits.
```python
import warnings; warnings.filterwarnings("ignore")
from sklearn.gaussian_process import GaussianProcessRegressor
from sklearn.gaussian_process.kernels import RBF, WhiteKernel
X = (modes - modes.min(0)) / (modes.max(0) - modes.min(0))
def measure(i, rng): return time[i] * rng.normal(1, 0.02), power[i] * rng.normal(1, 0.02)
def fit(ids, y): return GaussianProcessRegressor(RBF([1.0] * 4, (0.1, 30)) + WhiteKernel(1e-3, (1e-5, 1e-1)), normalize_y=True, random_state=0).fit(X[ids], np.log(y))

def pick(ids, y):
    ok = [k for k in range(len(ids)) if y[k][0] <= 30 and y[k][1] <= 15]
    return ids[min(ok, key=lambda k: y[k][0] * y[k][1])] if ok else None
def model(seed, start=10, budget=20):
    rng = np.random.default_rng(seed); ids = list(rng.choice(len(modes), start, replace=False)); y = [measure(i, rng) for i in ids]
    while len(ids) < budget:
        a = np.array(y); (lt, st), (lp, sp) = [fit(ids, a[:, k]).predict(X, return_std=True) for k in (0, 1)]
        score = lt + lp - 0.5 * (st + sp) + 9 * np.clip(lt - np.log(30), 0, None) + 9 * np.clip(lp - np.log(15), 0, None); score[ids] = 99
        i = int(score.argmin()); ids.append(i); y.append(measure(i, rng))
    return pick(ids, y)
def chance(seed, budget=20):
    rng = np.random.default_rng(seed); ids = list(rng.choice(len(modes), budget, replace=False)); return pick(ids, [measure(i, rng) for i in ids])

def line(name, picks): print(f"{name:7}", " ".join("none " if i is None else f"{energy[i]:.3f}" + ("" if fits[i] else "!") for i in picks))
A, B = [model(s) for s in range(10)], [chance(s) for s in range(10)]
line("model", A); line("random", B); print(f"best    {best:.3f} J   (! means the true values break a limit)")
```
```out
model   0.315 0.295 0.307 0.302 0.317 0.335 0.295 0.296 0.301 0.301
random  0.335 none  0.296 none  0.303 0.298 0.342 0.306 0.336! 0.298
best    0.295 J   (! means the true values break a limit)
```
## Try the engineer's way
You know something about the device. The slowest part sets the pace, so match the graphics unit to the memory. Then lower the processor's clock until the time just fits. That takes a few measurements for each memory speed.
```python
def engineer(seed):
    rng = np.random.default_rng(seed); ids, y = [], []
    for m in MEM[::-1]:
        for g in sorted(GPU, key=lambda g: abs(16 / g - 34 / m))[:2]:                       # the two clocks closest to balance
            for n in (4, 8):
                for c in (CPU[4], CPU[8]):
                    if len(ids) == 20: break
                    i = int(np.flatnonzero((modes == (c, g, m, n)).all(1))[0]); ids.append(i); y.append(measure(i, rng))
    return pick(ids, y)
C = [engineer(s) for s in range(10)]; line("by hand", C)
```
```out
by hand 0.311 0.311 0.311 0.311 0.311 0.311 0.311 0.311 0.311 0.311
```
By hand comes close to the best, because the rule fits this device. The model finds a little more on average and needs no knowledge of the device. In these ten runs only random choice failed. Over 40 runs, every method sometimes picked a mode just over a limit, because each measurement has 2% of error. So measure the winner again.
## Run the winner until it is warm
A hot chip leaks more current. In our box, every watt adds 3 degrees, and every degree above 25 adds 0.4% to the power. Follow that circle until it settles.
```python
def warm(i, air):
    p = power[i]
    for _ in range(200): t = air + 3.0 * p; p = power[i] * (1 + 0.004 * (t - 25))
    return p, t
for air in (25, 45):
    hot = [warm(i, air)[0] for i in A if i is not None]; print(f"air {air} C, ten picks warm:", *[f"{p:.1f}" + ("!" if p > 15 else "") for p in hot], "W")
print("the same picks, cold:    ", *[f"{power[i]:.1f}" for i in A if i is not None], "W")
```
```out
air 25 C, ten picks warm: 16.6! 12.2 13.7 12.1 13.5 16.4! 12.2 12.4 11.7 12.4 W
air 45 C, ten picks warm: 17.9! 13.2 14.8 13.1 14.6 17.7! 13.2 13.4 12.7 13.4 W
the same picks, cold:     13.8 10.6 11.7 10.6 11.6 13.7 10.6 10.8 10.3 10.8 W
```
```out
cold limit 11.9 W: 42 modes fit
best: CPU 0.65 GHz, GPU 0.7 GHz, memory 2.1 GHz, 8 cores: 27.7 ms, warm 13.2 W, chip 85 C
```
The best mode is the same as before, because it had room to spare. The cold limit only removes the risky ones. Here we looked at every mode, which only an invented device allows. On a real one, run the search again with the cold limit, and finish with an hour in the sealed box.
next: Run `model` again with the cold limit in place of 15 W, and count how often it finds a mode that fits. Then measure a real module with a power meter on its input, and put its numbers in place of `device`.
src: Pagoda: time and energy of edge computers in many power modes, 2025 | https://arxiv.org/abs/2509.20189
src: Energy of vision models on two edge computers, 2026 | https://arxiv.org/abs/2610.20136
