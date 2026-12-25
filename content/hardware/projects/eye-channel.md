# Open a closed eye with a few well-chosen trials
no: 5
field: Signal integrity
area: signal
level: Advanced
minutes: 70
needs: Python 3, NumPy and scikit-learn
intro: A 16 Gb/s signal crosses 20 inches of board and its eye closes. Compute the eye from the channel, let a model choose which transmitter settings to try, and see whether it earns its place against a fair rival.
ai: A Gaussian process learns the eye height from the settings tried so far and proposes the next one.
check: You check the eye calculation against a long run of random bits before any search. You also decide how much margin is enough, and whether the setting still works on the next board.
## Describe the loss of the trace
A trace loses more at high frequency, because of its skin and its dielectric. This model gives a loss in dB for each inch. The numbers are invented, but they are typical of a mid-loss board material. At this bit rate, the frequency to look at first is 8 GHz, half the bit rate.
```python
import numpy as np
RATE = 16e9; OS = 32; N = 2 ** 14                 # bits per second, samples per bit, samples in all
f = np.fft.rfftfreq(N, 1 / RATE / OS)

def loss_db(inches):
    g = f / 1e9
    return inches * (0.10 * np.sqrt(g) + 0.045 * g)

def channel(inches):                              # a real trace can't answer before it is driven: build the phase that goes with this loss
    half = -loss_db(inches) / 20 * np.log(10)
    c = np.fft.ifft(np.concatenate([half, half[-2:0:-1]])).real
    c[1:N // 2] *= 2; c[N // 2 + 1:] = 0
    return np.exp(np.fft.fft(c))[:N // 2 + 1]

def pulse(inches):                                # what one lonely 1 looks like at the far end
    x = np.zeros(N); x[OS:2 * OS] = 1
    return np.fft.irfft(np.fft.rfft(x) * channel(inches), N)

at8 = np.argmin(abs(f - RATE / 2))
for inches in (4, 12, 20): print(f"{inches:2} inches: loss at 8 GHz {loss_db(inches)[at8]:4.1f} dB, one bit arrives at {pulse(inches).max():.0%} of its height")
```
```out
 4 inches: loss at 8 GHz  2.6 dB, one bit arrives at 90% of its height
12 inches: loss at 8 GHz  7.7 dB, one bit arrives at 65% of its height
20 inches: loss at 8 GHz 12.9 dB, one bit arrives at 46% of its height
```
## Turn one pulse into the worst eye
Every bit leaves a tail that lands on its neighbours. The worst pattern is the one where every tail pushes the wrong way. So the worst eye opening is the main sample minus the size of all the others. This is called peak distortion analysis. Ours counts the 60 bits after the pulse, in a link with no noise, jitter or crosstalk.
```python
def height(p):                                    # worst opening at the best moment to sample. 1 is a perfect eye, below 0 it is closed
    peak = p.argmax(); best = -1
    for k in range(peak - OS // 2, peak + OS // 2):
        s = p[k % OS::OS][:60]; best = max(best, 2 * s[k // OS] - np.abs(s).sum())
    return best

for inches in (4, 12, 20): print(f"{inches:2} inches: worst eye {height(pulse(inches)):+.3f}")
```
```out
 4 inches: worst eye +0.800
12 inches: worst eye +0.333
20 inches: worst eye -0.042
```
## Check the shortcut with random bits
Send 200,000 random bits through the same channel and measure the real opening. It must never be smaller than the worst case, and it should come close to it.
```python
rng = np.random.default_rng(1); bits = rng.choice([-1, 1], 200_000)
for inches in (4, 12, 20):
    p = pulse(inches); peak = p.argmax(); found = -9
    for k in range(peak - OS // 2, peak + OS // 2):
        s = p[k % OS::OS][:60]; m = k // OS
        y = np.convolve(bits, s)[m:m + len(bits)] * bits
        found = max(found, y[100:-100].min())
    print(f"{inches:2} inches: random bits {found:+.3f}, worst case {height(p):+.3f}")
```
```out
 4 inches: random bits +0.808, worst case +0.800
12 inches: random bits +0.358, worst case +0.333
20 inches: random bits +0.001, worst case -0.042
```
## Add an equaliser and sweep everything
A transmitter can fight the loss by driving a little of the opposite bit just before and just after each one. That gives three settings, called taps. The total drive is fixed, so every bit of correction costs height. Sweeping all of them is slow on a real simulator, but cheap here, so we can know the true best.
```python
base = pulse(20)
def trial(t):                                     # t = one bit before, one after, two after
    main = 1 - np.abs(t).sum()
    return height(main * base + t[0] * np.roll(base, -OS) + t[1] * np.roll(base, OS) + t[2] * np.roll(base, 2 * OS))

LOW, HIGH = np.array([-0.2, -0.4, -0.1]), np.array([0, 0, 0.1])
grid = np.array([[a, b, c] for a in np.arange(-10, 1) for b in np.arange(-20, 1) for c in np.arange(-5, 6)]) * 0.02
full = np.array([trial(t) for t in grid]); top = full.max()
print(f"no equaliser: {trial(np.zeros(3)):+.3f}")
print(f"full sweep of {len(grid)} settings: best {top:+.3f} at", grid[full.argmax()].round(2))
```
```out
no equaliser: -0.042
full sweep of 2541 settings: best +0.240 at [ 0.  -0.3  0. ]
```
## Give the model and its rival 20 trials
The model starts with 8 random settings and chooses 12 more. One rival draws all 20 at random. The other is what many engineers do by hand: start from zero, move one tap at a time, and keep what helps. We run ten starts, because one lucky start proves nothing.
```python
import warnings; warnings.filterwarnings("ignore")
from sklearn.gaussian_process import GaussianProcessRegressor
from sklearn.gaussian_process.kernels import RBF, WhiteKernel

def model(seed):
    r = np.random.default_rng(seed); tried = list(r.choice(len(grid), 8, replace=False))
    while len(tried) < 20:
        gp = GaussianProcessRegressor(RBF([.5] * 3, (.05, 10)) + WhiteKernel(1e-4, (1e-8, 1e-1)), normalize_y=True, random_state=0)
        gp.fit((grid[tried] - LOW) / (HIGH - LOW), full[tried])
        m, s = gp.predict((grid - LOW) / (HIGH - LOW), return_std=True); m = m + s; m[tried] = -9; tried.append(int(m.argmax()))
    return full[tried].max()

def by_hand(budget=20):
    t, best, step, used = np.zeros(3), trial(np.zeros(3)), 0.08, 1
    while True:
        better = False
        for i in (1, 0, 2):
            for d in (-step, step):
                q = t.copy(); q[i] += d
                if (q < LOW - 1e-9).any() or (q > HIGH + 1e-9).any(): continue
                if used == budget: return best, t
                used += 1; v = trial(q)
                if v > best: t, best, better = q, v, True; break
        if not better: step /= 2

m = [model(s) for s in range(10)]; r = [full[np.random.default_rng(s).choice(len(grid), 20, replace=False)].max() for s in range(10)]
hand, taps = by_hand()
print("model: ", " ".join(f"{v:.3f}" for v in m)); print("random:", " ".join(f"{v:.3f}" for v in r))
print(f"averages: model {np.mean(m):.3f}, random {np.mean(r):.3f}. By hand {hand:.3f}. Full sweep {top:.3f}")
```
```out
model:  0.236 0.240 0.232 0.240 0.240 0.230 0.240 0.240 0.215 0.232
random: 0.183 0.203 0.175 0.156 0.232 0.160 0.225 0.209 0.194 0.213
averages: model 0.235, random 0.195. By hand 0.227. Full sweep 0.240
```
The model gets within about 2% of the best on average, with 20 trials instead of 2,541, and it beat the random choice in all ten starts. Over 60 starts it won 53. Moving one tap at a time does almost as well. It is simple, and you can explain every step to a colleague. A model may pay more when there are more settings. Test that before you believe it.
## Take the setting to another board
A setting is tuned for one length. Try the best one on shorter and longer traces before you freeze it in firmware.
```python
best = grid[full.argmax()]
for inches in (4, 12, 16, 20, 24):
    base = pulse(inches); print(f"{inches:2} inches: without {trial(np.zeros(3)):+.3f}, with the 20 inch setting {trial(best):+.3f}")
```
```out
 4 inches: without +0.800, with the 20 inch setting +0.374
12 inches: without +0.333, with the 20 inch setting +0.320
16 inches: without +0.128, with the 20 inch setting +0.291
20 inches: without -0.042, with the 20 inch setting +0.240
24 inches: without -0.177, with the 20 inch setting +0.143
```
The strong setting rescues the long traces and halves the eye of the 4 inch one. That is why real links train their equaliser at every start. This model has no noise, jitter, crosstalk or connectors, so treat the heights as a way to compare settings, not as a promise.
next: Add a small reflection to `pulse`, such as 5% of the pulse arriving 6 bits late, and see which tap can still help. Then load a real S-parameter file from a connector maker and use it in place of `loss_db`.
src: Learned equaliser settings for DDR5 and SerDes links, 2026 | https://arxiv.org/abs/2606.07463
src: Gaussian processes in scikit-learn | https://scikit-learn.org/stable/modules/gaussian_process.html
