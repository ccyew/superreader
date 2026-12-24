# Make a tiny tokeniser
level: Intermediate
week: 21
minutes: 40
needs: Python 3 only
intro: Language models read tokens, not letters. Write byte pair encoding, the method behind many real tokenisers, in about thirty lines.
## Start from bytes
Every text is already a list of numbers from 0 to 255. That covers all languages and emoji before we learn anything.
```python
text = "low lower lowest, slow slower slowest"
ids = list(text.encode("utf-8"))
print(len(ids), ids[:6])
print(len("é".encode("utf-8")), "bytes for one é")
```
```out
37 [108, 111, 119, 32, 108, 111]
2 bytes for one é
```
## Count neighbours
Which two tokens sit side by side most often?
```python
from collections import Counter

def pairs(ids):
    return Counter(zip(ids, ids[1:]))

(a, b), n = pairs(ids).most_common(1)[0]
print(repr(chr(a) + chr(b)), "appears", n, "times")
```
```out
'lo' appears 6 times
```
## Merge a pair
Replace each copy of the pair with one new token.
```python
def merge(ids, pair, new):
    out, i = [], 0
    while i < len(ids):
        if i + 1 < len(ids) and (ids[i], ids[i + 1]) == pair:
            out.append(new); i += 2
        else:
            out.append(ids[i]); i += 1
    return out

print(merge([1, 2, 3, 1, 2], (1, 2), 99))
```
```out
[99, 3, 99]
```
## Train
Repeat: find the commonest pair, merge it, remember the rule. The list of rules *is* the tokeniser.
```python
rules, names = {}, {i: bytes([i]) for i in range(256)}
for new in range(256, 262):
    pair, n = pairs(ids).most_common(1)[0]
    ids = merge(ids, pair, new)
    rules[pair] = new
    names[new] = names[pair[0]] + names[pair[1]]
    print(new, names[new], "seen", n)
print("37 bytes became", len(ids), "tokens")
```
```out
256 b'lo' seen 6
257 b'low' seen 6
258 b'lowe' seen 4
259 b' s' seen 3
260 b' lowe' seen 2
261 b'st' seen 2
37 bytes became 14 tokens
```
## Encode and decode new text
Apply the rules in the order you learned them. Decoding joins the pieces back together.
```python
def encode(text):
    ids = list(text.encode("utf-8"))
    for pair, new in rules.items():
        ids = merge(ids, pair, new)
    return ids

def decode(ids):
    return b"".join(names[i] for i in ids).decode("utf-8")

for t in ("slowest", "banana"):
    e = encode(t)
    print(t, len(e), "tokens", [names[i].decode() for i in e], decode(e) == t)
```
```out
slowest 3 tokens ['s', 'lowe', 'st'] True
banana 6 tokens ['b', 'a', 'n', 'a', 'n', 'a'] True
```
## What this explains
Text like the training text becomes a few long tokens. Anything else falls into small pieces, so it costs more and gives a model more to work through. That is why some languages cost more to process than others, and why models can stumble when asked to count letters.
```python
for t in ("lower", "LOWER"):
    print(t, len(encode(t)))
```
```out
lower 2
LOWER 5
```
next: Train on a whole book with 500 merges, then print the longest tokens. What do they tell you about the book?
