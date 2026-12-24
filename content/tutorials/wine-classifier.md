# Train a classifier you can trust
level: Beginner
week: 13
minutes: 40
needs: pip install scikit-learn
intro: Teach a model to name the grape behind a wine from 13 lab measurements, and measure it honestly. The data comes with scikit-learn, so there is nothing to download.
## Look before you model
Always ask how many rows there are, how many columns, and how the classes are balanced.
```python
from collections import Counter
from sklearn.datasets import load_wine

wine = load_wine()
X, y = wine.data, wine.target
print(X.shape)
print(Counter(y.tolist()))
print(wine.feature_names[:4])
```
```out
(178, 13)
Counter({1: 71, 0: 59, 2: 48})
['alcohol', 'malic_acid', 'ash', 'alcalinity_of_ash']
```
## Lock away a test set
Set a quarter aside now. `stratify` keeps the same mix of classes on both sides.
```python
from sklearn.model_selection import train_test_split

X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.25, stratify=y, random_state=0)
print(len(X_train), "to learn from,", len(X_test), "locked away")
```
```out
133 to learn from, 45 locked away
```
## Start with a silly model
A baseline that always names the commonest class tells you what score means nothing.
```python
from sklearn.dummy import DummyClassifier
from sklearn.model_selection import cross_val_score

silly = cross_val_score(DummyClassifier(), X_train, y_train, cv=5)
print("Baseline:", round(silly.mean(), 3))
```
```out
Baseline: 0.399
```
## Compare two real models
Cross-validation rotates which fifth is held out, and touches only the training rows. The pipeline scales inside each fold, so nothing leaks.
```python
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

models = {
    "logistic": make_pipeline(StandardScaler(), LogisticRegression(max_iter=1000)),
    "forest": RandomForestClassifier(300, random_state=0),
}
for name, model in models.items():
    s = cross_val_score(model, X_train, y_train, cv=5)
    print(f"{name}: {s.mean():.3f} (lowest fold {s.min():.3f})")
```
```out
logistic: 0.970 (lowest fold 0.962)
forest: 0.963 (lowest fold 0.926)
```
## Open the test set once
Choose first, then look. The gap between two good models here is smaller than the noise, so take the simpler one.
```python
from sklearn.metrics import confusion_matrix

best = models["logistic"].fit(X_train, y_train)
print("Test accuracy:", round(best.score(X_test, y_test), 3))
print(confusion_matrix(y_test, best.predict(X_test)))
```
```out
Test accuracy: 1.0
[[15  0  0]
 [ 0 18  0]
 [ 0  0 12]]
```
## Ask what it learned
In a scaled linear model, a larger weight means more influence. Read these as clues, not proof of cause.
```python
import numpy as np

weights = np.abs(best[-1].coef_).mean(axis=0)
for i in weights.argsort()[::-1][:3]:
    print(wine.feature_names[i], round(weights[i], 2))
```
```out
proline 0.79
flavanoids 0.68
alcohol 0.62
```
next: This data set is small and tidy, which is why the scores are so high. Repeat the same six steps on a messy table of your own.
