# Search vectors through a graph
level: Advanced
week: 26
minutes: 50
needs: Python 3 and NumPy
intro: Vector databases find neighbours without looking at every vector. Build the idea behind HNSW, a graph that you walk towards the answer, and measure what it gains and what it misses.
## Set up an honest test
Make 5,000 vectors in groups, and compute the exact answers by brute force. Without them, you could never say how good a faster method is.
```python
import heapq
import numpy as np
rng = np.random.default_rng(0)
centres = rng.normal(size=(40, 32))
def sample(n):
    x = centres[rng.integers(0, 40, n)] + 1.2 * rng.normal(size=(n, 32))
    return x / np.linalg.norm(x, axis=1, keepdims=True)
X, Q = sample(5000), sample(100)
truth = np.argsort(-(Q @ X.T), axis=1)[:, :10]
print("brute force compares", len(X), "vectors for each question")
```
```out
brute force compares 5000 vectors for each question
```
## Link every vector to its neighbours
Each vector gets links to its 12 nearest ones, in both directions. This builds the graph the slow way; HNSW adds vectors one by one and uses the half-built graph to find their neighbours.
```python
M = 12
sims = X @ X.T
np.fill_diagonal(sims, -9)
near = np.argpartition(-sims, M, axis=1)[:, :M]
links = [set(row) for row in near.tolist()]
for i, row in enumerate(near.tolist()):
    for j in row: links[j].add(i)
links = [np.array(sorted(s)) for s in links]
print("links per vector: average", round(np.mean([len(l) for l in links]), 1), " most", max(len(l) for l in links))
```
```out
links per vector: average 17.0  most 64
```
## Walk downhill, and get stuck
The simplest search starts anywhere and moves to the best neighbour until none is better.
```python
def greedy(q, start=0):
    here, seen = start, 1
    while True:
        s = X[links[here]] @ q; seen += len(s)
        best = links[here][s.argmax()]
        if X[best] @ q <= X[here] @ q: return here, seen
        here = best
found = [greedy(q) for q in Q]
print(f"finds the nearest: {np.mean([f == t[0] for (f, _), t in zip(found, truth)]):.0%}",
      f" vectors compared: {np.mean([s for _, s in found]):.0f}")
```
```out
finds the nearest: 25%  vectors compared: 80
```
Fast, and often wrong. It stops at the first small hill.
## Keep several candidates
Instead of one position, keep the best `ef` found so far, and always continue from the most promising one that has not been explored. Stop when even that one is worse than the worst you keep.
```python
def search(q, ef, starts=(0,)):
    seen = set(starts)
    first = [(float(X[s] @ q), s) for s in starts]
    todo = [(-s, i) for s, i in first]; heapq.heapify(todo)        # most promising first
    best = first[:]; heapq.heapify(best)                            # worst of the kept ones first
    while todo:
        s, i = heapq.heappop(todo)
        if -s < best[0][0] and len(best) >= ef: break
        new = [j for j in links[i].tolist() if j not in seen]
        if not new: continue
        seen.update(new)
        for t, j in zip((X[new] @ q).tolist(), new):
            if len(best) < ef or t > best[0][0]:
                heapq.heappush(todo, (-t, j)); heapq.heappush(best, (t, j))
                if len(best) > ef: heapq.heappop(best)
    return [i for _, i in sorted(best, reverse=True)][:10], len(seen)

def report(**kw):
    r = [search(q, **kw) for q in Q]
    recall = np.mean([len(set(a) & set(t.tolist())) / 10 for (a, _), t in zip(r, truth)])
    return f"recall@10 {recall:.1%}, compared {np.mean([n for _, n in r]):.0f} of {len(X)}"
for ef in (10, 40, 160): print(f"ef={ef:3}: {report(ef=ef)}")
```
```out
ef= 10: recall@10 84.8%, compared 197 of 5000
ef= 40: recall@10 96.7%, compared 343 of 5000
ef=160: recall@10 99.8%, compared 948 of 5000
```
One dial moves you along the curve from fast to exact. In a vector database it is usually called `ef_search`.
## Start from better places
A walk that starts in the wrong region wastes steps crossing the graph. HNSW solves this with sparse upper layers, like motorways above local streets. A simple stand-in is a small random set that you check first.
```python
scouts = rng.choice(len(X), 100, replace=False)
def search2(q, ef):
    top = scouts[np.argsort(-(X[scouts] @ q))[:3]].tolist()
    a, n = search(q, ef, starts=top)
    return a, n + len(scouts)
for ef in (10, 40, 160):
    r = [search2(q, ef) for q in Q]
    recall = np.mean([len(set(a) & set(t.tolist())) / 10 for (a, _), t in zip(r, truth)])
    print(f"ef={ef:3}: recall@10 {recall:.1%}, compared {np.mean([n for _, n in r]):.0f}")
```
```out
ef= 10: recall@10 87.4%, compared 239
ef= 40: recall@10 96.2%, compared 381
ef=160: recall@10 99.7%, compared 1014
```
Compare these lines with the ones above. Here the scouts gain almost nothing, because in a graph of 5,000 vectors every place is only a few steps away. The layers pay off with millions. Measuring saved you from adding a part that does not help yet.
## Try the case that breaks it
Now allow only 1% of the vectors, as if the user might see only a few documents. Filtering *after* the search is the common mistake.
```python
allowed = set(rng.choice(len(X), 50, replace=False).tolist())
kept = [len([i for i in search(q, 40)[0] if i in allowed]) for q in Q]
print("asked for 10, left after the filter:", np.mean(kept))
ids = np.array(sorted(allowed))
exact = [ids[np.argsort(-(X[ids] @ q))[:10]] for q in Q]
print("searching the 50 allowed ones directly:", len(exact[0]), "results,", len(ids), "comparisons")
```
```out
asked for 10, left after the filter: 0.07
searching the 50 allowed ones directly: 10 results, 50 comparisons
```
When a filter is strict, brute force over the allowed vectors is both exact and cheaper. Good databases switch to it by themselves.
next: Add vectors one at a time instead of building from the full table: search for each new vector's neighbours with `search`, then link it. Compare the recall with the exact graph, and find out what happens if you never limit the number of links.
