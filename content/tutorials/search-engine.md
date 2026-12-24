# Build a search engine from scratch
level: Beginner
week: 9
minutes: 45
needs: Python 3 only
intro: Rank documents by how well they match a question, using nothing but counting and one dot product. The same idea returns in lessons 26 to 28.
## Collect some documents
Six short notes are enough to see every step work.
```python
docs = [
    "Bread rises because yeast makes gas in warm dough",
    "Neural networks learn by adjusting weights",
    "To bake bread, heat the oven and rest the dough",
    "The gradient tells you how to change the weights",
    "Trains in Japan are known for being on time",
    "Warm weather helps tomato plants grow",
]
print(len(docs), "documents")
```
```out
6 documents
```
## Cut text into words
Lower-case everything and keep only letters. A short list of common words is ignored, since "the" says nothing about a topic.
```python
import re
COMMON = {"the", "to", "in", "and", "are", "for", "by", "you", "how", "do", "i", "a", "is", "of", "on"}

def words(text):
    return [w for w in re.findall(r"[a-z]+", text.lower()) if w not in COMMON]

print(words("How do I bake the bread?"))
```
```out
['bake', 'bread']
```
## Give rare words more weight
A word found in every document can't tell them apart. **Inverse document frequency** rewards words found in few.
```python
import math
from collections import Counter

seen_in = Counter(w for d in docs for w in set(words(d)))
def rarity(word):
    return math.log((1 + len(docs)) / (1 + seen_in[word])) + 1

for w in ("bread", "weights", "yeast"):
    print(w, round(rarity(w), 2))
```
```out
bread 1.85
weights 1.85
yeast 2.25
```
## Turn each document into a vector
Count each word, multiply by its rarity, then divide by the length so that long documents get no unfair advantage.
```python
def vector(text):
    v = {w: n * rarity(w) for w, n in Counter(words(text)).items() if w in seen_in}
    size = math.sqrt(sum(x * x for x in v.values())) or 1
    return {w: x / size for w, x in v.items()}

index = [vector(d) for d in docs]
print({w: round(x, 2) for w, x in index[1].items()})
```
```out
{'neural': 0.46, 'networks': 0.46, 'learn': 0.46, 'adjusting': 0.46, 'weights': 0.38}
```
## Search
The score is a dot product: multiply matching entries and add. For vectors of length one, that is the cosine similarity from lesson 9.
```python
def search(question, top=2):
    q = vector(question)
    scores = [sum(q[w] * d.get(w, 0) for w in q) for d in index]
    order = sorted(range(len(docs)), key=lambda i: -scores[i])[:top]
    return [(round(scores[i], 2), docs[i]) for i in order if scores[i] > 0]

for hit in search("how do I bake bread"):
    print(hit)
```
```out
(0.56, 'To bake bread, heat the oven and rest the dough')
(0.2, 'Bread rises because yeast makes gas in warm dough')
```
## Find where it breaks
Ask for the same thing in words the documents never use.
```python
print(search("recipe for a loaf"))
print(search("how do models improve"))
```
```out
[]
[]
```
Nothing comes back, though a person would see the match. This engine compares spelling, not meaning. Embeddings, in lesson 26, close that gap.
next: Index a folder of your own notes. Then add a bonus for documents that hold *all* the words in the question.
