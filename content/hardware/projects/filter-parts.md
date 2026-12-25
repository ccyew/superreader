# Let a search pick real parts for a filter
no: 2
field: Circuits and parts
area: size
level: Intermediate
minutes: 60
needs: Python 3, NumPy, scikit-learn and ngspice (`sudo apt install ngspice` on Ubuntu)
intro: Choose resistors and capacitors you can buy for a low-pass filter. A small learning model decides which circuit to simulate next, and SPICE has the last word.
ai: A Gaussian process predicts which untested circuit is likely to be better, so you simulate a few dozen instead of thousands.
check: You choose what "better" means, and you test the winner with real tolerances. The model knows nothing about your board.
## Put the circuit in SPICE
This is a Sallen-Key low-pass filter with a gain of one: two resistors, two capacitors and an amplifier. Our amplifier is a simple model with a gain-bandwidth of 1 MHz, so it is not perfect either. We want 1 kHz at the minus 3 dB point and a flat passband.
```python
import subprocess, numpy as np
from pathlib import Path

def netlist(r1, r2, c1, c2):
    return f"""sallen-key low-pass
V1 in 0 AC 1
R1 in a {r1}
R2 a b {r2}
C1 a out {c1}
C2 b 0 {c2}
Gm 0 x b out 1m
Rx x 0 100meg
Cx x 0 159.155p
Eo o 0 x 0 1
Ro o out 50
.control
set wr_singlescale
set wr_vecnames
ac dec 60 10 100k
wrdata ac.txt vdb(out)
quit
.endc
.end
"""

def response(parts):
    Path("f.cir").write_text(netlist(*parts))
    subprocess.run(["ngspice", "-b", "f.cir"], capture_output=True)
    return np.loadtxt("ac.txt", skiprows=1).T              # frequency, decibels

f, db = response((10e3, 10e3, 22e-9, 10e-9))
print("points:", len(f), " gain at 10 Hz:", round(db[0], 2), "dB  at 1 kHz:", round(np.interp(3, np.log10(f), db), 2), "dB")
```
```out
points: 241  gain at 10 Hz: -0.0 dB  at 1 kHz: -2.03 dB
```
## Say what better means
One number must hold everything you care about. Here it is the root-mean-square distance in decibels from the ideal curve, up to 4 kHz, where the curve matters most to us. The ideal is the second-order Butterworth, the flattest curve of its kind.
```python
def error(parts):
    f, db = response(parts)
    ideal = -10 * np.log10(1 + (f / 1000) ** 4)
    use = f <= 4000
    return np.sqrt(np.mean((db - ideal)[use] ** 2))

print("first guess:", round(error((10e3, 10e3, 22e-9, 10e-9)), 3), "dB")
```
```out
first guess: 0.651 dB
```
## List only parts that exist
Formulas give values such as 11.254 kilohms. Shops sell the E24 series for resistors and, for good capacitors, often just E6. So we search the real list.
```python
E24 = [1.0, 1.1, 1.2, 1.3, 1.5, 1.6, 1.8, 2.0, 2.2, 2.4, 2.7, 3.0, 3.3, 3.6, 3.9, 4.3, 4.7, 5.1, 5.6, 6.2, 6.8, 7.5, 8.2, 9.1]
E6 = [1.0, 1.5, 2.2, 3.3, 4.7, 6.8]
R = [round(v * 10 ** k) for k in (3, 4) for v in E24]       # 1 k to 91 k
C = [v * 10 ** k for k in (-9, -8) for v in E6]             # 1 nF to 68 nF
every = np.array([(a, b, c, d) for a in R for b in R for c in C for d in C])
print("possible circuits:", len(every))
```
```out
possible circuits: 331776
```
## Let the model choose what to try
Begin with 12 random circuits. The Gaussian process then predicts the error of every other circuit, with a measure of its doubt. We simulate the one with the greatest expected improvement, and repeat. The model works on logarithms, because parts go in ratios.
```python
import warnings; warnings.filterwarnings("ignore")
from scipy.stats import norm
from sklearn.gaussian_process import GaussianProcessRegressor
from sklearn.gaussian_process.kernels import Matern, WhiteKernel

X = np.log10(every); X = (X - X.mean(0)) / X.std(0)

def search(seed, budget=60, start=12):
    rng = np.random.default_rng(seed)
    tried = list(rng.choice(len(every), start, replace=False))
    y = [np.log(error(every[i])) for i in tried]
    while len(tried) < budget:
        gp = GaussianProcessRegressor(Matern(length_scale=[1.0] * 4, nu=2.5) + WhiteKernel(1e-4, (1e-8, 1e-1)), normalize_y=True, random_state=0).fit(X[tried], y)
        pool = rng.choice(len(every), 6000, replace=False)
        mean, sd = gp.predict(X[pool], return_std=True)
        z = (min(y) - mean) / sd
        gain = sd * (z * norm.cdf(z) + norm.pdf(z)); gain[np.isin(pool, tried)] = -1
        i = pool[gain.argmax()]; tried.append(i); y.append(np.log(error(every[i])))
    return every[tried[int(np.argmin(y))]], np.exp(min(y))

def blind(seed, budget=60):
    rng = np.random.default_rng(seed)
    return min(error(every[i]) for i in rng.choice(len(every), budget, replace=False))

runs, luck = [search(s) for s in range(10)], [blind(s) for s in range(10)]
print("60 simulations each, ten different starts, in dB")
for name, e in [("model chooses", [e for _, e in runs]), ("random picks", luck)]:
    print(f"{name:14}", " ".join(f"{v:.2f}" for v in e), f"  middle {np.median(e):.2f}")
```
```out
60 simulations each, ten different starts, in dB
model chooses  0.09 0.22 0.71 0.02 0.09 0.75 1.00 0.50 0.98 0.47   middle 0.49
random picks   1.22 1.34 1.31 0.90 1.99 1.67 1.64 0.21 1.10 0.89   middle 1.26
```
## Compare with the textbook
Never praise a search before you beat the simple way. For this filter there is a formula. Choose the capacitors, solve for the resistors, then round to E24.
```python
def textbook(c1, c2):
    w, q = 2 * np.pi * 1000, 1 / np.sqrt(2)
    s, p = 1 / (q * w * c2), 1 / (w * w * c1 * c2)           # sum and product of the resistors
    if s * s < 4 * p: return None
    d = np.sqrt(s * s - 4 * p); return (s + d) / 2, (s - d) / 2

near = lambda r: min(R, key=lambda v: abs(np.log(v / r)))
table = []
for c1 in C:
    for c2 in C:
        r = textbook(c1, c2)
        if r and all(1e3 <= v <= 91e3 for v in r):
            parts = (near(r[0]), near(r[1]), c1, c2); table.append((error(parts), parts))
show = lambda p: f"R1 {p[0]/1e3:g}k  R2 {p[1]/1e3:g}k  C1 {p[2]*1e9:.3g}n  C2 {p[3]*1e9:.3g}n"
best = min(runs, key=lambda r: r[1])
print(f"formula, {len(table)} simulations: {min(table)[0]:.3f} dB  ", show(min(table)[1]))
print(f"model, {60 * len(runs)} simulations:   {best[1]:.3f} dB  ", show(best[0]))
```
```out
formula, 31 simulations: 0.016 dB   R1 30k  R2 18k  C1 10n  C2 4.7n
model, 600 simulations:   0.016 dB   R1 30k  R2 18k  C1 10n  C2 4.7n
```
The formula wins clearly. The model beats random picks, but most of its starts end far from the best circuit, and only one lucky start found it. When we tried 40 other starts, none did as well as the formula. Someone solved this circuit long ago, and a solved problem needs no search. Keep the search for circuits that no book covers, such as one with an awkward load, and always run it from many starts.
## Test the winner like a factory
Resistors come within 1% and these capacitors within 5%. Build 100 virtual boards of the eight best formula designs, and judge each by its bad end, not by its perfect copy.
```python
def factory(parts, n=100, seed=0):
    rng = np.random.default_rng(seed)
    spread = rng.uniform(-1, 1, (n, 4)) * [0.01, 0.01, 0.05, 0.05]
    return np.quantile([error(np.array(parts) * (1 + s)) for s in spread], 0.95)

for e, parts in sorted(table)[:8]:
    print(f"{show(parts):40} perfect parts {e:.3f} dB   19 of 20 boards within {factory(parts):.3f} dB")
```
```out
R1 30k  R2 18k  C1 10n  C2 4.7n          perfect parts 0.016 dB   19 of 20 boards within 0.321 dB
R1 12k  R2 3k  C1 47n  C2 15n            perfect parts 0.016 dB   19 of 20 boards within 0.314 dB
R1 27k  R2 6.2k  C1 22n  C2 6.8n         perfect parts 0.022 dB   19 of 20 boards within 0.306 dB
R1 10k  R2 5.1k  C1 33n  C2 15n          perfect parts 0.022 dB   19 of 20 boards within 0.317 dB
R1 39k  R2 9.1k  C1 15n  C2 4.7n         perfect parts 0.025 dB   19 of 20 boards within 0.307 dB
R1 62k  R2 5.6k  C1 22n  C2 3.3n         perfect parts 0.030 dB   19 of 20 boards within 0.307 dB
R1 18k  R2 4.3k  C1 33n  C2 10n          perfect parts 0.041 dB   19 of 20 boards within 0.312 dB
R1 20k  R2 2.7k  C1 47n  C2 10n          perfect parts 0.043 dB   19 of 20 boards within 0.326 dB
```
Read the two columns. The best design looks nearly three times better than the last one with perfect parts, and no better at all on real boards. The tolerance of the capacitors decides the result, so more searching buys nothing. Better capacitors would.
next: Search for the design with the smallest 95% figure instead of the smallest nominal error. Then replace the amplifier model with the SPICE model of a part you use.
src: ngspice manual | https://ngspice.sourceforge.io/docs.html
src: Gaussian processes in scikit-learn | https://scikit-learn.org/stable/modules/gaussian_process.html
src: Analog Design and Machine Learning: A Review | https://doi.org/10.3390/electronics14173541
