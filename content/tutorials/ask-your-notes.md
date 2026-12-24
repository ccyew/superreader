# Ask your own notes
level: Intermediate
week: 27
minutes: 50
needs: pip install scikit-learn
intro: Build the retrieval half of RAG and test it with no API key, then plug in the `ask()` function from lesson 24 to write the answers.
## Gather the notes
In real life you would read files. Each note keeps an id, so an answer can say where it came from.
```python
notes = {
    "leave": "Staff get 24 days of paid leave a year. Unused days expire on 31 March. Ask your manager two weeks ahead.",
    "travel": "Book trains before planes for trips under four hours. Hotels may cost up to 150 a night. Keep every receipt.",
    "laptop": "Laptops are replaced every four years. Report a lost laptop to the help desk within one hour.",
}
print(len(notes), "notes")
```
```out
3 notes
```
## Cut them into chunks
Small chunks match a question more exactly. Here one sentence is one chunk, with its id attached.
```python
chunks = []
for name, text in notes.items():
    for s in text.split(". "):
        chunks.append((name, s.strip(". ") + "."))
print(len(chunks), "chunks")
print(chunks[1])
```
```out
8 chunks
('leave', 'Unused days expire on 31 March.')
```
## Search the chunks
TF-IDF is a fair first search. In lesson 26 you swap it for embeddings without changing anything else.
```python
from sklearn.feature_extraction.text import TfidfVectorizer

vec = TfidfVectorizer(stop_words="english", ngram_range=(1, 2))
table = vec.fit_transform(f"{name} {s}" for name, s in chunks)

def find(question, top=2):
    scores = (table @ vec.transform([question]).T).toarray().ravel()
    best = scores.argsort()[::-1][:top]
    return [(round(float(scores[i]), 2), *chunks[i]) for i in best if scores[i] > 0]

for hit in find("When do unused leave days expire?"):
    print(hit)
```
```out
(0.64, 'leave', 'Unused days expire on 31 March.')
(0.24, 'leave', 'Staff get 24 days of paid leave a year.')
```
## Test the search on its own
Write questions whose source you know. If the right note is not found, no model can rescue the answer.
```python
tests = [
    ("When do unused leave days expire?", "leave"),
    ("How much can a hotel cost?", "travel"),
    ("I lost my laptop", "laptop"),
    ("How many holidays do I have?", "leave"),
]
for q, want in tests:
    got = [name for _, name, _ in find(q)]
    print("found " if want in got else "MISSED", q)
```
```out
found  When do unused leave days expire?
found  How much can a hotel cost?
found  I lost my laptop
MISSED How many holidays do I have?
```
The last one fails because the notes say "leave" and the question says "holidays". You found a real weakness in one minute.
## Write the prompt
Give the model the passages, their ids, and permission to say that it doesn't know.
```python
def prompt(question):
    hits = find(question)
    sources = "\n".join(f"[{name}] {s}" for _, name, s in hits) or "(nothing found)"
    return f"""Answer using only the sources. Cite the id in brackets.
If the sources don't contain the answer, say "Not in the notes."

<sources>
{sources}
</sources>

Question: {question}"""

print(prompt("How much can a hotel cost?"))
```
```out
Answer using only the sources. Cite the id in brackets.
If the sources don't contain the answer, say "Not in the notes."

<sources>
[travel] Hotels may cost up to 150 a night.
</sources>

Question: How much can a hotel cost?
```
## Add the model
With `ask()` from lesson 24, the whole thing is one line. Without a key, paste the prompt into any assistant: it works just as well.
```python norun
print(ask(prompt("How much can a hotel cost?")))
print(ask(prompt("What is the dress code?")))   # should say: Not in the notes.
```
next: Replace TF-IDF with embeddings and run the same four tests. Did the missed one get fixed, and did anything else break?
