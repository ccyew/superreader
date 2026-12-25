# Check an AI's choice of decoupling capacitors
no: 6
field: Power integrity
area: power
level: Intermediate
minutes: 60
needs: Python 3 and NumPy
intro: Ask an AI for the capacitors on a processor rail and you get a neat list in seconds. Compute the impedance that the chip will see, find where the list fails, and let a simple search repair it.
ai: Claude proposes a set of capacitors from a short description of the rail.
check: You set the target impedance and the limits of the model. The calculation, not the list, decides. You also ask whether the capacitors are the right place to fix the problem.
## Set the target
The rail is 1.0 V, may move by 3%, and the current can jump by 10 A. By Ohm's law, the supply must look like less than 3 milliohms wherever the chip can demand that jump. We ask for that from 10 kHz to 20 MHz. Above that, the package and the chip's own capacitance take over.
```python
import numpy as np
target = 1.0 * 0.03 / 10
f = np.logspace(4, np.log10(20e6), 600); w = 2j * np.pi * f
print(f"target {target * 1000:.1f} milliohm")
```
```out
target 3.0 milliohm
```
## Model the parts honestly
A real capacitor is a capacitor, a resistor and a small coil in series. The coil includes the vias and pads that connect it. The regulator is a small resistance with a coil, because its control loop is slow. These values are invented, but typical.
```python
PARTS = {               # farads, ohms, henries with mounting, area in mm2
    "470u polymer": (470e-6, 5e-3, 2.0e-9, 32), "47u 0805": (47e-6, 3e-3, 0.9e-9, 4.0), "22u 0603": (22e-6, 3e-3, 0.8e-9, 2.4),
    "4.7u 0402": (4.7e-6, 5e-3, 0.6e-9, 1.2), "1u 0402": (1e-6, 8e-3, 0.6e-9, 1.2), "100n 0402": (100e-9, 20e-3, 0.6e-9, 1.2)}

def seen(counts, keep=None):
    y = 1 / (0.5e-3 + w * 15e-9)                                   # the regulator
    for name, n in counts.items():
        c, r, l, _ = PARTS[name]; c = c * (keep or {}).get(name, 1)
        y = y + n / (r + w * l + 1 / (w * c))
    return np.abs(1 / y)

def report(title, counts, keep=None):
    z = seen(counts, keep); k = z.argmax(); area = sum(PARTS[p][3] * n for p, n in counts.items())
    print(f"{title}: {sum(counts.values())} parts, {area:.0f} mm2, worst {z[k] * 1000:.2f} milliohm at {f[k] / 1e6:.2f} MHz, {'ok' if z[k] <= target else 'TOO HIGH'}")

one = {"22u 0603": 1}; c, r, l, _ = PARTS["22u 0603"]
alone = np.abs(r + w * l + 1 / (w * c)); print(f"22u alone is lowest at {f[alone.argmin()] / 1e6:.2f} MHz, by hand {1 / (2 * np.pi * np.sqrt(l * c)) / 1e6:.2f} MHz")
```
```out
22u alone is lowest at 1.20 MHz, by hand 1.20 MHz
```
## Ask, and keep the first answer
This is the request that Claude was given:
```text
A 1.0 V processor rail needs 3 milliohms or less from 10 kHz to 20 MHz.
Choose decoupling capacitors from: 470u polymer, 47u 0805, 22u 0603, 4.7u 0402, 1u 0402, 100n 0402.
Use as little board area as you can. Answer with a Python dictionary of counts.
```
And this is its first answer, unchanged. It follows a habit seen on many boards: a few of every size, one decade apart.
```python
claude = {"470u polymer": 2, "47u 0805": 4, "22u 0603": 6, "4.7u 0402": 8, "1u 0402": 10, "100n 0402": 20}
report("Claude's list", claude)
z = seen(claude)
edges = np.flatnonzero(np.diff(np.r_[0, z > target, 0]))
for a, b in edges.reshape(-1, 2): print(f"  too high from {f[a] / 1e6:.2f} to {f[b - 1] / 1e6:.2f} MHz")
```
```out
Claude's list: 50 parts, 140 mm2, worst 6.97 milliohm at 0.04 MHz, TOO HIGH
  too high from 0.02 to 0.07 MHz
  too high from 13.50 to 16.74 MHz
```
The list fails twice. Near 40 kHz there is too little large capacitance to carry the rail until the regulator reacts. Near 15 MHz the 100 nF parts and the larger ones fight each other: one group acts as a coil, the other as a capacitor, and together they ring. Many values in one list do not make it safe.
We did not tell Claude about the regulator or the mounting coils. The search below knows both, so this is not a contest. It shows what a short question leaves out.
## Let a plain search try
Start with nothing. At each step, add the one part that lowers the excess most for its area. When the target is met, try to take parts away again. There is no learning here, only the calculation and a loop.
```python
def excess(counts, keep=None): return np.clip(np.log(seen(counts, keep) / target), 0, None).sum()

def search(keep=None, limit=200):
    counts = {p: 0 for p in PARTS}
    while excess(counts, keep) > 0 and sum(counts.values()) < limit:
        now = excess(counts, keep)
        gain = {p: (now - excess({**counts, p: counts[p] + 1}, keep)) / PARTS[p][3] for p in PARTS}
        counts[max(gain, key=gain.get)] += 1
    for p in sorted(PARTS, key=lambda p: -PARTS[p][3]):
        while counts[p] and excess({**counts, p: counts[p] - 1}, keep) == 0: counts[p] -= 1
    return {p: n for p, n in counts.items() if n}

plain = search(); report("plain search", plain); print(plain)
```
```out
plain search: 37 parts, 470 mm2, worst 2.98 milliohm at 20.00 MHz, ok
{'470u polymer': 13, '47u 0805': 8, '22u 0603': 2, '4.7u 0402': 11, '1u 0402': 3}
```
The search meets the target, with fewer parts but more than three times the area. It uses no 100 nF at all.
## Age the capacitors
A capacitor rarely gives the value printed on the reel. Tolerance, temperature, age and the voltage across it all take a share. Read the maker's curves for your exact part. We assume that the polymer parts keep 80%, the large ceramics 70% and the small ones 90%. Judge both lists again.
```python
keep = {"470u polymer": 0.8, "47u 0805": 0.7, "22u 0603": 0.7, "4.7u 0402": 0.7, "1u 0402": 0.9, "100n 0402": 0.9}
report("Claude's list, aged", claude, keep)
report("plain search, aged", plain, keep)
aged = search(keep); report("search again with aged parts", aged, keep); print(aged)
```
```out
Claude's list, aged: 50 parts, 140 mm2, worst 8.38 milliohm at 0.04 MHz, TOO HIGH
plain search, aged: 37 parts, 470 mm2, worst 3.62 milliohm at 0.02 MHz, TOO HIGH
search again with aged parts: 40 parts, 625 mm2, worst 3.00 milliohm at 0.02 MHz, ok
{'470u polymer': 18, '47u 0805': 8, '4.7u 0402': 12, '1u 0402': 2}
```
The search's list fails near 20 kHz, because the search stopped as soon as the target was met and left no margin. The large polymer parts decide this, so their tolerance matters most. Search with the aged values from the start. That costs five more polymer parts.
## Question the regulator
Eighteen large capacitors is a warning. They are there because our regulator reacts slowly. Before you buy them, ask what a faster one would save. Here its coil falls from 15 to 5 nanohenries.
```python
def seen(counts, keep=None, coil=5e-9):
    y = 1 / (0.5e-3 + w * coil)
    for name, n in counts.items():
        c, r, l, _ = PARTS[name]; c = c * (keep or {}).get(name, 1)
        y = y + n / (r + w * l + 1 / (w * c))
    return np.abs(1 / y)
fast = search(keep); report("faster regulator, aged parts", fast, keep); print(fast)
report("Claude's list, faster regulator, aged", claude, keep)
```
```out
faster regulator, aged parts: 29 parts, 146 mm2, worst 2.94 milliohm at 20.00 MHz, ok
{'470u polymer': 3, '47u 0805': 6, '22u 0603': 2, '4.7u 0402': 12, '1u 0402': 6}
Claude's list, faster regulator, aged: 50 parts, 140 mm2, worst 4.50 milliohm at 16.12 MHz, TOO HIGH
```
With the faster regulator, the area falls from 625 to 146 mm2, for the same aged parts. That is about the area of Claude's list, which still fails at 16 MHz. The best answer was outside the question that we asked. The model leaves out the planes, the distance between parts, and the capacitance in the chip, so check the final board with a proper tool.
next: Give the first result back to Claude, with the frequency where it fails, and ask for a second list. Count how many rounds it needs. Then change the mounting coil of every 0402 from 0.6 to 1.0 nH, as longer vias would, and run the search again.
src: Capacitor optimisation for power networks by numerical computation, 2023 | https://arxiv.org/abs/2305.01540
src: Learning against annealing on chip power grids, 2026 | https://arxiv.org/abs/2610.06148
