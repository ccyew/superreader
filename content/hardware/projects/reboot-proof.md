# Decide how many clean boots prove a fix
no: 14
field: Hardware validation
area: logs
level: Beginner
minutes: 35
needs: Python 3 and NumPy
intro: A board fails to start once in fifty tries. After a change it starts twenty times in a row. Is it fixed? Work out how many boots you need, check an AI's answer by simulation, and see why one board is never enough.
ai: Claude gives the formula for the number of boots and the reason behind it.
check: You test the formula with simulated boards. You also ask the question that it leaves out: are all boards the same?
## See how easily luck looks like a fix
Suppose that the change did nothing, and the board still fails once in fifty. How often do twenty boots all pass?
```python
import numpy as np
rate = 1 / 50
print(f"by hand: {(1 - rate) ** 20:.0%}")
rng = np.random.default_rng(0)
print(f"simulated: {(rng.random((100_000, 20)) > rate).all(1).mean():.0%}")
```
```out
by hand: 67%
simulated: 67%
```
Two times in three, you would celebrate a change that did nothing.
## Ask for the number
Claude was asked: "A board fails 1 boot in 50. After a fix, how many boots without a failure do I need before I may believe that the failure rate went down? Allow 5% for luck." Its answer: keep booting until a run of passes would happen less than 5% of the time if nothing had changed. Step 1 showed that n passes in a row happen (1 - rate) to the power n of the time. Set that equal to 0.05 and solve for n. That is what the two logarithms do.
```python
def boots(rate, sure=0.95): return int(np.ceil(np.log(1 - sure) / np.log(1 - rate)))
for one_in in (10, 50, 200, 1000): print(f"fails 1 in {one_in:4}: {boots(1 / one_in):5} clean boots")
```
```out
fails 1 in   10:    29 clean boots
fails 1 in   50:   149 clean boots
fails 1 in  200:   598 clean boots
fails 1 in 1000:  2995 clean boots
```
A quick rule gives nearly the same: three times the usual number of boots between failures. For 1 in 50, that is 150.
## Check the answer
Simulate many boards on which nothing was fixed. Only about one in twenty should pass the test. Then simulate a real fix.
```python
n = boots(rate)
for name, r in (("not fixed", rate), ("half fixed", rate / 2), ("fixed", 0.0)):
    print(f"{name:10} {(rng.binomial(n, r, 100_000) == 0).mean():6.1%} pass {n} clean boots")
```
```out
not fixed    4.9% pass 149 clean boots
half fixed  22.3% pass 149 clean boots
fixed      100.0% pass 149 clean boots
```
Look at the half fixed board. More than one in five still passes. A pass is good evidence that something got better, though one useless change in twenty passes too. It does not show that the fault is gone.
## Remember that you guessed the old rate
You saw 2 failures in 100 boots and called it 1 in 50. The real rate may be lower. A rarer fault needs more clean boots, so the lowest believable rate is the safe one. Below, `at_least(2, 100, r)` is the chance of 2 or more failures in 100 boots at the rate r.
```python
from math import comb
def at_least(k, n, r): return 1 - sum(comb(n, i) * r ** i * (1 - r) ** (n - i) for i in range(k))
low = next(r for r in np.arange(0.0005, 0.02, 0.0001) if at_least(2, 100, r) > 0.05)
print(f"a rate of 1 in {1 / low:.0f} would still show 2 failures in 100 boots 5% of the time: plan for {boots(low)} boots")
```
```out
a rate of 1 in 278 would still show 2 failures in 100 boots 5% of the time: plan for 831 boots
```
Count failures before the fix with as much care as after it.
## Test more than one board
So far, every board was the same. In real life one board in five may carry the fault, with a weak joint or a slow regulator, and the rest never fail. Average that, and you get the same 1 in 50 over the whole batch. A board looks fixed if it never had the fault, or if it has it and was lucky every time.
```python
def batch(boards, each):                         # no fix at all: 1 board in 5 fails 1 boot in 10
    one = 0.8 + 0.2 * 0.9 ** each                # healthy, or weak and lucky
    return one ** boards
for boards, each in ((1, 150), (5, 30), (15, 10), (30, 30)): print(f"{boards:2} boards, {each:3} boots each: {batch(boards, each):5.1%} look fixed, although nothing changed")
```
```out
 1 boards, 150 boots each: 80.0% look fixed, although nothing changed
 5 boards,  30 boots each: 34.5% look fixed, although nothing changed
15 boards,  10 boots each: 12.3% look fixed, although nothing changed
30 boards,  30 boots each:  0.2% look fixed, although nothing changed
```
The first three rows all use 150 boots. One board with 150 boots is wrong four times in five, because it was probably never faulty. The same 150 boots on fifteen boards do far better. Best of all, repeat the test on the boards that failed before.
## Write the plan down first
Fix the number before you start, and count every failure. If you stop when it looks good, or call one failure "not related", the sum no longer holds. A plan fits in four lines: which boards, how many boots each, what counts as a failure, and who decides. Here 15 boards with 60 boots each make 900, just above the 831 from before.
```python
plan = {"boards": "the 3 that failed, and 12 others", "boots each": 60, "failure": "no display after 60 s, or a reset", "decides": "you, before the test"}
for k, v in plan.items(): print(f"{k:11} {v}")
```
```out
boards      the 3 that failed, and 12 others
boots each  60
failure     no display after 60 s, or a reset
decides     you, before the test
```
next: Use your own numbers: how often does your fault appear, and how many boards do you have? Then give the plan to an AI and ask it for three ways in which the test could pass while the fault is still there.
src: The rule of three for zero failures, explained | https://en.wikipedia.org/wiki/Rule_of_three_(statistics)
