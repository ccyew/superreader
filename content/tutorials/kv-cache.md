# Speed up a transformer with a KV cache
level: Advanced
week: 42
minutes: 50
needs: Python 3 and NumPy
intro: Write the inference code of a small transformer, add the cache that every serving engine uses, and prove that not one number changes.
## A model with random weights
Speed and correctness don't depend on training, so random weights are fine here. The shapes are those of a real decoder block: several heads, normalisation first, and a feed-forward part.
```python
import numpy as np
rng = np.random.default_rng(0)
V, D, H, L, CTX = 50, 64, 4, 3, 256             # vocabulary, width, heads, layers, longest input
W = lambda a, b: rng.normal(size=(a, b)) / np.sqrt(a)
tok, pos, head = rng.normal(size=(V, D)), rng.normal(size=(CTX, D)) * 0.1, W(D, V)
blocks = [dict(q=W(D, D), k=W(D, D), v=W(D, D), o=W(D, D), up=W(D, 4 * D), down=W(4 * D, D)) for _ in range(L)]

def norm(x): return x / np.sqrt((x**2).mean(-1, keepdims=True) + 1e-6)
def softmax(z): z = np.exp(z - z.max(-1, keepdims=True)); return z / z.sum(-1, keepdims=True)
def split(x): return x.reshape(len(x), H, D // H).transpose(1, 0, 2)     # (T, D) -> (H, T, D/H)
print("weights:", f"{tok.size + pos.size + head.size + sum(m.size for b in blocks for m in b.values()):,}")
```
```out
weights: 170,240
```
## Generate the slow way
Without a cache, each new token runs the *whole* text through the model again. We count the tokens processed.
```python
work = 0
def forward(ids):
    global work; work += len(ids)
    x = tok[ids] + pos[:len(ids)]
    for b in blocks:
        h = norm(x); q, k, v = split(h @ b["q"]), split(h @ b["k"]), split(h @ b["v"])
        s = q @ k.transpose(0, 2, 1) / np.sqrt(D // H)
        s[:, np.triu(np.ones((len(ids),) * 2, bool), 1)] = -np.inf        # hide the future
        x = x + (softmax(s) @ v).transpose(1, 0, 2).reshape(len(ids), D) @ b["o"]
        x = x + np.maximum(0, norm(x) @ b["up"]) @ b["down"]
    return norm(x) @ head

prompt = rng.integers(0, V, 40).tolist()
ids = prompt[:]
for _ in range(60): ids.append(int(forward(ids)[-1].argmax()))
slow, slow_work = ids, work
print("tokens processed:", slow_work, " first new tokens:", slow[40:48])
```
```out
tokens processed: 4170  first new tokens: [18, 39, 30, 40, 24, 0, 26, 1]
```
## What never changes
A token sees only what came before it. So the keys and values of old tokens stay the same for ever. Check that claim before you build on it.
```python
full = forward(ids)
print("the prefix gives the same answers:", np.allclose(forward(ids[:50]), full[:50]))
changed = ids[:]; changed[-1] = (changed[-1] + 1) % V
print("a new last token changes nothing before it:", np.allclose(forward(changed)[:-1], full[:-1]))
```
```out
the prefix gives the same answers: True
a new last token changes nothing before it: True
```
## Keep the keys and values
Now process only the new tokens. Append their keys and values to the stored ones, and let the new queries look at all of them.
```python
def step(new, cache):
    global work; work += len(new)
    t0 = cache[0][0].shape[1] if cache else 0             # how many tokens are stored
    n = len(new); x = tok[new] + pos[t0:t0 + n]; out = []
    for i, b in enumerate(blocks):
        h = norm(x); q, k, v = split(h @ b["q"]), split(h @ b["k"]), split(h @ b["v"])
        if cache: k, v = np.concatenate([cache[i][0], k], 1), np.concatenate([cache[i][1], v], 1)
        out.append((k, v))
        s = q @ k.transpose(0, 2, 1) / np.sqrt(D // H)    # (H, new, all)
        s[:, np.triu(np.ones((n, t0 + n), bool), t0 + 1)] = -np.inf
        x = x + (softmax(s) @ v).transpose(1, 0, 2).reshape(n, D) @ b["o"]
        x = x + np.maximum(0, norm(x) @ b["up"]) @ b["down"]
    return norm(x) @ head, out

work = 0
logits, cache = step(prompt, None)                        # prefill: the whole prompt at once
ids = prompt + [int(logits[-1].argmax())]
for _ in range(59):                                       # decode: one token at a time
    logits, cache = step(ids[-1:], cache)
    ids.append(int(logits[-1].argmax()))
print("same text:", ids == slow, " tokens processed:", work, "instead of", slow_work)
```
```out
same text: True  tokens processed: 99 instead of 4170
```
The two phases from lesson 42 have appeared by themselves. Prefill handles many tokens in one go; decode handles one at a time.
## Weigh the cache
The saving is paid for in memory. Compare the real size with the formula from the lesson.
```python
real = sum(k.nbytes + v.nbytes for k, v in cache)
stored = cache[0][0].shape[1]
print("bytes:", real, " formula:", 2 * L * H * (D // H) * stored * 8, " for", stored, "tokens")
big = 2 * 32 * 8 * 128 * 100_000 * 2
print(f"an 8B-class model with 100,000 tokens in 16 bits: {big / 1e9:.1f} GB for one user")
```
```out
bytes: 304128  formula: 304128  for 99 tokens
an 8B-class model with 100,000 tokens in 16 bits: 13.1 GB for one user
```
## Share a prefix between users
Two questions about the same document begin with the same tokens. Prefill the document once, and let both continue from it.
```python
work = 0
doc = rng.integers(0, V, 120).tolist()
_, shared = step(doc, None)
for q in ([1, 2, 3], [4, 5, 6, 7]):
    a, _ = step(q, shared)                                # `shared` itself is never modified
    print("matches a full run:", np.allclose(a[-1], forward(doc + q)[-1]))
print("one changed token at the start breaks it:",
      not np.allclose(step([1, 2, 3], shared)[0][-1], forward([(doc[0] + 1) % V] + doc[1:] + [1, 2, 3])[-1]))
```
```out
matches a full run: True
matches a full run: True
one changed token at the start breaks it: True
```
That is prompt caching, and the last line shows why a date at the top of a prompt ruins it.
next: Share each key and value head between two query heads (grouped-query attention) and measure the memory again. Then drop the oldest entries once the cache passes 64 tokens, and see when the text starts to differ.
