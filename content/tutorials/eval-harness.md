# Write an eval with a margin of error
level: Intermediate
week: 29
minutes: 45
needs: Python 3 only
intro: Two versions of a system, one small test set, and one honest answer to "is the new one better?". You can swap in a real model at the end.
## Write the cases
Each case has an input and the fact that a good answer must contain. Twenty real ones beat two hundred invented ones.
```python
cases = [(f"What is {a} plus {b}?", str(a + b))
         for a in (3, 14, 27, 48, 56) for b in (5, 19, 38, 72)]
print(len(cases), "cases, for example", cases[5])
```
```out
20 cases, for example ('What is 14 plus 19?', '33')
```
## Stand in for the model
These two fakes let you build and test the harness for free. Version B forgets to carry less often than version A.
```python
import random, re

def fake_model(error_rate, seed):
    rng = random.Random(seed)
    def answer(q):
        a, b = map(int, re.findall(r"\d+", q))
        return f"The answer is {a + b - (10 if rng.random() < error_rate else 0)}."
    return answer

print(fake_model(0.0, 1)("What is 14 plus 19?"))
```
```out
The answer is 33.
```
## Grade by rule
Check the number itself. A plain "is it in the text" test would accept 133 for 33.
```python
def grade(answer, want):
    return want in re.findall(r"\d+", answer)

print(grade("The answer is 33.", "33"), grade("The answer is 133.", "33"))
```
```out
True False
```
## Run both versions
Same cases, same order. Keep each result, not only the total, so you can read the failures.
```python
def run(model):
    return [grade(model(q), want) for q, want in cases]

old, new = run(fake_model(0.40, 1)), run(fake_model(0.15, 2))
print("old", sum(old), "of", len(cases))
print("new", sum(new), "of", len(cases))
```
```out
old 13 of 20
new 18 of 20
```
## Ask whether the gap is real
Draw the cases again at random, with repeats, thousands of times. This is the bootstrap from lesson 8. If the range includes zero, you haven't shown an improvement.
```python
def gap_range(old, new, rounds=5000):
    rng, n, gaps = random.Random(0), len(old), []
    for _ in range(rounds):
        pick = [rng.randrange(n) for _ in range(n)]
        gaps.append(sum(new[i] - old[i] for i in pick) / n)
    gaps.sort()
    return gaps[int(rounds * .025)], gaps[int(rounds * .975)]

low, high = gap_range(old, new)
print(f"The change is between {low:+.0%} and {high:+.0%}")
```
```out
The change is between +0% and +50%
```
Thirteen to eighteen looked like a clear win, yet the range reaches zero. Twenty cases are too few to be sure. Double `cases` and run it again.
## Read what broke
The number says whether. The failures say why.
```python
for (q, want), a, b in zip(cases, old, new):
    if a and not b:
        print("Got worse:", q)
```
```out
Got worse: What is 3 plus 38?
```
next: Replace `fake_model` with your own `ask()` and write cases from real questions. Keep the harness: you will use it every time you change a prompt.
