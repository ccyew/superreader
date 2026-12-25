# Find how long a processor may boost before it gets too hot
no: 8
field: Thermal
area: physics
level: Intermediate
minutes: 55
needs: Python 3, NumPy, SciPy and scikit-learn
intro: A PC processor may draw far more than its rated power for a short time. Learn the cooler's behaviour from one heating curve, predict how long the burst can last, and see why a flexible model fails where a small physical one works.
ai: Two learned models compete, a forest of decision trees and a small physical model whose numbers are fitted to the data.
check: You hold back a test that the models never saw, at a power they never saw. You also decide the margin, because the sensor is not at the hottest spot.
## Make a cooler to measure
We use an invented desktop cooler, so that we know the truth. Heat passes from the chip to its lid, from the lid to the heat sink, and from there to the air. Each has a heat capacity. The sensor adds noise of 0.5 degrees and reports whole degrees, as many do.
```python
import numpy as np
from scipy.optimize import least_squares
R, C = np.array([0.10, 0.12, 0.22]), np.array([12.0, 90.0, 600.0])        # K/W and J/K, chip to lid, lid to sink, sink to air
AIR = 30.0

def true_run(power, dt=0.05):                                             # power: watts for each second
    t = np.full(3, AIR); out = []
    for p in power:
        for _ in range(int(1 / dt)):
            flow = np.array([(t[0] - t[1]) / R[0], (t[1] - t[2]) / R[1], (t[2] - AIR) / R[2]])
            t = t + dt * np.array([p - flow[0], flow[0] - flow[1], flow[1] - flow[2]]) / C
        out.append(t[0])
    return np.array(out)

rng = np.random.default_rng(0)
measure = lambda power: np.round(true_run(power) + rng.normal(0, 0.5, len(power)))
steady = true_run(np.full(3000, 65.0))[-1]
print(f"65 W for a long time: {steady:.1f} C, by hand {AIR + 65 * R.sum():.1f} C")
```
```out
65 W for a long time: 58.6 C, by hand 58.6 C
```
## Take one heating curve
Run 65 W for ten minutes, then idle at 10 W for five. That is all the training data we allow.
```python
train = np.r_[np.full(600, 65.0), np.full(300, 10.0)]; seen = measure(train)
print("after 1, 10, 60 and 600 seconds:", *seen[[0, 9, 59, 599]], "C")
```
```out
after 1, 10, 60 and 600 seconds: 34.0 40.0 47.0 58.0 C
```
## Fit a small physical model
A sum of a few exponential terms describes any cooler of this kind, as long as the airflow stays the same. Each term has a size and a time. Fit one, two and three terms, and look at the error that is left.
```python
def response(params, power):
    size, tau = np.exp(params.reshape(2, -1)); out = np.zeros(len(power))
    for r, s in zip(size, tau):
        k, x = np.exp(-1 / s), 0.0
        for i, p in enumerate(power): x = x * k + r * p * (1 - k); out[i] += x
    return AIR + out

fits = {}
for n in (1, 2, 3):
    start = np.log(np.r_[np.full(n, 0.4 / n), np.geomspace(3, 200, n) if n > 1 else [60]])
    fits[n] = least_squares(lambda q: response(q, train) - seen, start).x
    miss = response(fits[n], train) - seen
    size, tau = np.exp(fits[n].reshape(2, -1)); print(f"{n} terms: typical miss {np.sqrt((miss ** 2).mean()):.2f} K, times {np.sort(tau).round(1)} s, total {size.sum():.3f} K/W (true {R.sum():.2f})")
```
```out
1 terms: typical miss 2.11 K, times [77.5] s, total 0.419 K/W (true 0.44)
2 terms: typical miss 0.59 K, times [  5.2 152.7] s, total 0.439 K/W (true 0.44)
3 terms: typical miss 0.56 K, times [  0.6  10.  157.9] s, total 0.440 K/W (true 0.44)
```
## Give a flexible model the same data
A random forest knows nothing about heat. It gets the power now and the average power over the last 5, 30, 120 and 600 seconds.
```python
from sklearn.ensemble import RandomForestRegressor
def features(power):
    c = np.r_[0, np.cumsum(power)]; i = np.arange(1, len(power) + 1)
    return np.c_[power, np.stack([(c[i] - c[np.maximum(i - k, 0)]) / k for k in (5, 30, 120, 600)], 1)]
forest = RandomForestRegressor(300, random_state=0, n_jobs=1).fit(features(train), seen)
miss = forest.predict(features(train)) - seen; print(f"forest, on the data it learned from: typical miss {np.sqrt((miss ** 2).mean()):.2f} K")
```
```out
forest, on the data it learned from: typical miss 0.25 K
```
The forest looks better. Don't believe it yet.
## Ask about a burst that neither has seen
The new load idles at 20 W, bursts to 180 W for a minute, and then holds 65 W.
```python
burst = np.r_[np.full(300, 20.0), np.full(60, 180.0), np.full(240, 65.0)]; truth = true_run(burst)
for name, guess in [("1 term", response(fits[1], burst)), ("2 terms", response(fits[2], burst)), ("3 terms", response(fits[3], burst)), ("forest", forest.predict(features(burst)))]:
    print(f"{name:8} peak {guess.max():5.1f} C, largest miss {np.abs(guess - truth).max():5.1f} K")
print(f"truth    peak {truth.max():5.1f} C")
```
```out
1 term   peak  74.4 C, largest miss  16.9 K
2 terms  peak  79.9 C, largest miss   4.3 K
3 terms  peak  80.4 C, largest miss   1.7 K
forest   peak  58.7 C, largest miss  25.5 K
truth    peak  80.3 C
```
## Turn it into a limit
How long may 180 W last from idle before the chip reaches 95 C? Compare with the sum from the datasheet, which uses only the total resistance and has no time in it.
```python
def seconds(run, limit=95.0):
    t = run(np.r_[np.full(300, 20.0), np.full(400, 180.0)])[300:]; hot = np.flatnonzero(t > limit)
    return f"{hot[0]} s" if len(hot) else "never"
print("truth:", seconds(true_run))
for n in fits: print(f"{n} terms:", seconds(lambda p: response(fits[n], p)))
print("with 5 K of margin, 3 terms:", seconds(lambda p: response(fits[3], p), 90.0))
print("forest:", seconds(lambda p: forest.predict(features(p))))
print(f"total resistance only: {int((95 - AIR) / R.sum())} W is safe for ever, and nothing about 180 W")
```
```out
truth: 170 s
1 terms: 145 s
2 terms: 171 s
3 terms: 171 s
with 5 K of margin, 3 terms: 124 s
forest: never
total resistance only: 147 W is safe for ever, and nothing about 180 W
```
The forest never reaches 95 C, because a forest can't answer above the highest temperature that it has seen. It had the smallest miss on its own data, and here it would let the chip run into its limit, where a real processor slows itself down or shuts off. The fitted cooler needs only three pairs of numbers, and they mean something. One term is too few: it would stop the burst 25 seconds early.
next: Block the airflow by raising the last resistance from 0.22 to 0.35 K/W, and see how the safe time changes. Then record a real curve from your own PC's temperature sensor and fit it. Fix the fan at one speed first, or the cooler changes while you measure, and leave the power limit at the maker's setting.
src: Least squares fitting in SciPy | https://docs.scipy.org/doc/scipy/reference/generated/scipy.optimize.least_squares.html
src: OpenTherm: learned thermal models on designs they have not seen, 2026 | https://arxiv.org/abs/2608.23977
