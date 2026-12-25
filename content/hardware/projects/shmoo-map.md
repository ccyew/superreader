# Map where a board passes with fewer tests
no: 10
field: Hardware validation
area: bench
level: Intermediate
minutes: 55
needs: Python 3, NumPy and scikit-learn
intro: A shmoo plot shows at which voltages and speeds a board works. Testing every point takes most of a day. Let a model choose the points, compare it with a plain halving search, and find out what both of them miss.
ai: A classifier learns the border between pass and fail and asks for the test it is least sure about.
check: You decide which corners must be tested whatever the model says. You also keep some tests back to look where nobody expects a fault.
## Make a board to test
We use an invented memory link, so that we know the truth. It fails when the voltage is too low for the speed. It also has a small hole: around 1.02 V and 5.2 GT/s, a resonance makes it fail inside the good region. Near the border, the result of one test is partly luck.
```python
import numpy as np
V = np.round(np.linspace(0.80, 1.10, 31), 3); S = np.round(np.linspace(4.0, 6.4, 25), 2)          # volts, GT/s
grid = np.array([(v, s) for v in V for s in S])
def margin(v, s):                                                          # above 0 it works
    hole = ((v - 1.02) / 0.02) ** 2 + ((s - 5.2) / 0.12) ** 2 < 1
    return np.where(hole, -0.05, (v - 0.80) - 0.085 * (s - 4.0) - 0.012 * (s - 4.0) ** 2)
good = margin(grid[:, 0], grid[:, 1]) > 0
def test(i, rng): return margin(*grid[i]) + rng.normal(0, 0.003) > 0
inside = np.flatnonzero(((grid[:, 0] - 1.02) / 0.02) ** 2 + ((grid[:, 1] - 5.2) / 0.12) ** 2 < 1)
print(f"{len(grid)} points, {good.mean():.0%} pass, {len(inside)} of them in the hole")
```
```out
775 points, 57% pass, 9 of them in the hole
```
## Test every point once
This is the reference. Each point costs a minute on a real bench, plus the time to let the board settle.
```python
def show(state):
    for s in range(len(S) - 1, -1, -2): print(f"{S[s]:.1f} " + "".join(".#"[int(state[v * len(S) + s])] for v in range(len(V))))
rng = np.random.default_rng(0); every = np.array([test(i, rng) for i in range(len(grid))])
show(every); print("GT/s  0.80 V on the left, 1.10 V on the right. # is a pass")
wrong = lambda state: (state != good).sum()
print(f"all {len(grid)} tests: {wrong(every)} points wrong")
```
```out
6.4 ............................###
6.2 .........................######
6.0 ......................#########
5.8 ....................###########
5.6 .................##############
5.4 ...............################
5.2 ............#########...#######
5.0 ..........#####################
4.8 ........#######################
4.6 ......#########################
4.4 ...############################
4.2 ..#############################
4.0 ###############################
GT/s  0.80 V on the left, 1.10 V on the right. # is a pass
all 775 tests: 6 points wrong
```
## Halve the range at each speed
The old way needs no AI. At each speed, test the middle voltage. If it passes, go lower. If it fails, go higher. Five tests find the border among 31 voltages.
```python
def halving(seed):
    rng = np.random.default_rng(seed); state = np.zeros(len(grid), bool); used = 0
    for s in range(len(S)):
        low, high = 0, len(V)
        while low < high:
            mid = (low + high) // 2; used += 1
            if test(mid * len(S) + s, rng): high = mid
            else: low = mid + 1
        state[[v * len(S) + s for v in range(low, len(V))]] = True
    return state, used
r = [halving(s) for s in range(10)]
print("tests:", r[0][1], "| points wrong in ten runs:", *[wrong(x) for x, _ in r])
```
```out
tests: 125 | points wrong in ten runs: 14 13 15 17 14 15 16 13 13 16
```
## Let a model choose the tests
Start with the four corners and eight random points. Then always test the point where the model is closest to fifty-fifty.
```python
import warnings; warnings.filterwarnings("ignore")
from sklearn.svm import SVC
X = (grid - grid.min(0)) / (grid.max(0) - grid.min(0))
corners = [0, len(S) - 1, len(grid) - len(S), len(grid) - 1]

def learn(seed, budget=60):
    rng = np.random.default_rng(seed); tried = corners + list(rng.choice(len(grid), 8, replace=False)); got = [test(i, rng) for i in tried]
    while True:
        m = SVC(C=100, gamma=1.0).fit(X[tried], got); d = np.abs(m.decision_function(X)); d[tried] = 9
        if len(tried) == budget: return m.predict(X), tried
        i = int(d.argmin()); tried.append(i); got.append(test(i, rng))
for b in (30, 60):
    r = [learn(s, b) for s in range(10)]; print(f"{b} tests | points wrong in ten runs:", *[wrong(x) for x, _ in r])
```
```out
30 tests | points wrong in ten runs: 13 30 21 12 22 13 24 20 48 28
60 tests | points wrong in ten runs: 11 12 12 10 12 13 11 11 21 11
```
With half the tests, the model's map is about as good as the one from halving. With 30 tests, it depends on luck.
## Ask who found the hole
Count only the points in the hole. A map that calls them a pass would send the board to customers with a fault inside its normal range.
```python
for name, runs in (("halving", [halving(s)[0] for s in range(10)]), ("model, 60 tests", [learn(s)[0] for s in range(10)])):
    print(f"{name}: hole seen in {sum((~x[inside]).any() for x in runs)} of 10 runs")
```
```out
halving: hole seen in 0 of 10 runs
model, 60 tests: hole seen in 0 of 10 runs
```
Both methods believe that there is one clean border. Neither looks far behind it. The full sweep showed the hole at once, as dots inside the field of passes.
## Spend some tests on doubt
Add a coarse net of tests over the region that should pass, and treat every failure as a finding. How fine must the net be? One try can be lucky, so start each net at every possible place and count how often it hits the hole.
```python
def net(state, dv, ds):
    tests, hits = [], []
    for v0 in range(dv):
        for s0 in range(ds):                                       # every place where the net can start
            pts = [i for v in range(v0, len(V), dv) for s in range(s0, len(S), ds) if state[i := v * len(S) + s]]
            tests.append(len(pts)); hits.append(any(i in inside for i in pts))
    return np.mean(tests), np.mean(hits)
state = learn(0)[0]
for dv, ds in ((6, 6), (4, 4), (3, 3)): n, hit = net(state, dv, ds); print(f"every {dv} voltages and {ds} speeds: about {n:.0f} more tests, hits the hole from {hit:.0%} of the starting places")
```
```out
every 6 voltages and 6 speeds: about 12 more tests, hits the hole from 25% of the starting places
every 4 voltages and 4 speeds: about 28 more tests, hits the hole from 56% of the starting places
every 3 voltages and 3 speeds: about 50 more tests, hits the hole from 100% of the starting places
```
The hole is three points wide and three high. Only a net whose steps are no wider than that is sure to hit it. So decide first how small a hole you must catch, and let that set the number of tests.
next: Move the hole or make it half as large, and see which net still finds it. Then repeat each test near the border three times and see how much the map improves.
src: Support vector machines in scikit-learn | https://scikit-learn.org/stable/modules/svm.html
src: LoopHIL: AI models at a real test bench, 2026 | https://arxiv.org/abs/2610.24231
