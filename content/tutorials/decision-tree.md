# Grow a decision tree by hand
level: Intermediate
week: 14
minutes: 45
needs: Python 3, NumPy and scikit-learn (to compare)
intro: Trees win on tables, and one is short enough to write in an evening. Build it from the impurity formula, match scikit-learn, then turn it into a forest.
## Measure disorder
Gini impurity is the chance that two random rows from a group have different labels. A pure group scores 0, and an even mix of two classes scores 0.5.
```python
import numpy as np

def gini(counts):
    n = counts.sum(-1, keepdims=True)
    return 1 - ((counts / np.maximum(n, 1)) ** 2).sum(-1)

print(gini(np.array([10, 0])), gini(np.array([5, 5])), gini(np.array([9, 1])).round(2))
```
```out
0.0 0.5 0.18
```
## Find the best question
Try every threshold on every column. Sort a column once, then running totals give the class counts on both sides of every cut, without a second loop.
```python
def best_split(X, y, k, columns, leaf=1):
    n, best = len(y), (0, None, None)
    parent = gini(np.bincount(y, minlength=k))
    for c in columns:
        order = np.argsort(X[:, c], kind="stable"); v = X[order, c]
        left = np.cumsum(np.eye(k)[y[order]], axis=0)[:-1]          # counts left of each cut
        right = np.bincount(y, minlength=k) - left
        size = np.arange(1, n)
        gain = parent - (size * gini(left) + (n - size) * gini(right)) / n
        gain[(v[1:] == v[:-1]) | (size < leaf) | (n - size < leaf)] = -1   # equal values cannot be parted
        i = gain.argmax()
        if gain[i] > best[0] + 1e-12: best = (gain[i], c, (v[i] + v[i + 1]) / 2)
    return best

from sklearn.datasets import load_breast_cancer
from sklearn.model_selection import train_test_split
data = load_breast_cancer()
A, B, a, b = train_test_split(data.data, data.target, random_state=0, stratify=data.target)
gain, c, t = best_split(A, a, 2, range(A.shape[1]))
print(f"first question: {data.feature_names[c]} <= {t:.2f}, gain {gain:.3f}")
```
```out
first question: worst perimeter <= 106.10, gain 0.339
```
## Repeat until it is pure
Split, then do the same to each half. Stop when no question helps or the depth limit is reached. A leaf stores the shares of the classes.
```python
def grow(X, y, k, depth, leaf=1, pick=None):
    shares = np.bincount(y, minlength=k) / len(y)
    if depth == 0 or shares.max() == 1: return shares
    cols = range(X.shape[1]) if pick is None else pick(X.shape[1])
    gain, c, t = best_split(X, y, k, cols, leaf)
    if c is None: return shares
    m = X[:, c] <= t
    return c, t, grow(X[m], y[m], k, depth - 1, leaf, pick), grow(X[~m], y[~m], k, depth - 1, leaf, pick)

def predict(tree, X):
    if not isinstance(tree, tuple): return np.tile(tree, (len(X), 1))
    c, t, l, r = tree
    return np.where((X[:, c] <= t)[:, None], predict(l, X), predict(r, X))

score = lambda tree, X, y: (predict(tree, X).argmax(1) == y).mean()
tree = grow(A, a, 2, depth=3)
print(f"depth 3: train {score(tree, A, a):.3f}, test {score(tree, B, b):.3f}")
```
```out
depth 3: train 0.977, test 0.916
```
## Compare with scikit-learn
The library breaks ties at random, so single predictions can differ. The training score should agree closely.
```python
from sklearn.tree import DecisionTreeClassifier
for d in (1, 2, 3, 20):
    mine = grow(A, a, 2, d); lib = DecisionTreeClassifier(max_depth=d, random_state=0).fit(A, a)
    print(f"depth {d:2}: train {score(mine, A, a):.3f} / {lib.score(A, a):.3f}   test {score(mine, B, b):.3f} / {lib.score(B, b):.3f}")
```
```out
depth  1: train 0.930 / 0.930   test 0.888 / 0.888
depth  2: train 0.932 / 0.932   test 0.888 / 0.888
depth  3: train 0.977 / 0.977   test 0.916 / 0.916
depth 20: train 1.000 / 1.000   test 0.909 / 0.902
```
The deepest tree is perfect on the data it has seen and no better on the rest. That is overfitting.
## Plant a forest
Two sources of randomness make trees disagree: each gets its own random sample of rows, and each split sees only a few random columns. Then average.
```python
rng = np.random.default_rng(0)
pick = lambda n: rng.choice(n, int(np.sqrt(n)), replace=False)
votes, out_of_bag = np.zeros((len(B), 2)), np.zeros((len(A), 2))
for i in range(1, 61):
    rows = rng.integers(0, len(A), len(A))
    t = grow(A[rows], a[rows], 2, 20, pick=pick)
    votes += predict(t, B)
    unseen = np.setdiff1d(np.arange(len(A)), rows)          # about 37% of rows are never drawn
    out_of_bag[unseen] += predict(t, A[unseen])
    if i in (1, 5, 20, 60): print(f"{i:3} trees: test {(votes.argmax(1) == b).mean():.3f}")
print(f"estimate from unseen rows: {(out_of_bag.argmax(1) == a).mean():.3f}")
```
```out
  1 trees: test 0.930
  5 trees: test 0.944
 20 trees: test 0.951
 60 trees: test 0.944
estimate from unseen rows: 0.960
```
The last line is a gift. Each row is judged only by trees that never saw it, so you get an honest estimate without a separate validation set.
## Find its blind spot
A tree can only repeat what it stored in its leaves. Ask a small regression tree about a value outside its experience.
```python
from sklearn.tree import DecisionTreeRegressor
size = np.arange(40, 201).reshape(-1, 1)
m = DecisionTreeRegressor(max_depth=6).fit(size, 3000 * size.ravel())
print("200 square metres:", round(m.predict([[200]])[0]), "  400 square metres:", round(m.predict([[400]])[0]), " (true: 1200000)")
```
```out
200 square metres: 597000   400 square metres: 597000  (true: 1200000)
```
next: Add a `min_leaf` of 5 by passing `leaf=5`, and see which depth then overfits least. Then change `best_split` to reduce squared error, and you have the regression tree that boosting is made of.
