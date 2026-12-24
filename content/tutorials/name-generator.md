# Train the smallest language model
level: Advanced
week: 37
minutes: 45
needs: pip install numpy
intro: Predict the next letter from the one before it, first by counting and then by gradient descent. Both reach nearly the same place, which is the doorway to GPT.
## Prepare the data
A dot marks where each name starts and stops.
```python
import numpy as np

names = """anna hana lena mina nora sara tara maya lina dana
elena marina karina serena milena ariana liana joana rosana susana
amir omar karim samir tamer nadir jamal kamal hassan salman""".split()
letters = sorted(set("." + "".join(names)))
number = {c: i for i, c in enumerate(letters)}
pairs = [(number[a], number[b]) for n in names for a, b in zip("." + n, n + ".")]
print(len(names), "names,", len(letters), "symbols,", len(pairs), "pairs")
```
```out
30 names, 17 symbols, 177 pairs
```
## Count
How often does each letter follow each other letter? Add a little to every count, so that nothing is impossible.
```python
V = len(letters)
counts = np.full((V, V), 0.1)
for a, b in pairs:
    counts[a, b] += 1
P = counts / counts.sum(1, keepdims=True)
print("after 'n':", {letters[i]: round(float(P[number["n"], i]), 2) for i in P[number["n"]].argsort()[::-1][:3]})
```
```out
after 'n': {'a': 0.75, '.': 0.09, 'n': 0.05}
```
## Score it
The loss is the average surprise at the true next letter. Compare it with pure guessing.
```python
x, y = np.array(pairs).T
def loss(P):
    return -np.log(P[x, y]).mean()

print("guessing:", round(float(np.log(V)), 3))
print("counting:", round(float(loss(P)), 3))
```
```out
guessing: 2.833
counting: 1.512
```
## Learn it instead
Now start from zeros and let gradient descent find the table. For softmax with this loss, the gradient is simply *prediction minus truth*.
```python
def softmax(z):
    e = np.exp(z - z.max(1, keepdims=True))
    return e / e.sum(1, keepdims=True)

W = np.zeros((V, V))
for step in range(1, 301):
    p = softmax(W[x])
    p[np.arange(len(x)), y] -= 1          # prediction minus truth
    grad = np.zeros_like(W)
    np.add.at(grad, x, p / len(x))
    W -= 20 * grad
    if step in (1, 10, 100, 300):
        print(step, round(float(loss(softmax(W))), 3))
```
```out
1 2.322
10 1.674
100 1.434
300 1.418
```
The loss ends close to counting, and slightly below it because nothing here is smoothed. On names it has never seen, the smoothed table would be the safer one.
## Generate
Start at the dot, choose a letter by its probability, and repeat until the next dot.
```python
rng = np.random.default_rng(4)
def make(P):
    i, out = 0, ""
    while True:
        i = rng.choice(V, p=P[i])
        if i == 0 or len(out) > 12:
            return out
        out += letters[i]

print([make(softmax(W)) for _ in range(8)])
```
```out
['tasananararad', 'tasusanna', 'lenomamerenna', 'l', 'na', 'lenassan', 'sar', 'kasalminana']
```
## See its limit
Some names sound right and some are nonsense, because the model remembers only one letter. A GPT has the same loss and the same sampling loop, but attention lets it look back over thousands of tokens.
```python
unseen = "zoe"
print([c in number for c in unseen])
```
```out
[False, True, True]
```
A letter that was never in the data does not exist for this model. Real tokenisers start from bytes to avoid that.
next: Use the last *two* letters as context. The table grows to almost 300 rows and most are empty: that problem is why we use neural networks.
