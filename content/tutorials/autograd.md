# Write your own autograd
level: Advanced
week: 18
minutes: 60
needs: Python 3 only, no libraries
intro: PyTorch finds every gradient for you. Build the engine behind that in about sixty lines, prove it right, and train a network with it.
## A number that remembers
Wrap each number in an object. It stores its value, its gradient, the values it was made from, and a small function that knows how to pass blame back to them.
```python
import math

class Value:
    def __init__(self, data, parents=()):
        self.data, self.grad = data, 0.0
        self.parents, self.push = parents, lambda: None

    def __add__(self, other):
        other = other if isinstance(other, Value) else Value(other)
        out = Value(self.data + other.data, (self, other))
        def push():
            self.grad += out.grad                 # d(a+b)/da = 1
            other.grad += out.grad
        out.push = push
        return out

    def __mul__(self, other):
        other = other if isinstance(other, Value) else Value(other)
        out = Value(self.data * other.data, (self, other))
        def push():
            self.grad += other.data * out.grad    # d(ab)/da = b
            other.grad += self.data * out.grad
        out.push = push
        return out

a, b = Value(2.0), Value(-3.0)
print((a * b + a).data)
```
```out
-4.0
```
Note the `+=`. A value used twice receives blame from both places, and the two must add up.
## Walk the graph backwards
A value may pass on its gradient only after it has received all of its own. So sort the graph with every value after its parents, then walk it in reverse.
```python
def backward(self):
    order, seen = [], set()
    def visit(v):
        if v not in seen:
            seen.add(v)
            for p in v.parents: visit(p)
            order.append(v)
    visit(self)
    self.grad = 1.0
    for v in reversed(order): v.push()
Value.backward = backward

a, b = Value(2.0), Value(-3.0)
y = a * b + a * a                # a is used three times
y.backward()
print("dy/da", a.grad, " expected", b.data + 2 * a.data)
print("dy/db", b.grad, " expected", a.data)
```
```out
dy/da 1.0  expected 1.0
dy/db 2.0  expected 2.0
```
## Add the functions a network needs
Each new operation needs two things: how to compute it, and its local slope. Everything else is already there.
```python
def tanh(self):
    t = math.tanh(self.data)
    out = Value(t, (self,))
    def push(): self.grad += (1 - t * t) * out.grad
    out.push = push
    return out

def softplus(self):              # log(1 + e^x), written so that it cannot overflow
    x = self.data
    out = Value(max(x, 0) + math.log1p(math.exp(-abs(x))), (self,))
    s = 1 / (1 + math.exp(-x)) if x >= 0 else math.exp(x) / (1 + math.exp(x))
    def push(): self.grad += s * out.grad
    out.push = push
    return out

Value.tanh, Value.softplus = tanh, softplus
Value.__radd__, Value.__rmul__ = Value.__add__, Value.__mul__
Value.__neg__ = lambda s: s * -1
Value.__sub__ = lambda s, o: s + (-o if isinstance(o, Value) else -o)
print(Value(1000.0).softplus().data, round(Value(0.0).softplus().data, 4))
```
```out
1000.0 0.6931
```
## Prove it with numbers
Never trust a hand-written gradient. Nudge each input a little and compare the change with what the engine claims.
```python
import random
random.seed(0)

def f(xs):
    a, b, c = xs
    return ((a * b + c).tanh() * a + (b - c).softplus()) * (a + 2)

worst = 0
for trial in range(200):
    raw = [random.uniform(-2, 2) for _ in range(3)]
    xs = [Value(x) for x in raw]
    f(xs).backward()
    for i in range(3):
        up, down = raw[:], raw[:]
        up[i] += 1e-6; down[i] -= 1e-6
        slope = (f([Value(x) for x in up]).data - f([Value(x) for x in down]).data) / 2e-6
        worst = max(worst, abs(slope - xs[i].grad))
print("600 slopes checked, largest gap below 1e-6:", worst < 1e-6)
```
```out
600 slopes checked, largest gap below 1e-6: True
```
## Build a network from it
A neuron is a weighted sum and a bend. The labels are 0 or 1. For a raw score z, the log loss is softplus(z) − y·z, which never overflows.
```python
class Net:
    def __init__(self, *sizes):
        self.layers = [[[Value(random.gauss(0, 1 / math.sqrt(m))) for _ in range(m + 1)] for _ in range(n)]
                       for m, n in zip(sizes, sizes[1:])]
    def __call__(self, x):
        for i, layer in enumerate(self.layers):
            x = [sum((w * v for w, v in zip(neuron, x)), neuron[-1]) for neuron in layer]
            if i < len(self.layers) - 1: x = [v.tanh() for v in x]
        return x[0]
    def params(self): return [w for layer in self.layers for neuron in layer for w in neuron]

def moons(n):                    # two half-circles that no straight line separates
    data = []
    for i in range(n):
        t, y = random.uniform(0, math.pi), i % 2
        x = (math.cos(t), math.sin(t)) if y == 0 else (1 - math.cos(t), 0.4 - math.sin(t))
        data.append(([v + random.gauss(0, 0.1) for v in x], y))
    return data

random.seed(1)
train, test, net = moons(80), moons(400), Net(2, 8, 8, 1)
print(len(net.params()), "weights")
```
```out
105 weights
```
## Train it
This is the loop from lesson 18: predict, measure, clear, backward, step. Now every line of it is yours.
```python
def accuracy(data): return sum((net(x).data > 0) == (y == 1) for x, y in data) / len(data)

for step in range(121):
    loss = Value(0.0)
    for x, y in train:
        z = net(x)
        loss = loss + (z.softplus() - z * y) * (1 / len(train))
    for p in net.params(): p.grad = 0.0
    loss.backward()
    for p in net.params(): p.data -= 1.0 * p.grad
    if step % 40 == 0: print(f"step {step:3}  loss {loss.data:.3f}  test accuracy {accuracy(test):.1%}")
```
```out
step   0  loss 0.710  test accuracy 84.8%
step  40  loss 0.139  test accuracy 96.0%
step  80  loss 0.056  test accuracy 99.8%
step 120  loss 0.018  test accuracy 100.0%
```
## Look at the price
Each number is a Python object with its own function, so the graph is large. PyTorch records one node per *tensor* operation, which is the main reason that it is thousands of times faster.
```python
def size(v):
    seen, todo = set(), [v]
    while todo:
        x = todo.pop()
        if x not in seen: seen.add(x); todo.extend(x.parents)
    return len(seen)
one = net(train[0][0])
print("graph for one example:", size(one), "nodes; for one step:", f"{size(loss):,}")
```
```out
graph for one example: 313 nodes; for one step: 17,466
```
next: Replace `tanh` with ReLU and check the gradient again. What happens exactly at zero? Then make `Value` hold a NumPy array, and work out how `push` must undo broadcasting.
