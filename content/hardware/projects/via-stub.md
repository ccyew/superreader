# Decide which vias to back-drill on a fast link
no: 12
field: Signal integrity
area: signal
level: Intermediate
minutes: 50
needs: Python 3 and NumPy
intro: The unused end of a via acts as a tuning fork and can swallow a fast signal. Check an AI's rule of thumb against a real calculation, then use the calculation to decide which vias are worth the cost of drilling.
ai: Claude supplies the usual quarter-wave rule and a list of the vias to drill.
check: You compare the rule with a calculation that includes the via's own capacitance. You decide how much loss the link can spare.
## Know the fault
A signal goes in at the top layer and leaves on an inner one. The rest of the via hangs below as a stub. A wave runs down the stub, comes back, and arrives upside down when the stub is a quarter of a wave long. At that frequency the signal nearly vanishes. This is the rule that Claude gave:
```python
import numpy as np
LIGHT = 299.792458                                         # mm per nanosecond
rule = lambda stub, er=4.0: LIGHT / (4 * stub * np.sqrt(er))      # GHz
for stub in (0.5, 1.0, 2.0, 2.5): print(f"stub {stub} mm: notch at {rule(stub):5.1f} GHz")
```
```out
stub 0.5 mm: notch at  74.9 GHz
stub 1.0 mm: notch at  37.5 GHz
stub 2.0 mm: notch at  18.7 GHz
stub 2.5 mm: notch at  15.0 GHz
```
## Calculate it with matrices
Each piece of a link can be written as a 2 by 2 matrix, and pieces in a row are multiplied. The stub is an open line that hangs off the side. The result is the loss from one end to the other, in a 50 ohm system for one wire.
```python
f = np.arange(0.1, 60, 0.05); s = 2j * np.pi * f                 # GHz, so capacitance is in nF and time in ns
def line(z, mm, er):                                      # a piece of via with impedance z
    a = s * mm * np.sqrt(er) / LIGHT
    return np.array([[np.cosh(a), z * np.sinh(a)], [np.sinh(a) / z, np.cosh(a)]]).transpose(2, 0, 1)
def side(y): o = np.ones_like(f, complex); return np.array([[o, 0 * o], [y, o]]).transpose(2, 0, 1)

def loss(through, stub, z=40.0, er=4.0, pad=0.0):         # pad: picofarads at the far end of the stub and at the exit layer
    c = s * pad * 1e-3
    a = s * stub * np.sqrt(er) / LIGHT
    yl = c; y = (yl + np.tanh(a) / z) / (1 + yl * z * np.tanh(a)) if stub else yl
    m = line(z, through, er) @ side(y + c)
    return -20 * np.log10(np.abs(2 / (m[:, 0, 0] + m[:, 0, 1] / 50 + m[:, 1, 0] * 50 + m[:, 1, 1])))
def notch(*a, **k):                                       # the first peak of the loss
    d = loss(*a, **k); i = np.flatnonzero((d[1:-1] > d[:-2]) & (d[1:-1] > d[2:]) & (d[1:-1] > 10)); return f[i[0] + 1]
for stub in (1.0, 2.0, 2.5): print(f"stub {stub} mm: rule {rule(stub):.1f} GHz, calculated {notch(0.5, stub):.1f} GHz")
```
```out
stub 1.0 mm: rule 37.5 GHz, calculated 37.5 GHz
stub 2.0 mm: rule 18.7 GHz, calculated 18.8 GHz
stub 2.5 mm: rule 15.0 GHz, calculated 15.0 GHz
```
With no pads, the rule and the calculation agree. So the calculation can be trusted with the next question.
## Add what the rule leaves out
A real via has pads, and it passes through holes in every plane. Both add capacitance, which slows the wave. Designers often express this as a higher effective material constant. Here we add 0.05 pF at each of two pads and raise the constant from 4 to 6. The 40 ohms are the via's impedance with that load. All of these are assumptions. Fit yours to a field solver or a test board.
```python
for stub in (0.5, 1.0, 2.0, 2.5):
    print(f"stub {stub} mm: rule {rule(stub):5.1f} GHz, loaded via {notch(0.5, stub, er=6.0, pad=0.05):5.1f} GHz")
```
```out
stub 0.5 mm: rule  74.9 GHz, loaded via  42.2 GHz
stub 1.0 mm: rule  37.5 GHz, loaded via  24.8 GHz
stub 2.0 mm: rule  18.7 GHz, loaded via  13.7 GHz
stub 2.5 mm: rule  15.0 GHz, loaded via  11.2 GHz
```
The rule was too hopeful in every case.
## Judge a real list
The board is 3.0 mm thick and carries 32 Gb/s PCIe 5.0 lanes, so their energy reaches well up to 16 GHz. A real lane is a pair of wires. We judge one of them, which is enough to rank the vias. Claude was asked which vias to drill, and applied a common rule: keep the notch above twice that frequency, which its formula puts at a stub of 1.17 mm.
```python
BOARD = 3.0; exits = {"L3": 0.35, "L5": 0.8, "L8": 1.4, "L12": 1.95, "L14": 2.4, "L16": 2.8}         # depth of each exit layer
band = f <= 16; LIMIT = 1.0; dB = lambda x: 'over 20' if x > 20 else f'{x:7.1f}'          # dB that one via may cost anywhere up to 16 GHz
truth = {}
for layer, depth in exits.items():
    stub = BOARD - depth; d = loss(depth, stub, er=6.0, pad=0.05); clean = loss(depth, 0.2, er=6.0, pad=0.05)
    truth[layer] = d[band].max() > LIMIT
    print(f"{layer:4} stub {stub:.2f} mm: costs {dB(d[band].max())} dB at worst and {d[band][-1]:4.1f} dB at 16 GHz, drilled {clean[band].max():.1f} dB. Rule says {'drill' if rule(stub) < 32 else 'keep'}, calculation says {'drill' if truth[layer] else 'keep'}")
```
```out
L3   stub 2.65 mm: costs over 20 dB at worst and  0.7 dB at 16 GHz, drilled 0.7 dB. Rule says drill, calculation says drill
L5   stub 2.20 mm: costs over 20 dB at worst and  3.2 dB at 16 GHz, drilled 0.8 dB. Rule says drill, calculation says drill
L8   stub 1.60 mm: costs    18.7 dB at worst and 18.7 dB at 16 GHz, drilled 0.8 dB. Rule says drill, calculation says drill
L12  stub 1.05 mm: costs     3.0 dB at worst and  3.0 dB at 16 GHz, drilled 0.6 dB. Rule says keep, calculation says drill
L14  stub 0.60 mm: costs     0.9 dB at worst and  0.9 dB at 16 GHz, drilled 0.5 dB. Rule says keep, calculation says keep
L16  stub 0.20 mm: costs     0.4 dB at worst and  0.2 dB at 16 GHz, drilled 0.4 dB. Rule says keep, calculation says keep
```
Two lines teach the most. L12 passes the rule and costs about 3 dB. L3 has the longest stub, yet it looks harmless at 16 GHz, because its notch sits lower, in the middle of the signal. Always look at the whole band. Our model has no loss inside the via, so read where a notch is, not how deep.
## See how sure you are
The answer near the limit depends on numbers that you don't know exactly. Vary them, and count how often each via needs the drill.
```python
rng = np.random.default_rng(0); n = 300; votes = dict.fromkeys(exits, 0)
for _ in range(n):
    er, pad, z = rng.uniform(5, 7), rng.uniform(0.02, 0.08), rng.uniform(33, 47)
    for layer, depth in exits.items(): votes[layer] += loss(depth, BOARD - depth, z, er, pad)[band].max() > LIMIT
for layer, v in votes.items(): print(f"{layer:4} needs the drill in {v / n:4.0%} of the cases")
```
```out
L3   needs the drill in 100% of the cases
L5   needs the drill in 100% of the cases
L8   needs the drill in 100% of the cases
L12  needs the drill in 100% of the cases
L14  needs the drill in  60% of the cases
L16  needs the drill in   2% of the cases
```
The clear cases stay clear within these ranges. Spend your field solver time on the one in the middle.
next: Put two of these vias in one link by multiplying their matrices, with 20 mm of line between them, and look for the ripple that appears. Then replace the assumed constant of 6 with a value that you fit to a measured board.
src: Package and via effects on PCIe 5.0 eyes, 2026 | https://doi.org/10.3390/mi17020218
src: PCI Express specifications | https://pcisig.com/specifications
