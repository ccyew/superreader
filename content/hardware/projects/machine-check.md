# Decode machine-check errors and find the weak memory channel
no: 9
field: x86 platform
area: platform
level: Intermediate
minutes: 60
needs: Python 3, NumPy and SciPy
intro: An Intel processor reports memory and cache errors as 64-bit numbers. Let an AI draft the decoder, prove it bit by bit, and then decide from a log which memory channel deserves a new module.
ai: Claude drafts the decoder from the layout in Intel's manual.
check: You test the decoder on codes that you build by hand. You also decide what counts as evidence, because the channel with the most errors is not always the broken one.
## Know the layout
Each error bank has a status register. Intel's Software Developer's Manual, volume 3B, gives the layout. We use a small part of it.
```text
bit 63      the entry is valid
bit 62      another error came while this entry was still full, so one was lost (overflow)
bit 61      the error was not corrected
bit 58      the address register holds an address
bit 57      the processor's state may be damaged
bits 52-38  number of corrected errors, if the processor supports it
bits 15-0   the error code
```
For a memory controller, the error code is `000F 0000 1MMM CCCC` in binary. MMM is the kind of access and CCCC the channel, where 1111 means that it is not known. F is a filter flag and says nothing about the kind of error. AMD processors use other codes, so this decoder is for Intel.
## Draft the decoder
Claude drafted this from the request "decode these fields, and name the kind of error". We left one mistake in it on purpose. The three other families in the code are the cache, the translation buffer (TLB) and the bus.
```python
KIND = {0: "other", 1: "read", 2: "write", 3: "address or command", 4: "scrub"}

def decode(status):
    bit = lambda n: status >> n & 1
    if not bit(63): return None
    code = status & 0xFFFF
    out = dict(lost=bit(62), uncorrected=bit(61), address=bit(58), damaged=bit(57), count=status >> 38 & 0x7FFF)
    if code & 0xFF80 == 0x0080: out |= dict(family="memory", kind=KIND.get(code >> 4 & 7, "reserved"), channel=None if code & 15 == 15 else code & 15)
    elif code & 0xFF00 == 0x0100: out |= dict(family="cache", level=code & 3)
    elif code & 0xFFF0 == 0x0010: out |= dict(family="tlb", level=code & 3)
    elif code & 0xF800 == 0x0800: out |= dict(family="bus")
    else: out |= dict(family="unknown")
    return out
print(decode(0x8C00004000010091))
```
```out
{'lost': 0, 'uncorrected': 0, 'address': 1, 'damaged': 0, 'count': 1, 'family': 'memory', 'kind': 'read', 'channel': 1}
```
## Attack it with codes you build
Build a code from its parts and ask for the parts back. Do it for every kind, channel and count that matters, with the filter flag both off and on.
```python
def build(kind, channel, count, uncorrected=0, flag=0):
    return 1 << 63 | uncorrected << 61 | 1 << 58 | count << 38 | flag << 12 | 0x80 | kind << 4 | channel

def attack(fn):
    bad = []
    for kind in range(5):
        for channel in range(16):
            for count in (0, 1, 2, 32767):
                for flag in (0, 1):
                    got = fn(build(kind, channel, count, 0, flag))
                    want = ("memory", KIND[kind], None if channel == 15 else channel, count)
                    if (got.get("family"), got.get("kind"), got.get("channel"), got["count"]) != want: bad.append((flag, got["family"]))
    return bad
bad = attack(decode); print(f"{len(bad)} of 640 wrong:", sorted(set(bad)))
```
```out
320 of 640 wrong: [(1, 'unknown')]
```
Every failure has the filter flag set, so half of the codes fail. The draft compares bit 12 as if it were part of the code, so a real memory error becomes "unknown". On a real server, those errors would vanish from the count.
## Repair it and attack again
```python
def decode_fixed(status): return decode(status & ~(1 << 12))
print(len(attack(decode_fixed)), "of 640 wrong")
print("not valid:", decode_fixed(0x0C00004000010091), "| cache example:", decode_fixed(1 << 63 | 0x0135)["family"])
```
```out
0 of 640 wrong
not valid: None | cache example: cache
```
## Read a month of errors
This log is simulated and has one memory controller. On a real server, also record the socket and the bank, because each controller counts its channels from 0. Eight channels share a low background of single errors. Channel 5 has a weak module that gives errors on many days. Channel 2 had one bad hour, when a single event was reported 400 times.
```python
import numpy as np
from scipy.stats import poisson
rng = np.random.default_rng(3); log = []                       # (day, status)
for ch in range(8):
    for day in range(30): log += [(day, build(1, ch, 1, flag=int(rng.integers(2)))) for _ in range(rng.poisson(0.10))]
for day in range(30): log += [(day, build(int(rng.choice([1, 4])), 5, 1, flag=int(rng.integers(2)))) for _ in range(rng.poisson(0.8))]
log += [(11, build(1, 2, 1))] * 400

def table(fn):
    errors, days = np.zeros(8, int), [set() for _ in range(8)]
    for day, s in log:
        d = fn(s)
        if d["family"] == "memory" and d["channel"] is not None: errors[d["channel"]] += d["count"]; days[d["channel"]].add(day)
    return errors, np.array([len(x) for x in days])

for name, fn in (("first draft", decode), ("repaired", decode_fixed)):
    errors, days = table(fn); print(f"{name:11} errors {errors}  days with an error {days}")
```
```out
first draft errors [  1   0 401   1   1   9   1   2]  days with an error [1 0 2 1 1 8 1 2]
repaired    errors [  2   2 403   3   4  21   1   2]  days with an error [ 2  2  4  3  4 16  1  2]
```
## Ask the right question
"Most errors" points at channel 2. But one event that repeats is a different fault from a module that fails again and again. Count the days with an error, and compare each channel with the middle of the other seven.
```python
errors, days = table(decode_fixed)
print("most errors: channel", errors.argmax())
for ch in range(8):
    usual = max(np.median(np.delete(days, ch)), 1); chance = poisson.sf(days[ch] - 1, usual)
    if chance < 0.01 / 8: print(f"channel {ch}: errors on {days[ch]} days, usual is {usual:.0f}. By chance: " + ("less than 1 in a million" if chance < 1e-6 else f"1 in {1 / chance:,.0f}"))
```
```out
most errors: channel 2
channel 5: errors on 16 days, usual is 2. By chance: less than 1 in a million
```
Both channels deserve a look, in a different way. Move the module from channel 5 to another slot. If the errors follow it, replace it. If they stay, look at the slot, the traces and the settings. For channel 2, read what else happened on day 11.
next: Add uncorrected errors to the log and make them stop the machine in your report, whatever the count says. Then read the errors of a Linux machine with an Intel processor that you look after, with `rasdaemon`, and compare its words with your decoder's.
src: Intel Software Developer's Manual, volume 3B, machine-check chapters | https://www.intel.com/content/www/us/en/developer/articles/technical/intel-sdm.html
src: Memory failure prediction on x86 and ARM servers, 2024 | https://arxiv.org/abs/2406.05354
